"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  deleteCloudProject,
  listCloudProjects,
  saveCloudProject,
  setProjectPublic,
  signOutUser,
  type CloudProject,
} from "@/lib/supabase";
import type { Doc, Palette } from "@/lib/tokens";
import { Icon } from "./M3Node";

interface CloudProjectsModalProps {
  open: boolean;
  onClose: () => void;
  user: User;
  p: Palette;
  currentDoc: Doc;
  activeProjectId: string | null;
  onActiveProjectChange: (proj: CloudProject | null) => void;
  onLoadProject: (proj: CloudProject) => void;
  onToast: (msg: string, ms?: number, icon?: string) => void;
}

export function CloudProjectsModal({
  open,
  onClose,
  user,
  p,
  currentDoc,
  activeProjectId,
  onActiveProjectChange,
  onLoadProject,
  onToast,
}: CloudProjectsModalProps) {
  const [projects, setProjects] = useState<CloudProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listCloudProjects();
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cloud projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSaveTitle(currentDoc.title || "");
    void refresh();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, currentDoc.title, refresh, onClose]);

  if (!open) return null;

  const handleSave = async (asNew: boolean) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveCloudProject({
        id: asNew ? null : activeProjectId,
        doc: { ...currentDoc, title: saveTitle.trim() || currentDoc.title || "Untitled Sketch" },
        titleOverride: saveTitle.trim() || undefined,
      });
      onActiveProjectChange(saved);
      onToast(asNew ? "Saved as new cloud project" : "Saved to cloud", 1800, "cloud_done");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save project.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleShare = async (proj: CloudProject) => {
    try {
      const updated = await setProjectPublic(proj.id, !proj.is_public, proj.share_slug);
      setProjects((prev) => prev.map((item) => (item.id === proj.id ? updated : item)));
      if (activeProjectId === proj.id) onActiveProjectChange(updated);
      if (updated.is_public && updated.share_slug) {
        const url = `${window.location.origin}${window.location.pathname}?cloud=${updated.share_slug}#app`;
        await navigator.clipboard.writeText(url);
        setCopiedId(proj.id);
        setTimeout(() => setCopiedId(null), 2000);
        onToast("Public link copied to clipboard", 1800, "link");
      } else {
        onToast("Project set to private", 1500, "lock");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update sharing.");
    }
  };

  const handleCopyShareLink = async (proj: CloudProject) => {
    if (!proj.share_slug) return;
    const url = `${window.location.origin}${window.location.pathname}?cloud=${proj.share_slug}#app`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(proj.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const handleDelete = async (proj: CloudProject) => {
    try {
      await deleteCloudProject(proj.id);
      setProjects((prev) => prev.filter((item) => item.id !== proj.id));
      if (activeProjectId === proj.id) onActiveProjectChange(null);
      onToast("Deleted cloud project", 1400, "delete");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project.");
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    onActiveProjectChange(null);
    onToast("Signed out", 1400, "logout");
    onClose();
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 110,
        background: "rgba(0, 0, 0, 0.45)",
        backdropFilter: "blur(6px)",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 580,
          maxHeight: "86vh",
          display: "flex",
          flexDirection: "column",
          background: p.surfaceContainerLow,
          color: p.onSurface,
          borderRadius: 24,
          border: `1px solid ${p.outlineVariant}`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "18px 22px",
            borderBottom: `1px solid ${p.outlineVariant}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: p.primaryContainer,
                color: p.onPrimaryContainer,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Icon name="cloud" size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>Cloud Projects</div>
              <div
                style={{
                  fontSize: 12,
                  color: p.onSurfaceVariant,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                Signed in as {user.email}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={handleSignOut}
              className="m3-press"
              style={{
                height: 32,
                padding: "0 12px",
                borderRadius: 16,
                border: `1px solid ${p.outlineVariant}`,
                background: "transparent",
                color: p.onSurfaceVariant,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="m3-press"
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                border: "none",
                background: p.surfaceContainerHigh,
                color: p.onSurfaceVariant,
                cursor: "pointer",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Save current sketch bar */}
        <div
          style={{
            padding: "14px 22px",
            background: p.surfaceContainer,
            borderBottom: `1px solid ${p.outlineVariant}`,
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
          }}
        >
          <input
            type="text"
            value={saveTitle}
            onChange={(e) => setSaveTitle(e.target.value)}
            placeholder="Project title..."
            style={{
              flex: "1 1 180px",
              height: 38,
              padding: "0 12px",
              borderRadius: 12,
              border: `1px solid ${p.outlineVariant}`,
              background: p.surface,
              color: p.onSurface,
              fontSize: 13,
              fontWeight: 500,
              outline: "none",
            }}
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="m3-press"
            style={{
              height: 38,
              padding: "0 16px",
              borderRadius: 12,
              border: "none",
              background: p.primary,
              color: p.onPrimary,
              fontSize: 13,
              fontWeight: 600,
              cursor: saving ? "wait" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Icon name="cloud_upload" size={17} />
            <span>{activeProjectId ? "Update Cloud" : "Save to Cloud"}</span>
          </button>
          {activeProjectId && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="m3-press"
              style={{
                height: 38,
                padding: "0 12px",
                borderRadius: 12,
                border: `1px solid ${p.outlineVariant}`,
                background: p.surface,
                color: p.onSurface,
                fontSize: 12,
                fontWeight: 600,
                cursor: saving ? "wait" : "pointer",
              }}
            >
              Save as New
            </button>
          )}
        </div>

        {/* Error banner */}
        {error && (
          <div style={{ padding: "10px 22px", background: p.errorContainer, color: p.onErrorContainer, fontSize: 12, fontWeight: 600 }}>
            {error}
          </div>
        )}

        {/* Project list */}
        <div className="no-scrollbar" style={{ flex: 1, overflowY: "auto", padding: "14px 22px 22px", display: "flex", flexDirection: "column", gap: 10 }}>
          {loading ? (
            <div style={{ padding: 32, textAlign: "center", color: p.onSurfaceVariant, fontSize: 13 }}>
              Loading your cloud sketches...
            </div>
          ) : projects.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", color: p.onSurfaceVariant, fontSize: 13 }}>
              No cloud projects yet. Click <strong>Save to Cloud</strong> above to save your current design!
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const updated = new Date(proj.updated_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <div
                  key={proj.id}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 16,
                    border: `1.5px solid ${isActive ? p.primary : p.outlineVariant}`,
                    background: isActive ? p.primaryContainer + "33" : p.surface,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {proj.title}
                      </span>
                      {isActive && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: p.primaryContainer,
                            color: p.onPrimaryContainer,
                          }}
                        >
                          ACTIVE
                        </span>
                      )}
                      {proj.is_public && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: p.tertiaryContainer,
                            color: p.onTertiaryContainer,
                          }}
                        >
                          PUBLIC
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: p.onSurfaceVariant, marginTop: 3 }}>
                      {proj.screen_count} {proj.screen_count === 1 ? "screen" : "screens"} &middot; {proj.frame_mode} &middot; Updated {updated}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadProject(proj);
                        onClose();
                      }}
                      className="m3-press"
                      style={{
                        height: 32,
                        padding: "0 12px",
                        borderRadius: 10,
                        border: "none",
                        background: p.secondaryContainer,
                        color: p.onSecondaryContainer,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Open
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleShare(proj)}
                      title={proj.is_public ? "Make private" : "Share public link"}
                      className="m3-press"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        border: `1px solid ${p.outlineVariant}`,
                        background: proj.is_public ? p.primaryContainer : "transparent",
                        color: proj.is_public ? p.onPrimaryContainer : p.onSurfaceVariant,
                        cursor: "pointer",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <Icon name={proj.is_public ? "public" : "lock"} size={16} />
                    </button>

                    {proj.is_public && proj.share_slug && (
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink(proj)}
                        title="Copy share link"
                        className="m3-press"
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 10,
                          border: `1px solid ${p.outlineVariant}`,
                          background: "transparent",
                          color: p.primary,
                          cursor: "pointer",
                          display: "grid",
                          placeItems: "center",
                        }}
                      >
                        <Icon name={copiedId === proj.id ? "check" : "content_copy"} size={16} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDelete(proj)}
                      title="Delete project"
                      className="m3-press"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        border: "none",
                        background: "transparent",
                        color: p.error,
                        cursor: "pointer",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <Icon name="delete" size={17} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
