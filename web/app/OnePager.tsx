import { cityById } from "@/lib/cities";
import type { AnalysisResult, Profile } from "@/lib/types";

const cut = (x: string, n: number) => (x.length > n ? x.slice(0, n - 1).trimEnd() + "…" : x);

/** Print-only one-page business plan built from the on-screen result. Hidden on screen; window.print() -> Save as PDF. */
export default function OnePager({ result, profile, ideaText }: { result: AnalysisResult; profile: Profile | null; ideaText: string }) {
  const s = result.scores;
  const top = s.neighborhoods[0];
  const comps = result.evidence.competitors || [];
  const budget = s.cheap_test.budget.reduce((a, b) => a + b.usd, 0);
  const sources = Array.from(new Set([
    ...s.why_gap.findings.map((f) => f.source), ...s.cheap_test.steps.map((x) => x.source), ...s.edge.map((e) => e.source),
  ].filter((u): u is string => !!u && /^https?:\/\//.test(u)))).slice(0, 6);

  return (
    <div className="onepager" aria-hidden="true">
      <div className="op-head">
        <div>
          <div className="op-eyebrow">One-page business plan · {cityById(profile?.city).name}</div>
          <h1>{result.idea.name}</h1>
          <div className="op-sub">{ideaText} · {result.idea.format}</div>
        </div>
        <div className="op-score"><b>{top.total}</b><span>White Space score<br />in {top.name}</span></div>
      </div>

      <div className="op-grid">
        <section>
          <h2>The opportunity</h2>
          <p>{s.headline}</p>
          <table className="op-t"><tbody>
            {(["gap", "demand", "fit", "cost"] as const).map((k) => (
              <tr key={k}><th>{{ gap: "Supply gap", demand: "Demand signal", fit: "Fit with founder", cost: "Low startup cost" }[k]}</th><td>{top[k].score}/10</td><td>{cut(top[k].why, 110)}</td></tr>
            ))}
          </tbody></table>
        </section>
        <section>
          <h2>Founder</h2>
          <p>{cut(profile?.skills || "", 160)}</p>
          <p className="op-muted">Budget ${profile?.budget_usd.toLocaleString()} · {profile?.hours_per_week} hrs/week · Risk: {profile?.risk}{result.map?.center ? ` · Near ${result.map.center.label.split(",")[0]}` : ""}</p>
          <h2>Where to start</h2>
          <p>{s.neighborhoods.slice(0, 3).map((n) => `${n.name} (${n.total})`).join(" · ")}</p>
        </section>
        <section>
          <h2>Why the gap exists</h2>
          <ul>{s.why_gap.findings.slice(0, 2).map((f, i) => <li key={i}>{cut(f.text, 150)}</li>)}</ul>
          <p><b>So:</b> {s.why_gap.so}</p>
        </section>
        <section>
          <h2>Competition and how to stand out</h2>
          {comps.length > 0 && <p className="op-muted">Nearby: {comps.slice(0, 5).map((c) => c.name).join(", ")}</p>}
          <ul>{s.edge.slice(0, 3).map((e, i) => <li key={i}><b>{e.idea}.</b> {cut(e.why, 120)}</li>)}</ul>
        </section>
        <section className="op-wide">
          <h2>Test it before you spend · {s.cheap_test.neighborhood}</h2>
          <ol>{s.cheap_test.steps.slice(0, 4).map((x, i) => <li key={i}>{cut(x.step, 170)}</li>)}</ol>
          <p><b>Go / no-go:</b> {s.cheap_test.go_no_go}</p>
          <p className="op-muted"><b>Budget ${budget.toLocaleString()}:</b> {s.cheap_test.budget.map((b) => `${b.item} $${b.usd}`).join(" · ")}</p>
        </section>
      </div>

      <div className="op-foot">
        <div>Sources: {sources.map((u) => u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)).join(" · ")}</div>
        <div>Generated {result.ran_at} by White Space Engine from live Mapbox, Tavily and Claude results. Scores are judgment from cited web evidence, not a market study.</div>
      </div>
    </div>
  );
}
