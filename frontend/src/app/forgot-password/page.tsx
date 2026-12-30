"use client";

import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Could not process reset request.");
        return;
      }
      setInfoMsg(data.message as string);
      if (data.demo_reset_token) {
        setToken(data.demo_reset_token as string);
        setDemoNotice(true);
      }
      setStep("reset");
    } catch {
      setError("Could not reach authentication API.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Password reset failed.");
        return;
      }
      setStep("done");
    } catch {
      setError("Could not reach authentication API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fitguard-stage flex min-h-screen items-center justify-center px-6 py-12">
      <div className="glass-panel w-full max-w-md space-y-6 rounded-3xl p-8">
        <div className="space-y-3 text-center">
          <BrandLogo className="justify-center" />
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {step === "done" ? "Password Updated" : "Reset Your Password"}
          </h1>
          <Badge variant="emerald" className="mx-auto">
            <KeyRound className="h-3 w-3" />
            15-Min One-Time Signed Token
          </Badge>
        </div>

        {step === "request" && (
          <form onSubmit={(e) => void handleRequest(e)} className="space-y-4">
            <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Work email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@company.com"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </label>
            {error && (
              <p className="rounded-xl border border-semantic-rose/30 bg-semantic-rose/10 p-2.5 text-xs text-semantic-rose">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="sunset-beam-cta inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {loading ? "Requesting…" : "Request Reset Token"}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
            {infoMsg && (
              <div className="rounded-xl border border-semantic-emerald/35 bg-semantic-emerald/10 p-3 text-xs text-semantic-emerald">
                {infoMsg}
                {demoNotice && (
                  <p className="mt-1 font-mono text-[10px] text-[var(--text-secondary)]">
                    Local / Demo Mode: SMTP is not configured, so the one-time token was pre-filled
                    below. In production this is emailed only.
                  </p>
                )}
              </div>
            )}
            <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Reset token</span>
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your 15-minute reset token"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>New password</span>
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </label>
            {error && (
              <p className="rounded-xl border border-semantic-rose/30 bg-semantic-rose/10 p-2.5 text-xs text-semantic-rose">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="sunset-beam-cta w-full rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? "Updating…" : "Set New Password"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-semantic-emerald" />
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Your password has been updated using PBKDF2-HMAC-SHA256 and the previous reset token
              is now automatically invalidated.
            </p>
            <Link
              href="/login"
              className="sunset-beam-cta inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              Return to Sign In
            </Link>
          </div>
        )}

        <div className="border-t border-[var(--border-subtle)] pt-4 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
