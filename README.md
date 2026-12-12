# White Space Engine

> For would-be founders on Detroit's east side: tell it what you're good at, and it shows which business your neighborhood is missing, why the gap exists, where to test it first, and a cheap test you can run before signing any lease.

**Built at the Claude Community × Tavily Build Day, Detroit, Dec 12 2026 · Track: Main Street** (opening a business · knowing the local market). Claude Code + Claude API + Tavily.

Demo video: _link coming_

## The problem
A home cook on the east side with $2,000 and 15 hours a week wants to start something. Any chatbot will say "start a bakery." It can't tell her:
- whether Jefferson Chalmers or Osborn already has three bakeries,
- whether residents are actually asking for one (on r/Detroit, in BridgeDetroit, in food-access reporting),
- **why** the gap exists (rent, insurance, no grocery anchor, lending), and so which format survives it (preorders or a pop-up, not a storefront),
- what the city and state actually require for the first test (Michigan's cottage food rules, Detroit licensing).

Detroit's access gaps, food deserts above all, *are* the white space. This tool turns them into a specific "start here, test it this way" answer.

## What it does
1. **Profile → 3 ideas (Claude).** Skills, interests, budget, hours and risk tolerance in; 3 lease-free business ideas out, each with a format and why it fits. Kept deliberately thin; the local evidence is the point.
2. **Pick one → live Detroit evidence (Tavily).** For 5 real east-side neighborhoods (Jefferson Chalmers, Morningside, East English Village, Osborn, Islandview) it pulls existing competitors, resident demand signals, reasons the gap exists, and the official rules.
3. **Score every neighborhood (Claude).** Each part (gap, demand, fit, cost) is scored 1–10 with its reasoning and source URLs. **Match = 10 × ⁴√(gap × demand × fit × cost)**, out of 100. It's still the product, so one weak part sinks the match, but on a 0–100 scale. All four parts are shown separately.
4. **Cheap test.** For the top neighborhood: a pop-up, preorder or market-weekend plan with steps tied to official sources and a budget that fits.

## Challenge requirements
| Requirement | How we meet it | Where |
|---|---|---|
| Claude API at runtime | Generates ideas; reconciles Tavily evidence into four scored parts, a "why the gap exists" diagnosis and a cheap-test plan | [`engine.py`](engine.py) `propose_ideas`, `score` |
| Tavily at runtime | 14 calls per analysis, run in parallel: per-neighborhood supply and local-context searches (×5 each), demand and why-the-gap-exists searches preferring local outlets, a search restricted to official domains, then **extract** of those official pages | [`engine.py`](engine.py) `gather_evidence` |
| Detroit audience + Main Street problem | East-side would-be founders deciding what to start and where | this README, [`samples/`](samples/) |
| Four score parts visible | Bars for the top match, a table of all neighborhoods, and per-row evidence with sources | [`web/index.html`](web/index.html) |
| Proof it ran | Real run on the demo persona | [`samples/east-side-home-cook.json`](samples/east-side-home-cook.json) |

## How it works
```
profile ─▶ Claude (3 ideas) ─▶ best fit ─▶ Tavily ×14 in parallel ─▶ Claude (score + diagnose + plan) ─▶ web UI
                                        ├ search  "<category> in <neighborhood>, Detroit" ×5   → supply gap
                                        ├ search  food access / venues per neighborhood ×5      → gap + venues
                                        ├ search  demand signals, prefer local outlets + Reddit → demand
                                        ├ search  why businesses close / never open             → why the gap exists
                                        └ search  official domains only → extract w/ query      → rules for the cheap test
```
- **Tavily:** `search_depth="advanced"` with `include_domains=[reddit.com, bridgedetroit.com, outliermedia.org, freep.com, crainsdetroit.com, planetdetroit.org, …]` and `include_domains_mode="prefer"`, so Detroit sources rank first without hiding others. Rules come from `include_domains=[detroitmi.gov, michigan.gov, waynecounty.com]` only, then `extract(urls, query=…, chunks_per_source=3)` pulls just the relevant passages from those official pages.
- **Claude API (`claude-sonnet-5-5`):** told to use only the evidence and cite URLs from it, to score 3 ("unknown") when evidence is thin, and to separate *why* a gap exists from *whether* it exists. Returns JSON that the UI renders; the total is computed in code, not by the model.
- **Live first, cache as fallback:** every run is live. Each good run is saved locally, and it is replayed only if a live call fails, with a visible warning in the header saying so.
- **Web app:** [`server.py`](server.py) (Flask) streams Tavily's and Claude's progress to the page line by line as each call runs, so you watch the real calls happen. [`web/index.html`](web/index.html) implements our results-screen design in plain HTML, CSS and JS, with no build step. Ideas 2 and 3 show their fit score; clicking one runs the full Detroit analysis for it.
- **Claude Code:** scoped the brief against the judging rubric, wrote the pipeline and UI, and debugged the first runs.

## Run it
```bash
cp .env.example .env              # add TAVILY_API_KEY and ANTHROPIC_API_KEY
pip install -r requirements.txt
python server.py                  # open http://localhost:5050 (prefilled with the demo persona)
python engine.py                  # or: CLI run, which saves samples/east-side-home-cook.json
```

## Limits & what's next
- **Supply gap is an evidence-based 1–5 score, not businesses per 1,000 residents.** Next: Detroit business-license counts and population by neighborhood from the Detroit Open Data Portal, compared against similar areas.
- **No spending-leakage data yet**; demand comes from what residents write online, which skews toward people who post.
- 5 east-side neighborhoods are hardcoded; the scoring is general, but the list isn't.
- Scores are Claude's judgment from cited web evidence: a starting point for a founder's own legwork, not a market study.
