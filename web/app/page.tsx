"use client";

import { useEffect, useRef, useState } from "react";
import { downloadReport } from "@/lib/report";
import { CITIES, DEFAULT_CITY, cityById } from "@/lib/cities";
import { DEMO_PERSONA, type AnalysisResult, type Details, type Place, type Profile, type SignedIdea, type Source } from "@/lib/types";
import ResultMap from "./ResultMap";
import SearchMap from "./SearchMap";
import OnePager from "./OnePager";
import Account from "./Account";

const PARTS = [["Supply gap", "gap"], ["Demand signal", "demand"], ["Fit with you", "fit"], ["Low startup cost", "cost"]] as const;

/** Visual stages, each driven by real events streamed from the server (matched by service + keywords). */
const STAGES = [
  { title: "Understanding your idea", sub: "Claude turns it into a business type to search for", phase: 0, match: (l: string) => l.startsWith("Claude: reading") },
  { title: "Searching the area", sub: "Mapbox finds your neighborhood, its neighbors and nearby businesses", phase: 1, match: (l: string) => l.startsWith("Mapbox") },
  { title: "Considering the business potential", sub: "Tavily reads local news, Reddit, food-access reports and city rules", phase: 2, match: (l: string) => l.startsWith("Tavily") && /demand|rules|food access/.test(l) },
  { title: "Sizing up the local competition", sub: "Tavily checks existing businesses and their reviews", phase: 2, match: (l: string) => l.startsWith("Tavily") && /existing|competitors/.test(l) },
  { title: "Working out how to stand out", sub: "Claude scores each neighborhood and finds your edge", phase: 3, match: (l: string) => l.startsWith("Claude: weighing") },
];

function Src({ url }: { url?: string }) {
  if (!url || !/^https?:\/\//.test(url)) return null;
  return <a className="src" href={url} target="_blank" rel="noopener noreferrer">{url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 70)}</a>;
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1400);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

type Form = { skills: string; interests: string; budget_usd: string; hours_per_week: string; risk: string; area: string };
const EMPTY: Form = { skills: "", interests: "", budget_usd: "", hours_per_week: "", risk: "", area: "" };
type Tab = "score" | "neighborhoods" | "plan" | "why" | "sources";

export default function Home() {
  const [ideaText, setIdeaText] = useState("");
  const [form, setForm] = useState<Form>(EMPTY);
  const [mapToken, setMapToken] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [location, setLocation] = useState<Place | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [sheet, setSheet] = useState<Tab | null>(null);
  const [edgeOpen, setEdgeOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cityId, setCityId] = useState(DEFAULT_CITY);
  // The checklist item being edited stays open; answered items fold into a one-line summary.
  const [editing, setEditing] = useState<string | null>(null);
  // Answers Claude filled from the description. Those can be refreshed as the founder says more; anything they type themselves wins.
  const autoKeys = useRef(new Set<string>());
  const autoPlace = useRef("");
  const [reading, setReading] = useState(false);
  const [filledNote, setFilledNote] = useState("");
  const city = cityById(cityId);
  function changeCity(id: string) {
    // A searched spot only makes sense inside its own city.
    setCityId(id); setLocation(null); setPlaces([]); setQ(""); setGeoMsg(""); autoPlace.current = "";
    if (form.area === DEMO_PERSONA.area || form.area === city.name) setForm((f) => ({ ...f, area: "" }));
  }
  const runRef = useRef<HTMLDivElement>(null);
  const addLog = (m: string) => setLog((l) => [...l, m]);

  // Voice input: the browser's own speech recognition (no audio goes through our server).
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const recRef = useRef<any>(null);
  useEffect(() => { setVoiceOk(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)); }, []);
  function toggleVoice() {
    if (listening) { recRef.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    const base = ideaText.trim() ? ideaText.trim() + " " : "";
    rec.onresult = (e: any) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setIdeaText((base + t).slice(0, 600));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }
  useEffect(() => { fetch("/api/map-config").then((r) => r.json()).then((j) => setMapToken(j.token)).catch(() => {}); }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setSheet(null); setEdgeOpen(false); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  /** Browser print -> "Save as PDF", using the print-only one-pager; the title becomes the file name. */
  function printPlan() {
    if (!result) return;
    const prev = document.title;
    document.title = `White Space plan - ${result.idea.name}`;
    window.addEventListener("afterprint", () => { document.title = prev; }, { once: true });
    window.print();
  }

  async function post(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Request failed (${r.status})`);
    return r;
  }

  async function searchPlace() {
    setGeoMsg("Searching…");
    try {
      const { places } = await (await post("/api/geocode", { q, city: city.id })).json();
      setPlaces(places);
      setGeoMsg(places.length ? "" : `No ${city.name} match. Try a street, intersection or neighborhood.`);
    } catch (e) { setGeoMsg((e as Error).message); }
  }

  function useDemo() {
    setForm({ skills: DEMO_PERSONA.skills, interests: DEMO_PERSONA.interests, budget_usd: String(DEMO_PERSONA.budget_usd),
      hours_per_week: String(DEMO_PERSONA.hours_per_week), risk: DEMO_PERSONA.risk, area: city.id === "detroit" ? DEMO_PERSONA.area : "" });
    if (!ideaText) setIdeaText("A weekend peach cobbler and sweet potato pie preorder business");
  }

  const items: { key: keyof Form | "location"; label: string; done: boolean; required?: boolean }[] = [
    ...(mapToken ? [{ key: "location" as const, label: `Where in ${city.name}`, done: !!location, required: true }] : []),
    { key: "skills", label: "Skills and background", done: form.skills.trim().length > 2 },
    { key: "interests", label: "What you enjoy", done: form.interests.trim().length > 1 },
    { key: "budget_usd", label: "Budget", done: Number(form.budget_usd.replace(/[^0-9.]/g, "")) > 0 },
    { key: "hours_per_week", label: "Hours a week", done: Number(form.hours_per_week) > 0 },
    { key: "risk", label: "Risk you can take", done: form.risk.trim().length > 1 },
    { key: "area", label: "Area you know", done: form.area.trim().length > 1 },
  ];
  const doneCount = items.filter((i) => i.done).length;
  const ready = ideaText.trim().length >= 3 && items.every((i) => !i.required || i.done);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    const p: Profile = {
      skills: form.skills.trim() || "Not specified", interests: form.interests.trim(), risk: form.risk.trim() || "Low",
      area: form.area.trim() || city.name, city: city.id, budget_usd: Math.round(Number(form.budget_usd.replace(/[^0-9.]/g, "")) || 1000),
      hours_per_week: Math.max(1, Math.min(80, Math.round(Number(form.hours_per_week) || 10))),
      ...(location ? { location } : {}),
    };
    setProfile(p); setResult(null); setSheet(null); setEdgeOpen(false); setBusy(true); setCollapsed(true);
    setLog(["Claude: reading your idea…"]);
    setTimeout(() => runRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const { idea } = (await (await post("/api/idea", { profile: p, idea_text: ideaText.trim() })).json()) as { idea: SignedIdea };
      const { sig, ...plain } = idea;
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
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!line) continue;
          const m = JSON.parse(line);
          if (m.log) addLog(m.log);
          if (m.error) addLog("Error: " + m.error);
          if (m.result) setResult(m.result);
        }
      }
    } catch (err) {
      addLog("Error: " + (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const maxPhase = Math.max(-1, ...STAGES.filter((st) => log.some(st.match)).map((st) => st.phase));
  const error = log.find((l) => l.startsWith("Error"));
  const s = result?.scores;
  const top = s?.neighborhoods[0];
  const comps = result?.evidence.competitors || [];
  // Latest values for the async fill below (the timer and the request outlive the render that started them).
  const live = useRef({ cityId, location, mapToken, form });
  live.current = { cityId, location, mapToken, form };
  async function applyDetails(d: Details) {
    const { cityId: cur, location: loc, mapToken: tok, form: f } = live.current;
    let cid = cur;
    if (d.city !== "none" && d.city !== cur) { changeCity(d.city); cid = d.city; }
    const filled: string[] = [];
    const next = { ...f };
    (["skills", "interests", "risk", "area"] as const).forEach((k) => {
      if (d[k] && (!f[k].trim() || autoKeys.current.has(k)) && d[k] !== f[k]) { next[k] = d[k]; autoKeys.current.add(k); filled.push(k); }
    });
    (["budget_usd", "hours_per_week"] as const).forEach((k) => {
      const v = d[k] > 0 ? String(d[k]) : "";
      if (v && (!f[k].trim() || autoKeys.current.has(k)) && v !== f[k]) { next[k] = v; autoKeys.current.add(k); filled.push(k); }
    });
    if (filled.length) setForm(next);
    // A place they named: search it in the (possibly new) city and pick the best match, unless they chose one themselves.
    if (tok && d.place && d.place !== autoPlace.current && (!loc || autoPlace.current || cid !== cur)) {
      autoPlace.current = d.place;
      try {
        const { places } = await (await post("/api/geocode", { q: d.place, city: cid })).json();
        if (places.length) { setLocation(places[0]); setQ(places[0].label); setPlaces([]); setGeoMsg(""); filled.push("location"); }
        else { setQ(d.place); }
      } catch { /* the field stays open for them to search */ }
    }
    if (filled.length) setFilledNote(`Claude filled ${filled.length} detail${filled.length > 1 ? "s" : ""} from what you said`);
  }

  // Typed or spoken: a moment after the description stops changing, Claude reads it and fills what it can.
  const lastRead = useRef("");
  const readSeq = useRef(0);
  useEffect(() => {
    const text = ideaText.trim();
    if (busy || collapsed || text.length < 12 || text === lastRead.current) return;
    const t = setTimeout(async () => {
      lastRead.current = text;
      const seq = ++readSeq.current;
      setReading(true);
      try {
        const { details } = await (await post("/api/details", { text, city: cityId })).json();
        if (seq === readSeq.current) await applyDetails(details);
      } catch { /* best effort: the checklist still works by hand */ }
      finally { if (seq === readSeq.current) setReading(false); }
    }, listening ? 1400 : 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ideaText, listening, busy, collapsed]);

  const summary = (k: keyof Form | "location") =>
    k === "location" ? (location?.label.split(",").slice(0, 2).join(",") ?? "")
      : k === "budget_usd" ? `$${(Number(form.budget_usd.replace(/[^0-9.]/g, "")) || 0).toLocaleString()}`
      : k === "hours_per_week" ? `${form.hours_per_week} hrs a week`
      : form[k].trim();
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { autoKeys.current.delete(k); setForm({ ...form, [k]: e.target.value }); };
  const group = (title: string, list: Source[] = []) => (
    <div key={title} style={{ marginBottom: 14 }}><strong>{title}</strong><ul>{list.map((x, i) => <li key={i}>{x.title} <Src url={x.url} /></li>)}</ul></div>
  );

  return (
    <>
      <header className="hdr">
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="7" fill="none" stroke="#1d1d1f" strokeWidth="1.8" /><rect x="15" y="6" width="7" height="7" rx="2" fill="#0071e3" /></svg>
            <span style={{ fontWeight: 600, fontSize: 18, letterSpacing: "-0.02em" }}>White Space Engine</span>
            <span style={{ fontSize: 13, background: "#e8f2ff", color: "#0071e3", padding: "3px 10px", borderRadius: 999, fontWeight: 500 }}>{city.name}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 13, color: result ? (result.from_cache ? "#b25000" : "#1d7f3f") : "#6e6e73" }}>
              {!result ? "Live: Mapbox + Tavily + Claude" : result.from_cache ? `⚠ Live call failed, so showing the last good live run (${result.ran_at})` : `Live run · ${result.ran_at}`}
            </span>
            <Account onOpen={(r) => setResult(r)} refreshKey={result?.ran_at} />
          </div>
        </div>
      </header>

      <main className="wrap" style={{ padding: "56px 24px 80px", display: "flex", flexDirection: "column", gap: 28 }}>
        {/* Subtle citywide map of the chosen city behind the first view (one Mapbox Static Images request; CSP img-src allows api.mapbox.com) */}
        {mapToken && !collapsed && (
          <div key={city.id} className="bgmap" aria-hidden="true"
            style={{ backgroundImage: `url(https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${city.center[0]},${city.center[1]},${city.zoom},0/1280x800@2x?access_token=${encodeURIComponent(mapToken)})` }} />
        )}

        {/* After submit the form collapses to a one-line summary */}
        {collapsed && (
          <div className="card" style={{ width: "100%", maxWidth: 760, alignSelf: "center", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "18px 24px" }}>
            <div style={{ minWidth: 0 }}>
              <div className="eyebrow">Your idea</div>
              <div style={{ fontWeight: 600, fontSize: 19, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ideaText}</div>
              <div className="muted">{[location?.label.split(",")[0], profile && `$${profile.budget_usd.toLocaleString()}`, profile && `${profile.hours_per_week} hrs/week`].filter(Boolean).join(" · ")}</div>
            </div>
            <button type="button" className="alt" style={{ flex: "none", color: "#0071e3", fontWeight: 500 }} disabled={busy} onClick={() => setCollapsed(false)}>Edit the details</button>
          </div>
        )}

        {/* 1. One question; the checklist appears as they type */}
        <form onSubmit={submit} style={{ display: collapsed ? "none" : "flex", flexDirection: "column", gap: 20, alignItems: "center" }}>
          <div className="eyebrow">{city.name}&rsquo;s white space, for your idea</div>
          <h1 style={{ fontSize: "clamp(34px, 5.6vw, 56px)", lineHeight: 1.08, textAlign: "center", maxWidth: 960 }}>
            What business do you want<br />to build in{" "}
            {/* The city is a link-style picker: a native select laid over the name, so it's keyboard and screen-reader friendly */}
            <span className="citypick">
              {city.name}
              <select value={city.id} onChange={(e) => changeCity(e.target.value)} disabled={busy} aria-label="Choose a city">
                {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </span>?
          </h1>
          <div style={{ position: "relative", width: "100%", maxWidth: 760 }}>
            <textarea className="big" rows={1} autoFocus maxLength={600} value={ideaText} onChange={(e) => setIdeaText(e.target.value)}
              ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit(); } }}
              placeholder={listening ? "Listening…" : "e.g. weekend pie preorders. I'm a home baker with $2,000 and 15 hours a week"} aria-label={`What business do you want to build in ${city.name}?`}
              style={{ paddingRight: voiceOk ? 76 : undefined }} />
            {voiceOk && (
              <button type="button" className={`mic ${listening ? "on" : ""}`} onClick={toggleVoice}
                aria-label={listening ? "Stop recording" : "Say your idea"} title={listening ? "Stop recording" : "Say your idea"}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
              </button>
            )}
          </div>

          {(reading || filledNote) && ideaText.trim().length > 0 && (
            <div className="muted" aria-live="polite" style={{ marginTop: -8, fontSize: 14 }}>
              {reading ? <><span className="dot" /> Claude is reading what you said…</> : <>✦ {filledNote}</>}
            </div>
          )}
          {ideaText.trim().length > 0 && (
            <div className="card" style={{ width: "100%", maxWidth: 760, gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8, gap: 8, flexWrap: "wrap" }}>
                <h2 style={{ fontSize: 22 }}>A few details to check it locally</h2>
                <span className="muted">{doneCount} of {items.length} ready{!form.skills && <> · <button type="button" className="linkbtn" onClick={useDemo}>fill demo founder</button></>}</span>
              </div>
              {items.map((it) => it.done && editing !== it.key ? (
                // Answered: one compact line, so the questions still open stand out. Click to edit.
                <button key={it.key} type="button" className="check on mini" onClick={() => setEditing(it.key)} aria-label={`Edit ${it.label}`}>
                  <span className="tick">✓</span>
                  <span className="mini-label">{it.label}</span>
                  <span className="mini-val">{summary(it.key)}</span>
                  <span className="mini-edit">Edit</span>
                </button>
              ) : (
                <div key={it.key} className={`check ${it.done ? "on" : ""}`}
                  onFocus={() => setEditing(it.key)}
                  onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEditing((k) => (k === it.key ? null : k)); }}>
                  <span className="tick">{it.done ? "✓" : ""}</span>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                    <label>{it.label}{it.required ? " · required" : ""}</label>
                    {it.key === "location" ? (
                      <>
                        <div style={{ display: "flex", gap: 8 }}>
                          <input maxLength={120} autoFocus={editing === "location"} placeholder={city.id === "detroit" ? "Street, intersection or neighborhood, e.g. Mack Ave & Alter Rd" : `Street, intersection or neighborhood in ${city.name}`} value={q}
                            onChange={(e) => { setQ(e.target.value); setLocation(null); autoPlace.current = ""; }}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (q.trim().length > 1) searchPlace(); } }} />
                          <button type="button" className="btn" style={{ marginTop: 0, minHeight: 44 }} disabled={q.trim().length < 2} onClick={searchPlace}>Search</button>
                        </div>
                        {geoMsg && <span className="muted">{geoMsg}</span>}
                        {places.map((pl, i) => (
                          <button key={i} type="button" className="alt" style={{ flex: "none" }} onClick={() => { setLocation(pl); setPlaces([]); setQ(pl.label); setEditing(null); autoPlace.current = ""; }}>📍 {pl.label}</button>
                        ))}
                      </>
                    ) : it.key === "skills" ? (
                      <textarea rows={2} maxLength={600} autoFocus={editing === "skills"} value={form.skills} onChange={set("skills")} placeholder="What you're good at, and what you've done" />
                    ) : (
                      <input autoFocus={editing === it.key} maxLength={it.key === "budget_usd" ? 9 : it.key === "hours_per_week" ? 2 : 200}
                        inputMode={it.key === "budget_usd" || it.key === "hours_per_week" ? "numeric" : undefined}
                        value={form[it.key as keyof Form]} onChange={set(it.key as keyof Form)}
                        placeholder={({ interests: "What you enjoy doing", budget_usd: "$ you can put in", hours_per_week: "Hours per week", risk: "e.g. low: can't sign a lease", area: city.id === "detroit" ? "e.g. Detroit's east side" : `e.g. a part of ${city.name} you know` } as Record<string, string>)[it.key]} />
                    )}
                  </div>
                </div>
              ))}
              <button className="btn" type="submit" disabled={!ready || busy} style={{ marginTop: 16 }}>{busy ? `Checking ${city.name}…` : `Check my idea in ${city.name}`}</button>
            </div>
          )}
        </form>

        {/* 2. The visual run, driven by live events */}
        {(busy || log.length > 0) && !result && (
          <section ref={runRef} style={{ display: "flex", flexWrap: "wrap", gap: 24, scrollMarginTop: 80 }}>
            <div className="card" style={{ flex: "1 1 380px", gap: 18 }}>
              <h2 style={{ fontSize: 24 }}>Checking your idea in {city.name}</h2>
              {STAGES.map((st, i) => {
                const started = log.some(st.match);
                const state = maxPhase > st.phase ? "done" : started && !error ? "active" : started ? "done" : "pending";
                const last = [...log].reverse().find(st.match);
                return (
                  <div key={i} className={`stage ${state}`}>
                    <span className="ic">{state === "done" ? "✓" : ""}</span>
                    <div><div style={{ fontWeight: 600 }}>{st.title}</div><div className="muted">{state === "pending" ? st.sub : (last || st.sub).replace(/^\w+: /, "")}</div></div>
                  </div>
                );
              })}
              {error && <div style={{ color: "#ff3b30" }}>{error}</div>}
            </div>
            {mapToken && location && <div style={{ flex: "1 1 380px", minHeight: 360 }}><SearchMap token={mapToken} center={location} /></div>}
          </section>
        )}

        {/* 3. Results: only what matters most; details live in the side sheet */}
        {result && top && s && (
          <>
            <section ref={runRef} className="card hero" style={{ padding: 40, gap: 26, scrollMarginTop: 80 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 24, alignItems: "flex-end" }}>
                <div style={{ flex: "1 1 360px" }}>
                  <div className="eyebrow">{result.idea.format} · best spot: {top.name}</div>
                  <h1 style={{ fontSize: 48, lineHeight: 1.05, marginTop: 8 }}>{result.idea.name}</h1>
                  <p style={{ margin: "12px 0 0", fontSize: 19, color: "#6e6e73", maxWidth: "48ch" }}>{s.headline || result.idea.why_fits}</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 600, fontSize: 120, lineHeight: 0.85, letterSpacing: "-0.05em", color: "#0071e3" }}><CountUp to={top.total} /></div>
                  <div className="muted" style={{ fontWeight: 500, marginTop: 8 }}>White Space score in {top.name}, out of 100</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "16px 28px" }}>
                {PARTS.map(([label, k], i) => (
                  <div key={k} title={top[k].why}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 500 }}><span>{label}</span><span style={{ color: "#6e6e73" }}>{top[k].score}/10</span></div>
                    <div className="bar"><div className="grow" style={{ width: `${top[k].score * 10}%`, animationDelay: `${0.3 + i * 0.12}s` }} /></div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                <button type="button" className="linkbtn" onClick={() => setSheet("score")}>How this was calculated ›</button>
                <button type="button" className="linkbtn" onClick={() => setSheet("neighborhoods")}>Compare all {s.neighborhoods.length} neighborhoods ›</button>
              </div>
            </section>

            <section className="card">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <h2 style={{ fontSize: 28 }}>Local competition</h2>
                <span className="muted">{comps.length ? `${comps.length} nearby ${result.idea.category} businesses · Mapbox + Tavily reviews` : "From Tavily search results"}</span>
              </div>
              {mapToken && result.map?.center && <ResultMap result={result} token={mapToken} />}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
                {comps.slice(0, 4).map((c, i) => (
                  <div key={i} className="tile">
                    <strong>{c.name}</strong>
                    <span className="muted">{c.address ? c.address.split(",")[0] : c.category}</span>
                  </div>
                ))}
                {!comps.length && Object.entries(result.evidence.supply).slice(0, 4).map(([h, list]) => (
                  <div key={h} className="tile"><strong>{h}</strong><span className="muted">{list[0]?.title || "No listings found"}</span></div>
                ))}
              </div>
              <button type="button" className="btn" style={{ alignSelf: "center", marginTop: 6 }} onClick={() => setEdgeOpen(true)}>See how to differentiate</button>
            </section>

            <section style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
              <div className="card" style={{ flex: "1 1 340px" }}>
                <div className="eyebrow">Why the gap exists</div>
                <p style={{ margin: 0, fontSize: 19, lineHeight: 1.4 }}>{s.why_gap.so}</p>
                <button type="button" className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => setSheet("why")}>See the evidence ›</button>
              </div>
              <div className="card" style={{ flex: "1 1 340px" }}>
                <div className="eyebrow">Test it before you spend · {s.cheap_test.neighborhood}</div>
                <p style={{ margin: 0, fontSize: 19, lineHeight: 1.4 }}>{s.cheap_test.go_no_go}</p>
                {s.cheap_test.steps[0] && <div className="muted" style={{ fontSize: 15 }}><strong style={{ color: "#1d1d1f" }}>First step:</strong> {s.cheap_test.steps[0].step}</div>}
                <button type="button" className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => setSheet("plan")}>Full plan and budget ›</button>
              </div>
            </section>

            <div style={{ display: "flex", gap: 20, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn" style={{ marginTop: 0 }} onClick={() => printPlan()}>Download 1-page plan (PDF)</button>
              <button type="button" className="alt" style={{ flex: "none" }} onClick={() => downloadReport(result)}>Download report (Markdown)</button>
              <button type="button" className="linkbtn" onClick={() => setSheet("sources")}>All sources behind this result ›</button>
            </div>
          </>
        )}
      </main>

      {result && <OnePager result={result} profile={profile} ideaText={ideaText} />}

      {/* Differentiation modal */}
      {edgeOpen && s && (
        <div className="scrim" onClick={() => setEdgeOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="How to differentiate" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: 28 }}>How to stand out</h2>
              <button type="button" className="close" aria-label="Close" onClick={() => setEdgeOpen(false)}>×</button>
            </div>
            <p className="muted" style={{ margin: 0 }}>Claude's read of {comps.length ? `${comps.length} nearby competitors and what reviews and news say about them` : "the existing businesses Tavily found"}</p>
            {s.edge.map((e, i) => (
              <div key={i} className="tile edge" style={{ animationDelay: `${i * 0.1}s` }}>
                <strong style={{ fontSize: 18 }}>{e.idea}</strong>
                <span className="muted">Beats: {e.beats}</span>
                <span style={{ fontSize: 15 }}>{e.why}</span>
                <Src url={e.source} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Details side sheet */}
      {sheet && s && result && (
        <div className="scrim" onClick={() => setSheet(null)}>
          <aside className="sheet" role="dialog" aria-modal="true" aria-label="Details" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: 24 }}>Details</h2>
              <button type="button" className="close" aria-label="Close" onClick={() => setSheet(null)}>×</button>
            </div>
            <div className="seg">
              {([["score", "Score"], ["neighborhoods", "Neighborhoods"], ["plan", "Test plan"], ["why", "Why the gap"], ["sources", "Sources"]] as const).map(([k, l]) => (
                <button key={k} type="button" className={sheet === k ? "on" : ""} onClick={() => setSheet(k)}>{l}</button>
              ))}
            </div>
            {sheet === "score" && top && (() => {
              const parts = ["gap", "demand", "fit", "cost"] as const;
              const label = { gap: "Supply gap", demand: "Demand signal", fit: "Fit with you", cost: "Low startup cost" };
              const prod = parts.reduce((a, k) => a * top[k].score, 1);
              const spend = s.cheap_test.budget.reduce((a, b) => a + b.usd, 0);
              // Ways to improve, from this run's own data: weakest parts first.
              const tips: string[] = [];
              for (const k of [...parts].sort((a, b) => top[a].score - top[b].score).slice(0, 3)) {
                if (top[k].score >= 9) continue;
                const better = s.neighborhoods.filter((n) => n[k].score > top[k].score).sort((a, b) => b[k].score - a[k].score)[0];
                if (k === "gap") tips.push(better ? `Raise the supply gap: ${better.name} has fewer existing options (${better[k].score}/10 vs ${top[k].score}/10).` : `Raise the supply gap: offer what nearby competitors don't${s.edge[0] ? `, e.g. "${s.edge[0].idea}"` : ""}.`);
                if (k === "demand") tips.push(`Prove demand before spending: ${s.cheap_test.go_no_go}${better ? ` ${better.name} shows stronger demand signals (${better[k].score}/10).` : ""}`);
                if (k === "fit") tips.push(`Improve fit: ${top.fit.why} Add hours, a partner, or narrow the menu to what you already do best.`);
                if (k === "cost") tips.push(`Lower startup cost: skip the lease and follow the test plan (about $${spend.toLocaleString()}).${better ? ` ${better.name} is cheaper to test (${better[k].score}/10).` : ""}`);
              }
              if (s.edge[1]) tips.push(`Stand out: ${s.edge[1].idea}. ${s.edge[1].why}`);
              return (
                <>
                  <div className="tile">
                    <strong>Score = 10 × ⁴√(gap × demand × fit × cost)</strong>
                    <span className="muted">Each part is scored 1–10 by Claude from cited Tavily and Mapbox evidence, and the total is computed in code. It multiplies, so one weak part pulls the whole score down.</span>
                    <span style={{ fontSize: 15 }}>10 × ⁴√({parts.map((k) => top[k].score).join(" × ")}) = 10 × ⁴√{prod} = <b style={{ color: "#0071e3" }}>{top.total}</b></span>
                  </div>
                  {parts.map((k) => (
                    <div key={k} className="tile">
                      <div style={{ display: "flex", justifyContent: "space-between" }}><strong>{label[k]}</strong><strong style={{ color: "#0071e3" }}>{top[k].score}/10</strong></div>
                      <div className="bar"><div style={{ width: `${top[k].score * 10}%` }} /></div>
                      <span style={{ fontSize: 14 }}>{top[k].why}</span>
                      {(top[k].sources || []).slice(0, 2).map((u, j) => <Src key={j} url={u} />)}
                    </div>
                  ))}
                  <h2 style={{ fontSize: 20, marginTop: 8 }}>How to improve your score</h2>
                  <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
                    {tips.map((t, i) => <li key={i} style={{ display: "flex", gap: 12 }}><span className="num">{i + 1}</span><span style={{ fontSize: 15 }}>{t}</span></li>)}
                  </ol>
                </>
              );
            })()}
            {sheet === "neighborhoods" && s.neighborhoods.map((n) => (
              <div key={n.name} className="tile">
                <div style={{ display: "flex", justifyContent: "space-between" }}><strong>{n.name}</strong><strong style={{ color: "#0071e3" }}>{n.total}</strong></div>
                <span className="muted">Gap {n.gap.score} · Demand {n.demand.score} · Fit {n.fit.score} · Cost {n.cost.score}</span>
                <span style={{ fontSize: 14 }}>{n.gap.why} {n.demand.why}</span>
                {n.venues && n.venues !== "not found" && <span className="muted">Pop-up venues: {n.venues}</span>}
                {[...(n.gap.sources || []), ...(n.demand.sources || [])].slice(0, 3).map((u, j) => <Src key={j} url={u} />)}
              </div>
            ))}
            {sheet === "plan" && (
              <>
                <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
                  {s.cheap_test.steps.map((st, i) => (
                    <li key={i} style={{ display: "flex", gap: 12 }}><span className="num">{i + 1}</span><span style={{ fontSize: 15 }}>{st.step}{st.source && <><br /><Src url={st.source} /></>}</span></li>
                  ))}
                </ol>
                <div className="tile"><strong>Budget: ${s.cheap_test.budget.reduce((a, b) => a + b.usd, 0).toLocaleString()} of ${profile?.budget_usd.toLocaleString()}</strong>
                  {s.cheap_test.budget.map((b, i) => <span key={i} className="muted">{b.item}: ${b.usd}</span>)}</div>
              </>
            )}
            {sheet === "why" && (
              <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 12, fontSize: 15 }}>
                {s.why_gap.findings.map((f, i) => <li key={i}>{f.text}<br /><Src url={f.source} /></li>)}
              </ul>
            )}
            {sheet === "sources" && (
              <div className="sources" style={{ display: "block" }}>
                {s.caveats.length > 0 && <p className="muted"><strong>Caveats:</strong> {s.caveats.join(" ")}</p>}
                {group("Demand signals (local news, Reddit)", result.evidence.demand)}
                {group("Why the gap exists", result.evidence.why_gap)}
                {group("Official rules (extracted)", result.evidence.rules)}
                {comps.filter((c) => c.web?.length).map((c) => group(`${c.name}: reviews and news`, c.web))}
                {Object.entries(result.evidence.neighborhood_context || {}).map(([h, list]) => group(`${h}: local context`, list))}
                {Object.entries(result.evidence.supply || {}).map(([h, list]) => group(`${h}: existing businesses`, list))}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
