"use client";
// Sign up / sign in, and reopen your saved analyses (stored server-side in SQLite).
import { useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/types";

type Run = { id: number; idea: string; ran_at: string; best: string | null; score: number | null };
type Profile = { member_since: string; total_runs: number; runs: Run[] };

export default function Account({ onOpen, refreshKey }: { onOpen: (r: AnalysisResult) => void; refreshKey?: string }) {
  const [user, setUser] = useState<string | null | undefined>(undefined); // undefined = still checking the session
  const [enabled, setEnabled] = useState(false); // hidden unless the server sets ACCOUNTS_UI=1
  const [prof, setProf] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  const loadRuns = async () => {
    const r = await fetch("/api/my-runs");
    setProf(r.ok ? await r.json() : null);
  };
  useEffect(() => {
    fetch("/api/auth").then((r) => r.json()).then((d) => { setEnabled(!!d.enabled); setUser(d.user?.email ?? null); }).catch(() => setUser(null));
  }, []);
  useEffect(() => { if (user) loadRuns(); }, [user, refreshKey]);

  const auth = async (action: "signup" | "login" | "logout") => {
    setMsg("");
    const r = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action === "logout" ? { action } : { action, email, password }),
    });
    const d = await r.json();
    if (!r.ok) return setMsg(d.error || "Something went wrong.");
    setUser(d.user?.email ?? null);
    setPassword("");
    if (!d.user) setProf(null);
  };

  const open = async (id: number) => {
    const r = await fetch(`/api/my-runs?id=${id}`);
    if (r.ok) onOpen((await r.json()).result);
  };

  if (!enabled || user === undefined) return null; // no sign-in flash while the session check runs
  if (!user)
    return (
      <form className="card" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: 16 }}
        onSubmit={(e) => { e.preventDefault(); auth("login"); }}>
        <strong style={{ marginRight: 8 }}>Save your runs</strong>
        <input aria-label="Email" type="email" required placeholder="Email" value={email} autoComplete="email"
          onChange={(e) => setEmail(e.target.value)} />
        <input aria-label="Password" type="password" required minLength={8} placeholder="Password (8+ characters)"
          value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
        <button className="btn" type="submit">Sign in</button>
        <button className="btn" type="button" onClick={() => auth("signup")}>Create account</button>
        {msg && <span role="alert" style={{ color: "#c0392b" }}>{msg}</span>}
      </form>
    );

  const runs = prof?.runs ?? [];
  const since = prof ? new Date(prof.member_since.replace(" ", "T") + "Z").toLocaleDateString("en-US", { dateStyle: "medium" }) : "";
  return (
    <section className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
        <div>
          <strong style={{ fontSize: 17 }}>Your profile</strong>
          <div className="muted">{user}{prof && <> · member since {since} · {prof.total_runs} saved {prof.total_runs === 1 ? "run" : "runs"}</>}</div>
        </div>
        <button className="btn" type="button" onClick={() => auth("logout")}>Sign out</button>
      </div>
      {runs.length === 0 ? <span className="muted">No saved runs yet. Every analysis you run while signed in is saved here.</span> : (
        <table className="t">
          <thead><tr><th>Idea</th><th>Best spot</th><th>Score</th><th>Run</th><th></th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td>{r.idea}</td>
                <td>{r.best ?? "–"}</td>
                <td><strong>{r.score ?? "–"}</strong></td>
                <td className="muted">{r.ran_at}</td>
                <td><button type="button" className="alt" onClick={() => open(r.id)}>Open</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
