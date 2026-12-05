import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { isProject } from "./project";
import type { Doc } from "./tokens";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

let client: SupabaseClient | null = null;

/** Returns the browser Supabase client singleton, or null if env vars are missing. */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export type UserProfile = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type CloudProject = {
  id: string;
  user_id: string;
  title: string;
  brief: string;
  doc: Doc;
  frame_mode: string;
  screen_count: number;
  is_public: boolean;
  share_slug: string | null;
  created_at: string;
  updated_at: string;
};

export async function getCurrentUser(): Promise<User | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function getCurrentProfile(): Promise<UserProfile | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data: userData } = await sb.auth.getUser();
  if (!userData.user) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", userData.user.id).maybeSingle();
  return (data as UserProfile) ?? null;
}

export async function signInWithEmail(email: string, password: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(email: string, password: string, fullName?: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: fullName?.trim() ? { data: { full_name: fullName.trim() } } : undefined,
  });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.auth.signOut();
  if (error) throw error;
}

export function onAuthChange(cb: (user: User | null) => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};
  const {
    data: { subscription },
  } = sb.auth.onAuthStateChange((_event, session) => {
    cb(session?.user ?? null);
  });
  return () => subscription.unsubscribe();
}

export async function listCloudProjects(): Promise<CloudProject[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data: userData } = await sb.auth.getUser();
  if (!userData.user) return [];
  const { data, error } = await sb
    .from("projects")
    .select("*")
    .eq("user_id", userData.user.id)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CloudProject[];
}

export async function saveCloudProject(opts: {
  id?: string | null;
  doc: Doc;
  titleOverride?: string;
}): Promise<CloudProject> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { data: userData, error: userErr } = await sb.auth.getUser();
  if (userErr || !userData.user) throw new Error("Please sign in to save your design.");

  const title = (opts.titleOverride ?? opts.doc.title ?? "").trim() || "Untitled Design";
  const brief = (opts.doc.brief ?? "").trim();
  const payload = {
    user_id: userData.user.id,
    title,
    brief,
    doc: { ...opts.doc, title },
    frame_mode: opts.doc.frame ?? "phone",
    screen_count: Math.max(1, opts.doc.frames?.length ?? 1),
  };

  if (opts.id) {
    const { data, error } = await sb
      .from("projects")
      .update(payload)
      .eq("id", opts.id)
      .eq("user_id", userData.user.id)
      .select()
      .single();
    if (!error && data) return data as CloudProject;
  }

  const { data, error } = await sb.from("projects").insert(payload).select().single();
  if (error) throw error;
  return data as CloudProject;
}

export async function renameCloudProject(id: string, newTitle: string): Promise<CloudProject> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { data: userData } = await sb.auth.getUser();
  if (!userData.user) throw new Error("Please sign in first.");
  const existing = await loadCloudProject(id);
  if (!existing) throw new Error("Design not found.");
  const cleanTitle = newTitle.trim() || "Untitled Design";
  const { data, error } = await sb
    .from("projects")
    .update({
      title: cleanTitle,
      doc: { ...existing.doc, title: cleanTitle },
    })
    .eq("id", id)
    .eq("user_id", userData.user.id)
    .select()
    .single();
  if (error) throw error;
  return data as CloudProject;
}

export async function duplicateCloudProject(proj: CloudProject): Promise<CloudProject> {
  const copyTitle = `${proj.title} (Copy)`;
  return saveCloudProject({
    id: null,
    doc: { ...proj.doc, title: copyTitle },
    titleOverride: copyTitle,
  });
}

export async function loadCloudProject(id: string): Promise<CloudProject | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data || !isProject(data.doc)) return null;
  return data as CloudProject;
}

export async function loadPublicProjectBySlug(slug: string): Promise<CloudProject | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("projects")
    .select("*")
    .eq("share_slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw error;
  if (!data || !isProject(data.doc)) return null;
  return data as CloudProject;
}

function makeSlug(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += chars[b % chars.length];
  return out;
}

export async function setProjectPublic(id: string, isPublic: boolean, existingSlug?: string | null): Promise<CloudProject> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const share_slug = isPublic ? existingSlug || makeSlug() : existingSlug ?? null;
  const { data, error } = await sb
    .from("projects")
    .update({ is_public: isPublic, share_slug })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as CloudProject;
}

export async function deleteCloudProject(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { error } = await sb.from("projects").delete().eq("id", id);
  if (error) throw error;
}

export async function uploadProjectAsset(file: File): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { data: userData } = await sb.auth.getUser();
  if (!userData.user) throw new Error("Sign in required to upload assets.");
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
  const path = `${userData.user.id}/${Date.now()}-${cleanName}`;
  const { error } = await sb.storage.from("project-assets").upload(path, file, { upsert: false });
  if (error) throw error;
  const { data } = sb.storage.from("project-assets").getPublicUrl(path);
  return data.publicUrl;
}
