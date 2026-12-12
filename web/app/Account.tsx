"use client";
// Header avatar + side sheet: sign in / create account, then a profile with saved runs (stored server-side in SQLite).
// Hidden entirely unless the server sets ACCOUNTS_UI=1.
import { useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/types";

type Run = { id: number; idea: string; ran_at: string; best: string | null; score: number | null };
type Profile = { member_since: string; total_runs: number; runs: Run[] };

export default function Account({ onOpen, refreshKey }: { onOpen: (r: AnalysisResult) => void; refreshKey?: string }) {
  const [enabled, setEnabled] = useState(false);
  const [user, setUser] = useState<string | null | undefined>(undefined); // undefined = still checking the session
  const [prof, setProf] = useState<Profile | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadProfile = async () => {
    const r = await fetch("/api/my-runs");
    setProf(r.ok ? await r.json() : null);
  };
  useEffect(() => {
    fetch("/api/auth").then((r) => r.json())
      .then((d) => { setEnabled(!!d.enabled); setUser(d.user?.email ?? null); })
      .catch(() => setUser(null));
  }, []);
  useEffect(() => { if (user) loadProfile(); }, [user, refreshKey]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const auth = async (action: "signup" | "login" | "logout") => {
    setMsg(""); setBusy(true);
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "logout" ? { action } : { action, email, password }),
      });
      const d = await r.json();
      if (!r.ok) return setMsg(d.error || "Something went wrong.");
      setUser(d.user?.email ?? null);
      setPassword("");
      if (!d.user) { setProf(null); setOpen(false); }
    } finally { setBusy(false); }
  };

  const openRun = async (id: number) => {
    const r = await fetch(`/api/my-runs?id=${id}`);
    if (r.ok) { onOpen((await r.json()).result); setOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };

  if (!enabled || user === undefined) return null;
  const initial = (user ?? "?")[0].toUpperCase();
  const since = prof ? new Date(prof.member_since.replace(" ", "T") + "Z").toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";

  return (
    <>
      <button type="button" className={user ? "avatar" : "pill"} aria-label={user ? "Your profile" : "Sign in"} onClick={() => setOpen(true)}>
        {user ? initial : "Sign in"}
      </button>

      {open && (
        <div className="scrim" onClick={() => setOpen(false)}>
          <aside className="sheet" role="dialog" aria-modal="true" aria-label={user ? "Your profile" : "Sign in"} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: 24 }}>{user ? "Your profile" : mode === "login" ? "Sign in" : "Create account"}</h2>
              <button type="button" className="close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>

            {!user ? (
              <form style={{ display: "flex", flexDirection: "column", gap: 14 }} onSubmit={(e) => { e.preventDefault(); auth(mode); }}>
                <p className="muted" style={{ fontSize: 15, margin: 0 }}>Save every analysis you run and come back to it later.</p>
                <label>Email
                  <input type="email" required value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
                </label>
                <label>Password
                  <input type="password" required minLength={8} value={password} placeholder="8+ characters"
                    autoComplete={mode === "login" ? "current-password" : "new-password"} onChange={(e) => setPassword(e.target.value)} />
                </label>
                {msg && <span role="alert" style={{ color: "#c0392b", fontSize: 14 }}>{msg}</span>}
                <button className="btn" type="submit" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
                <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMsg(""); }}>
                  {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
                </button>
              </form>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <span className="avatar lg" aria-hidden="true">{initial}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>{user}</div>
                    {prof && <div className="muted">Member since {since}</div>}
                  </div>
                </div>

                {prof && (
                  <div className="stats">
                    <div><strong>{prof.total_runs}</strong><span className="muted">saved {prof.total_runs === 1 ? "run" : "runs"}</span></div>
                    <div><strong>{prof.runs.length ? Math.max(...prof.runs.map((r) => r.score ?? 0)) : "–"}</strong><span className="muted">best score</span></div>
                  </div>
                )}

                <h3 style={{ fontSize: 17, margin: "6px 0 0" }}>Past results</h3>
                {!prof?.runs.length ? (
                  <p className="muted" style={{ fontSize: 15 }}>No saved runs yet. Every analysis you run while signed in shows up here.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {prof.runs.map((r) => (
                      <button key={r.id} type="button" className="alt run" onClick={() => openRun(r.id)}>
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: "block", fontWeight: 500 }}>{r.idea}</span>
                          <span className="muted">{r.best ?? "–"} · {r.ran_at}</span>
                        </span>
                        <span className="score">{r.score ?? "–"}</span>
                      </button>
                    ))}
                  </div>
                )}

                <button type="button" className="link" style={{ marginTop: "auto" }} onClick={() => auth("logout")}>Sign out</button>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
