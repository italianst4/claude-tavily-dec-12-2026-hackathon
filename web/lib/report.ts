// Founder report: turns an AnalysisResult already on screen into a Markdown file. No API calls.
import type { AnalysisResult } from "./types";

const cell = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const link = (url?: string) => (url && /^https?:\/\//.test(url) ? ` ([source](${url}))` : "");

export function toReport(r: AnalysisResult): string {
  const s = r.scores;
  const ranked = [...s.neighborhoods].sort((a, b) => b.total - a.total);
  const top = ranked[0];
  const budget = s.cheap_test.budget.reduce((a, b) => a + b.usd, 0);
  return [
    `# White Space Report: ${r.idea.name}`,
    `_${r.from_cache ? "Replayed from the last good live run" : "Live run"} · ${r.ran_at} · Tavily + Claude_`,
    "",
    "## Strategic value",
    s.headline || r.idea.why_fits,
    "",
    `- **Format:** ${r.idea.format} · **fit with you:** ${r.idea.fit}/10 · **est. startup cost:** $${r.idea.est_startup_cost_usd}`,
    top ? `- **Best place to test:** ${top.name}, match ${top.total}/100` : "",
    `- **Why it can work where others failed:** ${s.why_gap.so}`,
    "",
    "## Where to start",
    "| Neighborhood | Gap | Demand | Fit | Cost | Match |",
    "|---|---|---|---|---|---|",
    ...ranked.map((n) => `| ${cell(n.name)} | ${n.gap.score} | ${n.demand.score} | ${n.fit.score} | ${n.cost.score} | **${n.total}** |`),
    "",
    "## Why the gap exists",
    ...s.why_gap.findings.map((f) => `- ${f.text}${link(f.source)}`),
    "",
    `## Cheap test in ${s.cheap_test.neighborhood}`,
    ...s.cheap_test.steps.map((st, i) => `${i + 1}. ${st.step}${link(st.source)}`),
    "",
    `**Go / no-go:** ${s.cheap_test.go_no_go}`,
    "",
    `**Budget ($${budget}):** ${s.cheap_test.budget.map((b) => `${b.item} $${b.usd}`).join(" · ")}`,
    "",
    "## What to check before you change course",
    ...(s.caveats.length ? s.caveats.map((c) => `- ${c}`) : ["- None flagged."]),
    "",
    "_Scores are Claude's judgment from the cited web evidence, a starting point for your own legwork._",
    "",
  ].join("\n");
}

export function downloadReport(r: AnalysisResult) {
  const url = URL.createObjectURL(new Blob([toReport(r)], { type: "text/markdown" }));
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `white-space-report-${r.idea.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`,
  });
  a.click();
  URL.revokeObjectURL(url);
}
