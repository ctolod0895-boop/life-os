"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
    } else {
      router.push("/today");
      router.refresh();
    }
    setLoading(false);
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/today` },
    });

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-accent mx-auto mb-4 flex items-center justify-center">
            <span className="text-black font-black text-xl">M</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-[0.12em]">M.O.N.D.A.Y</h1>
          <p className="text-muted text-xs mt-2">Mindset-Oriented Nexus for Discipline, Accountability &amp; Yield</p>
        </div>

        {sent ? (
          <div className="bg-surface border border-subtle rounded-2xl p-6 text-center">
            <div className="text-4xl mb-3">📬</div>
            <h2 className="text-white font-semibold mb-2">Check your email</h2>
            <p className="text-muted text-sm">We sent a magic link to {email}</p>
            <button
              onClick={() => setSent(false)}
              className="mt-4 text-accent text-sm underline"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="bg-surface border border-subtle rounded-2xl p-6 space-y-4">
            <div className="flex rounded-lg overflow-hidden border border-subtle">
              <button
                onClick={() => setMode("password")}
                className={`flex-1 py-2 text-sm font-medium transition-colors ${
                  mode === "password"
                    ? "bg-surface-2 text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                Password
              </button>
              <button
                onClick={() => setMode("magic")}
                className={`flex-1 py-2 text-sm font-medium transition-colors ${
                  mode === "magic"
                    ? "bg-surface-2 text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                Magic Link
              </button>
            </div>

            <form
              onSubmit={mode === "password" ? handlePasswordLogin : handleMagicLink}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs text-muted mb-1.5 font-medium">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full bg-background border border-subtle rounded-lg px-3 py-2.5 text-white text-sm outline-none focus:border-accent transition-colors"
                />
              </div>

              {mode === "password" && (
                <div>
                  <label className="block text-xs text-muted mb-1.5 font-medium">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-background border border-subtle rounded-lg px-3 py-2.5 text-white text-sm outline-none focus:border-accent transition-colors"
                  />
                </div>
              )}

              {error && (
                <p className="text-danger text-xs bg-danger/10 border border-danger/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-accent text-black font-bold py-3 rounded-lg text-sm transition-opacity disabled:opacity-50"
              >
                {loading
                  ? "..."
                  : mode === "password"
                  ? "Sign In"
                  : "Send Magic Link"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
