"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  deleteCloudProject,
  duplicateCloudProject,
  listCloudProjects,
  renameCloudProject,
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
  onNewProject: () => void;
  onSignedOut: () => void;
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
  onNewProject,
  onSignedOut,
  onToast,
}: CloudProjectsModalProps) {
  const [projects, setProjects] = useState<CloudProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listCloudProjects();
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your saved designs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSaveTitle(currentDoc.title || "");
    setRenamingId(null);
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
        doc: { ...currentDoc, title: saveTitle.trim() || currentDoc.title || "Untitled Design" },
        titleOverride: saveTitle.trim() || undefined,
      });
      onActiveProjectChange(saved);
      onToast(asNew ? "Saved as new design" : "Saved to your account", 1800, "cloud_done");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save design.");
    } finally {
      setSaving(false);
    }
  };

  const handleRenameSubmit = async (proj: CloudProject) => {
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameCloudProject(proj.id, renameValue.trim());
      setProjects((prev) => prev.map((item) => (item.id === proj.id ? updated : item)));
      if (activeProjectId === proj.id) onActiveProjectChange(updated);
      setRenamingId(null);
      onToast("Design renamed", 1400, "check");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename design.");
    }
  };

  const handleDuplicate = async (proj: CloudProject) => {
    try {
      const dup = await duplicateCloudProject(proj);
      setProjects((prev) => [dup, ...prev]);
      onToast("Duplicated design", 1400, "content_copy");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to duplicate design.");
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
        onToast("Design set to private", 1500, "lock");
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
      onToast("Deleted design", 1400, "delete");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete design.");
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    onSignedOut();
    onToast("Signed out", 1400, "logout");
    onClose();
  };

  const displayName = (user.user_metadata?.full_name as string | undefined) || user.email;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 110,
        background: "rgba(0, 0, 0, 0.48)",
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
          maxWidth: 640,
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
                width: 38,
                height: 38,
                borderRadius: 12,
                background: p.primaryContainer,
                color: p.onPrimaryContainer,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Icon name="folder_special" size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>My Saved Designs</div>
              <div
                style={{
                  fontSize: 12,
                  color: p.onSurfaceVariant,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {displayName} ({user.email})
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                onNewProject();
                onClose();
              }}
              className="m3-press"
              style={{
                height: 32,
                padding: "0 12px",
                borderRadius: 16,
                border: "none",
                background: p.secondaryContainer,
                color: p.onSecondaryContainer,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Icon name="add" size={16} />
              <span>New Design</span>
            </button>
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
            placeholder="Name your current design..."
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
            <span>{activeProjectId ? "Save Changes" : "Save to Account"}</span>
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
              Save Copy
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
              Loading your saved designs...
            </div>
          ) : projects.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", color: p.onSurfaceVariant, fontSize: 13 }}>
              No saved designs under your account yet. Start sketching or click <strong>Save to Account</strong> above!
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const isRenaming = renamingId === proj.id;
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
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRenameSubmit(proj);
                        }}
                        style={{ display: "flex", gap: 6, alignItems: "center" }}
                      >
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => void handleRenameSubmit(proj)}
                          style={{
                            height: 28,
                            padding: "0 8px",
                            borderRadius: 8,
                            border: `1px solid ${p.primary}`,
                            background: p.surface,
                            color: p.onSurface,
                            fontSize: 13,
                            fontWeight: 600,
                            outline: "none",
                            width: "100%",
                          }}
                        />
                      </form>
                    ) : (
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
                            OPEN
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
                    )}
                    <div style={{ fontSize: 11, color: p.onSurfaceVariant, marginTop: 3 }}>
                      {proj.screen_count} {proj.screen_count === 1 ? "screen" : "screens"} &middot; {proj.frame_mode} &middot; Updated {updated}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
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
                        background: p.primary,
                        color: p.onPrimary,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(proj.id);
                        setRenameValue(proj.title);
                      }}
                      title="Rename design"
                      className="m3-press"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        border: `1px solid ${p.outlineVariant}`,
                        background: "transparent",
                        color: p.onSurfaceVariant,
                        cursor: "pointer",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <Icon name="edit" size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDuplicate(proj)}
                      title="Duplicate design"
                      className="m3-press"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        border: `1px solid ${p.outlineVariant}`,
                        background: "transparent",
                        color: p.onSurfaceVariant,
                        cursor: "pointer",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <Icon name="file_copy" size={16} />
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
                        <Icon name={copiedId === proj.id ? "check" : "link"} size={16} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDelete(proj)}
                      title="Delete design"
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
