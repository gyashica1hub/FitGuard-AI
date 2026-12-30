"use client";

import { Lock, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { CustomSelect } from "@/components/ui/custom-select";
import { getApiBaseUrl } from "@/lib/api";

const ROLE_OPTIONS = [
  { value: "business_analyst", label: "Business Analyst" },
  { value: "cx_manager", label: "Customer Experience Manager" },
  { value: "product_manager", label: "Product Manager" },
  { value: "supply_chain_manager", label: "Supply Chain Manager" },
  { value: "brand_manager", label: "Brand Manager" },
];

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("business_analyst");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignup = mode === "signup";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = isSignup ? "/auth/signup" : "/auth/login";
      const body = isSignup ? { email, full_name: fullName, password, role } : { email, password };
      const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Authentication failed.");
        return;
      }
      window.localStorage.setItem("fitguard_token", data.access_token);
      window.localStorage.setItem("fitguard_user", JSON.stringify(data.user));
      router.push("/app");
    } catch {
      setError("Could not reach backend authentication API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel w-full space-y-6 rounded-3xl p-8">
      <div className="space-y-3 text-center">
        <BrandLogo className="justify-center" />
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          {isSignup ? "Create FitGuard Account" : "Sign in to FitGuard AI"}
        </h1>
        <Badge variant="emerald" className="mx-auto">
          {isSignup ? <UserPlus className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          PBKDF2 · HS256 JWT · 6-Role RBAC Active
        </Badge>
      </div>

      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
        {isSignup && (
          <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Full name</span>
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Mehta"
              className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </label>
        )}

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

        <div className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
          <div className="flex items-center justify-between">
            <label htmlFor="auth-password">Password</label>
            {!isSignup && (
              <Link
                href="/forgot-password"
                className="font-normal text-[var(--accent-primary)] hover:underline"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <input
            id="auth-password"
            required
            type="password"
            minLength={isSignup ? 8 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isSignup ? "Minimum 8 characters" : "••••••••"}
            className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        {isSignup && (
          <div className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Role</span>
            <CustomSelect
              ariaLabel="Role"
              value={role}
              onChange={setRole}
              triggerClassName="px-3.5 py-2.5 text-sm"
              options={ROLE_OPTIONS}
            />
          </div>
        )}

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
          {loading ? "Please wait…" : isSignup ? "Create Account" : "Sign In"}
        </button>
      </form>

      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <ButtonLink href="/app" variant="glass" size="md" className="w-full">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
          Continue in Demo Mode (No Login)
        </ButtonLink>
        <p className="text-center text-xs text-[var(--text-secondary)]">
          {isSignup ? "Already have an account? " : "New to FitGuard AI? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="text-[var(--accent-primary)] hover:underline"
          >
            {isSignup ? "Sign in" : "Create account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
