"use client";
// Sign up / sign in, and reopen your saved analyses (stored server-side in SQLite).
import { useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/types";

type Run = { id: number; idea: string; ran_at: string };

export default function Account({ onOpen, refreshKey }: { onOpen: (r: AnalysisResult) => void; refreshKey?: string }) {
  const [user, setUser] = useState<string | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  const loadRuns = async () => {
    const r = await fetch("/api/my-runs");
    setRuns(r.ok ? (await r.json()).runs : []);
  };
  useEffect(() => {
    fetch("/api/auth").then((r) => r.json()).then((d) => setUser(d.user?.email ?? null)).catch(() => {});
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
    if (!d.user) setRuns([]);
  };

  const open = async (id: number) => {
    const r = await fetch(`/api/my-runs?id=${id}`);
    if (r.ok) onOpen((await r.json()).result);
  };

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

  return (
    <section className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span>Signed in as <strong>{user}</strong> · every run is saved</span>
        <button className="btn" type="button" onClick={() => auth("logout")}>Sign out</button>
      </div>
      {runs.length === 0 ? <span className="muted">No saved runs yet.</span> : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {runs.map((r) => (
            <button key={r.id} type="button" className="alt" onClick={() => open(r.id)}>{r.idea} · {r.ran_at}</button>
          ))}
        </div>
      )}
    </section>
  );
}
