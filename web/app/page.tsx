"use client";

import { useEffect, useState } from "react";
import { DEMO_PERSONA, type AnalysisResult, type Place, type Profile, type SignedIdea, type Source } from "@/lib/types";
import ResultMap from "./ResultMap";
import { downloadReport } from "@/lib/report";

const PARTS = [["Supply gap", "gap"], ["Demand signal", "demand"], ["Fit with you", "fit"], ["Low startup cost", "cost"]] as const;

/** Only render http(s) links from model/web output; anything else becomes plain text. */
function Src({ url }: { url?: string }) {
  if (!url) return null;
  if (!/^https?:\/\//.test(url)) return <span className="src">{url}</span>;
  return (
    <a className="src" href={url} target="_blank" rel="noopener noreferrer">
      {url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 70)}
    </a>
  );
}

/** Live progress as an Apple-style checklist. Each line is a real event streamed from the server; lines from the
 *  service that is currently working (Mapbox, Tavily or Claude) spin, earlier ones are checked. */
function Steps({ lines, busy }: { lines: string[]; busy: boolean }) {
  const who = (l: string) => l.split(":")[0];
  const current = busy ? who(lines[lines.length - 1] || "") : "";
  // Only the trailing run of lines from the service that's working now is active (earlier runs are done).
  let runStart = lines.length;
  while (busy && runStart > 0 && who(lines[runStart - 1]) === current) runStart--;
  return (
    <ul className="steps" aria-live="polite">
      {lines.map((l, i) => {
        const err = l.startsWith("Error");
        const state = err ? "err" : busy && i >= runStart ? "active" : "done";
        const at = l.indexOf(": ");
        return (
          <li key={i} className={state}>
            <span className="ic">{state === "done" ? "✓" : state === "err" ? "!" : ""}</span>
            <span>{at > 0 && at < 12 ? <><b>{l.slice(0, at)}</b> {l.slice(at + 2)}</> : l}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function Home() {
  const [form, setForm] = useState({
    skills: DEMO_PERSONA.skills, interests: DEMO_PERSONA.interests, risk: DEMO_PERSONA.risk, area: DEMO_PERSONA.area,
    budget_usd: String(DEMO_PERSONA.budget_usd), hours_per_week: String(DEMO_PERSONA.hours_per_week),
  });
  const [mapToken, setMapToken] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [location, setLocation] = useState<Place | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  useEffect(() => { fetch("/api/map-config").then((r) => r.json()).then((j) => setMapToken(j.token)).catch(() => {}); }, []);

  async function searchPlace() {
    setGeoMsg("Searching…");
    try {
      const { places } = await (await post("/api/geocode", { q })).json();
      setPlaces(places);
      setGeoMsg(places.length ? "" : "No Detroit match. Try a street, intersection or neighborhood.");
    } catch (e) {
      setGeoMsg((e as Error).message);
    }
  }
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ideas, setIdeas] = useState<SignedIdea[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const addLog = (m: string) => setLog((l) => [...l, m]);

  async function post(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Request failed (${r.status})`);
    return r;
  }

  async function analyze(p: Profile, idea: SignedIdea) {
    setBusy(true);
    setResult(null);
    const { sig, ...plain } = idea;
    try {
      const r = await post("/api/analyze", { profile: p, idea: plain, sig });
      const reader = r.body!.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (!line) continue;
          const m = JSON.parse(line);
          if (m.log) addLog(m.log);
          if (m.error) addLog("Error: " + m.error);
          if (m.result) setResult(m.result);
        }
      }
    } catch (e) {
      addLog("Error: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const p: Profile = {
      ...form,
      ...(location ? { location } : {}),
      budget_usd: Math.round(Number(form.budget_usd.replace(/[^0-9.]/g, "")) || 0),
      hours_per_week: Math.max(1, Math.min(80, Math.round(Number(form.hours_per_week) || 1))),
    };
    setProfile(p);
    setIdeas([]);
    setResult(null);
    setOpen(null);
    setLog(["Claude: matching your skills to business formats…"]);
    setBusy(true);
    try {
      const { ideas } = await (await post("/api/ideas", { profile: p })).json();
      setIdeas(ideas);
      addLog(`Claude: ${ideas.length} ideas. Checking the best fit, "${ideas[0].name}", against Detroit data…`);
      await analyze(p, ideas[0]);
    } catch (err) {
      addLog("Error: " + (err as Error).message);
      setBusy(false);
    }
  }

  const s = result?.scores;
  const top = s?.neighborhoods[0];
  const field = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });
  const budgetTotal = s ? s.cheap_test.budget.reduce((a, b) => a + b.usd, 0) : 0;
  const group = (title: string, items: Source[] = []) => (
    <div key={title}>
      <strong>{title}</strong>
      <ul>{items.map((x, i) => <li key={i}>{x.title} <Src url={x.url} /></li>)}</ul>
    </div>
  );

  return (
    <>
      <header className="hdr">
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="7" fill="none" stroke="#1d1d1f" strokeWidth="1.8" /><rect x="15" y="6" width="7" height="7" rx="2" fill="#0071e3" /></svg>
            <span style={{ fontWeight: 600, fontSize: 18, letterSpacing: "-0.02em" }}>White Space Engine</span>
            <span style={{ fontSize: 13, background: "#e8f2ff", color: "#0071e3", padding: "3px 10px", borderRadius: 999, fontWeight: 500 }}>Detroit</span>
          </div>
          <span style={{ fontSize: 13, color: result ? (result.from_cache ? "#b25000" : "#1d7f3f") : "#6e6e73" }}>
            {!result ? "Live web evidence via Tavily · reasoning by Claude"
              : result.from_cache ? `⚠ Live call failed, so showing the last good live run (${result.ran_at})`
              : `Live run · ${result.ran_at} · Tavily + Claude`}
          </span>
        </div>
      </header>

      <main className="wrap" style={{ padding: "40px 24px 72px", display: "flex", flexDirection: "column", gap: 28 }}>
        <section style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "stretch" }}>
          <form onSubmit={submit} className="card" style={{ flex: "1 1 300px", gap: 14 }}>
            <h2 style={{ fontSize: 24 }}>Your profile</h2>
            <div className="field"><label htmlFor="sk">Skills and background</label><textarea id="sk" rows={3} maxLength={600} {...field("skills")} /></div>
            <div className="field"><label htmlFor="in">What you enjoy</label><input id="in" maxLength={300} {...field("interests")} /></div>
            <div style={{ display: "flex", gap: 12 }}>
              <div className="field" style={{ flex: 1 }}><label htmlFor="bu">Budget ($)</label><input id="bu" inputMode="numeric" maxLength={9} {...field("budget_usd")} /></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="hr">Hours a week</label><input id="hr" inputMode="numeric" maxLength={2} {...field("hours_per_week")} /></div>
            </div>
            <div className="field"><label htmlFor="ri">Risk you can take</label><input id="ri" maxLength={200} {...field("risk")} /></div>
            <div className="field"><label htmlFor="ar">Area you know</label><input id="ar" maxLength={100} {...field("area")} /></div>
            {mapToken && (
              <div className="field">
                <label htmlFor="geo">Where in Detroit? (optional, via Mapbox)</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input id="geo" maxLength={120} placeholder="e.g. Mack Ave & Alter Rd, or Osborn" value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (q.trim().length > 1) searchPlace(); } }} />
                  <button type="button" className="btn" style={{ marginTop: 0, padding: "0 14px", minHeight: 44 }}
                    disabled={q.trim().length < 2} onClick={searchPlace}>Search</button>
                </div>
                {location && <div className="muted">📍 {location.label} <button type="button" className="alt" style={{ display: "inline", padding: "2px 8px", minHeight: 0, flex: "none" }} onClick={() => setLocation(null)}>clear</button></div>}
                {geoMsg && <div className="muted">{geoMsg}</div>}
                {places.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {places.map((pl, i) => (
                      <button key={i} type="button" className="alt" style={{ flex: "none", border: "1px solid #d6d6d6" }}
                        onClick={() => { setLocation(pl); setPlaces([]); setQ(pl.label); }}>{pl.label}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button className="btn" type="submit" disabled={busy}>{busy ? "Working…" : "Find my white space"}</button>
          </form>

          <div className="card hero" style={{ flex: "2 1 520px", padding: 36, gap: 24 }}>
            {!log.length && !result && (
              <div>
                <div className="eyebrow">How it works</div>
                <h1 style={{ fontSize: 48, lineHeight: 1.06, marginTop: 8 }}>Which business is your neighborhood missing?</h1>
                <p style={{ margin: "14px 0 0", fontSize: 19, lineHeight: 1.45, color: "#6e6e73", maxWidth: "50ch" }}>
                  Claude suggests 3 businesses that fit you. Tavily then searches Detroit news, Reddit, and city and state sites live for the best one.
                  It checks who already sells it, whether residents are asking for it, and why the gap exists. Every east-side neighborhood is scored on <strong>gap × demand × fit × cost</strong>.
                </p>
              </div>
            )}
            {(busy || (!result && log.length > 0)) && <Steps lines={log} busy={busy} />}
            {result && top && s && (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
                  <div style={{ flex: "1 1 280px" }}>
                    <div className="eyebrow">Top match · {result.idea.format}</div>
                    <h1 style={{ fontSize: 44, lineHeight: 1.06, marginTop: 8 }}>{result.idea.name}</h1>
                    <p style={{ margin: "12px 0 0", fontSize: 17, color: "#6e6e73", maxWidth: "46ch" }}>{s.headline || result.idea.why_fits}</p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 600, fontSize: 96, lineHeight: 0.9, letterSpacing: "-0.05em", color: "#0071e3" }}>{top.total}</div>
                    <div className="muted" style={{ fontWeight: 500 }}>out of 100 in {top.name}</div>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "14px 24px" }}>
                  {PARTS.map(([label, k]) => (
                    <div key={k} title={top[k].why}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 500 }}><span>{label}</span><span style={{ color: "#6e6e73" }}>{top[k].score}/10</span></div>
                      <div className="bar"><div style={{ width: `${top[k].score * 10}%` }} /></div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="muted" style={{ marginBottom: 10 }}>Other ideas · fit score only, so click one to check it against Detroit data</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {ideas.filter((i) => i.name !== result.idea.name).map((i) => (
                      <button key={i.sig} type="button" className="alt" disabled={busy}
                        onClick={() => { setLog([`Checking "${i.name}" against Detroit data…`]); setOpen(null); analyze(profile!, i); }}>
                        <span><strong>{i.format}</strong> · {i.name}</span><strong title="Fit with you, before checking Detroit data">fit {i.fit}/10</strong>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        {result && s && (
          <>
            <section className="card">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <h2 style={{ fontSize: 28 }}>Where to start</h2>
                <span className="muted">Ranked for {result.idea.name.toLowerCase()} · {result.map?.center ? `around ${result.map.center.label}` : "5 east-side neighborhoods"}</span>
                <button type="button" className="btn" onClick={() => downloadReport(result)}>Download report</button>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: 640 }}>
                  <thead><tr>
                    <th scope="col" style={{ width: "22%" }}>Neighborhood</th>
                    <th scope="col" style={{ width: "13%" }}>Supply gap</th>
                    <th scope="col" style={{ width: "13%" }}>Demand</th>
                    <th scope="col" style={{ width: "13%" }}>Fit</th>
                    <th scope="col" style={{ width: "13%" }}>Low cost</th>
                    <th scope="col" style={{ width: "18%" }}>Pop-up venues</th>
                    <th scope="col" style={{ width: "8%", textAlign: "right" }}>Match</th>
                  </tr></thead>
                  <tbody>
                    {s.neighborhoods.flatMap((n, i) => [
                      <tr key={`r${i}`} className="row" onClick={() => setOpen(open === i ? null : i)}>
                        <th scope="row" style={{ fontWeight: 600 }}>{n.name}</th>
                        <td>{n.gap.score}/10</td><td>{n.demand.score}/10</td><td>{n.fit.score}/10</td><td>{n.cost.score}/10</td>
                        <td>{n.venues}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{n.total}</td>
                      </tr>,
                      open === i ? (
                        <tr key={`d${i}`} className="detail"><td colSpan={7}>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
                            {(["gap", "demand", "fit", "cost"] as const).map((k) => (
                              <div key={k}><strong>{k[0].toUpperCase() + k.slice(1)}:</strong> {n[k].why}
                                <div>{(n[k].sources || []).map((u, j) => <div key={j}><Src url={u} /></div>)}</div>
                              </div>
                            ))}
                          </div>
                        </td></tr>
                      ) : null,
                    ])}
                  </tbody>
                </table>
              </div>
              <div className="muted">Match = 10 × ⁴√(gap × demand × fit × cost). Each part is 1–10, and one weak part pulls the whole match down. Click a row to see the evidence.</div>
            </section>

            {mapToken && result.map?.center && (
              <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <ResultMap result={result} token={mapToken} />
                <div className="muted">Blue labels: neighborhoods and their match. Dark dots: existing {result.idea.category} businesses found by Mapbox (click for name).</div>
              </section>
            )}

            {s.edge?.length > 0 && (
              <section className="card">
                <h2 style={{ fontSize: 24 }}>Your competitive edge</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Claude's read of {result.evidence.competitors?.length ? `${result.evidence.competitors.length} nearby competitors (Mapbox) and what reviews and news say about them (Tavily)` : "the existing businesses Tavily found"}
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16 }}>
                  {s.edge.map((e, i) => (
                    <div key={i} style={{ background: "#f5f5f7", borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 8 }}>
                      <strong style={{ fontSize: 18, letterSpacing: "-0.02em" }}>{e.idea}</strong>
                      <span className="muted">Beats: {e.beats}</span>
                      <span style={{ fontSize: 15 }}>{e.why}</span>
                      <Src url={e.source} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
              <div className="card" style={{ flex: "1 1 340px" }}>
                <h2 style={{ fontSize: 24 }}>Why the gap exists</h2>
                <p className="muted" style={{ margin: 0 }}>What Tavily found in Detroit news, local posts and reports</p>
                <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
                  {s.why_gap.findings.map((f, i) => <li key={i}>{f.text}<br /><Src url={f.source} /></li>)}
                </ul>
                <div style={{ background: "#f5f5f7", borderRadius: 14, padding: "14px 16px", fontSize: 15 }}><strong>So:</strong> {s.why_gap.so}</div>
              </div>
              <div className="card" style={{ flex: "1 1 340px", gap: 16 }}>
                <h2 style={{ fontSize: 24 }}>Test it before you spend <span style={{ fontWeight: 500, color: "#0071e3" }}>· {s.cheap_test.neighborhood}</span></h2>
                <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
                  {s.cheap_test.steps.map((st, i) => (
                    <li key={i} style={{ display: "flex", gap: 12 }}><span className="num">{i + 1}</span><span>{st.step}{st.source && <><br /><Src url={st.source} /></>}</span></li>
                  ))}
                </ol>
                <div style={{ background: "#e8f2ff", borderRadius: 14, padding: "14px 16px", fontSize: 15 }}><strong style={{ color: "#0071e3" }}>Go / no-go:</strong> {s.cheap_test.go_no_go}</div>
                <div style={{ fontSize: 14 }}>
                  <strong>Budget: ${budgetTotal.toLocaleString()} of ${profile?.budget_usd.toLocaleString()}</strong>
                  {" · "}{s.cheap_test.budget.map((b) => `${b.item} $${b.usd}`).join(" · ")}
                </div>
                <a href="#sources" style={{ marginTop: "auto", alignSelf: "flex-start", background: "#0071e3", color: "#fff", padding: "12px 22px", borderRadius: 980, fontWeight: 500, textDecoration: "none", minHeight: 44, boxSizing: "border-box", display: "flex", alignItems: "center" }}>See every source behind this</a>
              </div>
            </section>

            <section id="sources" className="card">
              <h2 style={{ fontSize: 24 }}>Sources</h2>
              {s.caveats.length > 0 && <p className="muted" style={{ margin: 0 }}><strong>Caveats:</strong> {s.caveats.join(" ")}</p>}
              <div className="sources">
                {group("Demand signals (local news, Reddit)", result.evidence.demand)}
                {group("Why the gap exists", result.evidence.why_gap)}
                {group("Official rules (detroitmi.gov, michigan.gov, extracted)", result.evidence.rules)}
                {Object.entries(result.evidence.neighborhood_context || {}).map(([h, items]) => group(`${h}: local context`, items))}
                {Object.entries(result.evidence.supply || {}).map(([h, items]) => group(`${h}: existing businesses`, items))}
                {(result.evidence.competitors || []).filter((c) => c.web?.length).map((c) => group(`${c.name}: reviews and news`, c.web))}
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}
