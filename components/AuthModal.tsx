"use client";

import React, { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { signInWithEmail, signUpWithEmail } from "@/lib/supabase";
import { Logo } from "./Logo";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (user: User, mode: "signin" | "signup") => void;
  initialMode?: "signin" | "signup";
  subtitle?: string;
}

export function AuthModal({ open, onClose, onSuccess, initialMode = "signup", subtitle }: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setInfo(null);
    setMode(initialMode);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, initialMode, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "signin") {
        const res = await signInWithEmail(email, password);
        if (res.user) onSuccess?.(res.user, "signin");
        onClose();
      } else {
        const res = await signUpWithEmail(email, password, fullName);
        if (res.session && res.user) {
          onSuccess?.(res.user, "signup");
          onClose();
        } else {
          setInfo("Account created! Please check your email to confirm, then sign in.");
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed.";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 120,
        background: "rgba(17, 17, 28, 0.56)",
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
          maxWidth: 430,
          background: "#ffffff",
          color: "#191b23",
          borderRadius: 24,
          border: "1px solid #e7e8ef",
          boxShadow: "0 24px 60px -15px rgba(25, 27, 35, 0.28)",
          padding: "28px 26px",
          fontFamily: "inherit",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                background: "#f6f6f9",
                border: "1px solid #e7e8ef",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Logo size={26} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em" }}>
                {mode === "signup" ? "Create Ploceus Account" : "Sign in to Ploceus"}
              </div>
              <div style={{ fontSize: 12, color: "#63687a" }}>
                {subtitle ?? "Save your designs & edit them anytime"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              border: "none",
              background: "#f6f6f9",
              color: "#63687a",
              cursor: "pointer",
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            &times;
          </button>
        </div>

        {/* Mode Switch */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 4,
            padding: 4,
            background: "#f6f6f9",
            borderRadius: 12,
            marginBottom: 18,
          }}
        >
          {(["signup", "signin"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError(null);
                setInfo(null);
              }}
              style={{
                padding: "8px 12px",
                borderRadius: 9,
                border: "none",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 700,
                background: mode === tab ? "#ffffff" : "transparent",
                color: mode === tab ? "#191b23" : "#63687a",
                boxShadow: mode === tab ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}
            >
              {tab === "signup" ? "Create Account" : "Sign In"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "signup" && (
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5, color: "#191b23" }}>
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #d5d7e2",
                  fontSize: 14,
                  outline: "none",
                  background: "#fafafc",
                  color: "#191b23",
                }}
              />
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5, color: "#191b23" }}>
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid #d5d7e2",
                fontSize: 14,
                outline: "none",
                background: "#fafafc",
                color: "#191b23",
              }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5, color: "#191b23" }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 6 characters" : "Enter password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid #d5d7e2",
                fontSize: 14,
                outline: "none",
                background: "#fafafc",
                color: "#191b23",
              }}
            />
          </div>

          {error && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#dc2626",
                background: "#fdecec",
                border: "1px solid #facdcd",
                borderRadius: 10,
                padding: "9px 12px",
              }}
            >
              {error}
            </div>
          )}

          {info && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#16a34a",
                background: "#e8f7ee",
                border: "1px solid #bce8cb",
                borderRadius: 10,
                padding: "9px 12px",
              }}
            >
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            style={{
              marginTop: 4,
              width: "100%",
              padding: "11px 16px",
              borderRadius: 12,
              border: "none",
              background: "#6c4df6",
              color: "#ffffff",
              fontSize: 14,
              fontWeight: 700,
              cursor: busy ? "wait" : "pointer",
              opacity: busy ? 0.7 : 1,
              boxShadow: "0 6px 18px -6px rgba(108, 77, 246, 0.65)",
            }}
          >
            {busy ? "Please wait..." : mode === "signup" ? "Create Account & Continue" : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: 14, textAlign: "center", fontSize: 11, color: "#63687a", lineHeight: 1.5 }}>
          You can also design as a guest without an account, though guest designs are not saved after closing or refreshing.
        </div>
      </div>
    </div>
  );
}
