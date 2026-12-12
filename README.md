# White Space Engine

> For would-be founders on Detroit's east side: tell it what you're good at, and it shows which business your neighborhood is missing, why the gap exists, where to test it first, and a cheap test you can run before signing any lease.

**Built at the Claude Community × Tavily Build Day, Detroit, Dec 12 2026 · Track: Main Street** (opening a business · knowing the local market). Claude Code + Claude API + Tavily.

Latest live run: [`samples/east-side-home-cook-live-219pm.json`](samples/east-side-home-cook-live-219pm.json) ([screenshots](#latest-live-run-driven-end-to-end-by-playwright-dec-12-2026-219-pm))

## The problem
A home cook on the east side with $2,000 and 15 hours a week wants to start something. Any chatbot will say "start a bakery." It can't tell her:
- whether Jefferson Chalmers or Osborn already has bakeries,
- whether residents are asking for one (on r/Detroit, in BridgeDetroit, in food-access reporting),
- **why** the gap exists (rent, insurance, no grocery anchor, lending), and so which format survives it (preorders or a pop-up, not a storefront),
- what Michigan and Detroit require for the first test (cottage food rules, licensing).

Detroit's access gaps, food access above all, *are* the white space. This tool turns them into a specific "start here, test it this way" answer.

**How founders would reach it:** it is designed to run in a first meeting with a would-be founder at intake programs like [Detroit Means Business](https://detroitmeansbusiness.org/) or TechTown, so the founder leaves with a tested-idea plan instead of a blank page. It has not been piloted with them yet.

### Why this matters in Detroit (Tavily research)
Researched with the Tavily Research API. Full reports with sources: [`docs/research/market.md`](docs/research/market.md), [`docs/research/competitors.md`](docs/research/competitors.md).
- **Many Detroiters want to start a business.** In a 2019 University of Michigan survey of 700+ Detroiters, 29% called themselves entrepreneurs, rising to over 40% once given a definition ([Detroit Future City report](https://detroitfuturecity.com/wp-content/uploads/2020/06/DFC-Entrepreneurship-and-Economic-Opportunity-Report-FINAL.pdf)).
- **They start with very little capital.** In NEI's 2023 survey of 1,235 small-business owners in the region, 86% funded their business from personal savings and only 17% had applied to any lender ([NEI, May 2024](https://neweconomyinitiative.org/wp-content/uploads/2024/05/State-of-Micro-and-Small-Businesses-in-the-Detroit-region_May_2024.pdf)). Lease-free tests matter.
- **Business ownership doesn't match the population.** Detroit is 78% Black, but Black-owned firms are about 10% of its businesses ([Chicago Fed, 2021](https://www.chicagofed.org/publications/blogs/michigan-economy/2021/detroit-business-ownership-racial-parity)).
- **Food access is a gap you can measure.** Detroit lost 10 grocery stores after 2017 ([BridgeDetroit](https://www.bridgedetroit.com/grocery-store-access-detroiters)), and Jefferson Chalmers went decades without a grocery store.

### What exists today, and the gap
No tool takes a low-capital founder's skills and returns *which business, where, and why the gap exists*:
- **AI idea generators and validators** (ChatGPT, ValidatorAI, DimeADozen): generic ideas with no neighborhood demand data.
- **Location analytics** (Placer.ai at [$12k–$34k a year](https://marketintelligencetools.com/reports/placer-ai-pricing), Esri Business Analyst, SizeUp): priced and designed for analysts and institutions.
- **Detroit programs** ([Detroit Means Business](https://detroitmeansbusiness.org/), Motor City Match, TechTown, BUILD): capital, coaching and space. White Space Engine prepares founders to walk in with a tested idea.

## What it does
1. **One question: "What business do you want to build in Detroit?"** The city is a blue, underlined picker: Detroit by default, or any of the other 9 Build Day cities (Chicago, Atlanta, Miami, Durham, New York, Austin, Orange County, Seattle, San Francisco). Switching cities swaps the background map, the Mapbox search bounds, the official-rule domains Tavily searches, and the prompts ([`web/lib/cities.ts`](web/lib/cities.ts)). Type your idea, or say it with the mic button (the browser's built-in speech recognition). As you type, a checklist appears below for what a local check needs: where in Detroit (required), skills and background, what you enjoy, budget, hours a week, risk you can take, and area you know. Each item ticks off as you fill it in. You can also just describe yourself in the box, typed or spoken ("I'm a home baker with about two grand and 15 hours a week, near Mack and Alter"): a moment after you stop, Claude reads it with structured outputs ([`/api/details`](web/app/api/details/route.ts)) and fills the checklist, including searching the place you named on the map and switching cities if you name another one. Answers you type yourself are never overwritten, and answered items fold to one line so the open questions stand out. Claude turns your idea into a business category, a format and a 1–10 fit score ([`/api/idea`](web/app/api/idea/route.ts)); the server signs that structured idea.
2. **Where in Detroit (Mapbox).** Search any Detroit address, intersection or neighborhood. Mapbox geocoding is limited to the city, and reverse geocoding finds the searched neighborhood plus its nearest neighbors. Mapbox POI search also finds real nearby businesses in the idea's category. While the check runs, the map flies to your spot with a pulsing search radius, and a checklist of stages (searching the area, weighing the business potential, sizing up the competition, working out how to stand out) advances on the real streamed events.
3. **Best fit → live Detroit evidence (Tavily).** For those neighborhoods (by default Jefferson Chalmers, Morningside, East English Village, Osborn and Islandview), Tavily finds existing competitors, food-access and venue reporting, resident demand signals, reasons the gap exists, the official rules, and reviews and news on the closest competitors Mapbox found.
4. **Score every neighborhood (Claude).** Each part (gap, demand, fit, cost) is scored 1–10 with its reasoning and source URLs. **Match = 10 × ⁴√(gap × demand × fit × cost)**, out of 100. It's still the product, so one weak part sinks the match, but on a 0–100 scale.
5. **Why the gap exists, plus a cheap test.** Claude lists the causes, each with a source, and a format that works around them. Then, for the top neighborhood: steps tied to official sources (for example MDARD cottage food rules), a numeric go/no-go target, and a budget that fits.
6. **Your competitive edge (Claude).** From the real nearby competitors (Mapbox) and what reviews and news say about them (Tavily), Claude proposes 3 specific ways to beat them, each naming the competitor or gap it beats, with a source. In the Mack & Alter sample: preorders with porch pickup against the Kercheval storefront bakeries, Southern desserts in party sizes against a cupcake shop and a French bakery, and serving the Jefferson Chalmers blocks that the Grosse Pointe bakery cluster skips ([`samples/mack-and-alter-home-cook.json`](samples/mack-and-alter-home-cook.json)).
7. **Map.** A Mapbox map shows the scored neighborhoods with their match and every competitor as a pin.
8. **Download a founder report.** One click saves the result as Markdown: the strategic value, the ranking, why the gap exists, the cheap test, go/no-go, budget, and what to check before changing course. It is built from the result already on screen, with no extra API calls ([`web/lib/report.ts`](web/lib/report.ts)). Example from the real run: [`samples/east-side-home-cook.report.md`](samples/east-side-home-cook.report.md).
9. **Simple results, details on demand.** The form collapses to a one-line summary ("Edit the details") while the check runs. The score counts up, and the page shows only the four meters, the local competition, one line on why the gap exists and the go/no-go test. "How this was calculated" opens a side panel with the worked formula, each part's evidence and a list of ways to improve the score, built from this run's data. The neighborhood comparison, full test plan, evidence and sources open in the same panel. "See how to differentiate" opens a modal.
10. **1-page business plan (PDF).** A print-only layout built from the result: opportunity and score, founder, where to start, why the gap exists, competition and edge, test plan, budget and sources. Your browser's "Save as PDF" creates the file ([`web/app/OnePager.tsx`](web/app/OnePager.tsx)).

## Latest live run, driven end to end by Playwright (Dec 12 2026, 2:19 PM)
We drove the app with the Playwright browser automation: demo founder, location search for "Mack Ave & Alter Rd" (Mapbox), then the full Tavily + Claude analysis. It finished in about 40 seconds with **Jefferson Chalmers scoring 85/100**. Output: [`samples/east-side-home-cook-live-219pm.json`](samples/east-side-home-cook-live-219pm.json) · its founder report: [`…report.md`](samples/east-side-home-cook-live-219pm.report.md). Scores differ from the 1:53 run because the evidence is live and this run is anchored on a searched location.

| Start | Live progress | Results (full page) |
|---|---|---|
| ![Start screen](samples/screenshots/1-start.png) | ![Live progress](samples/screenshots/2-live-progress.png) | ![Results](samples/screenshots/3-results.png) |

### Earlier run with full breakdown (Dec 12 2026, 1:53 PM, before the Mapbox step)
> [`samples/mack-and-alter-home-cook.json`](samples/mack-and-alter-home-cook.json) (1:59 PM) shows the current flow: Mapbox neighborhoods and competitors around Mack & Alter, plus the competitive edge. [`samples/chicago-wicker-park-baker.json`](samples/chicago-wicker-park-baker.json) is the same flow in Chicago (live run, 1:36 PM CT): Mapbox found Wicker Park, Humboldt Park, West Town, River North and Lincoln Park plus 10 nearby bakeries, and Tavily extracted chicago.gov's cottage food registration page for the rules. The east-side run below was made before the Mapbox step was added, so it uses the 5 default east-side neighborhoods and has no map or competitor section.

Persona: an east-side home cook with $2,000, 15 hrs/week, who can't sign a lease. Claude's best-fit idea is **Weekend Cobbler & Pie Preorders** (fit 9/10). Tavily evidence then scored 5 neighborhoods:

| Neighborhood | Gap | Demand | Fit | Cost | **Match** |
|---|---|---|---|---|---|
| **Jefferson Chalmers** | 7 | 7 | 7 | 8 | **72** |
| Osborn | 7 | 5 | 6 | 8 | 64 |
| Islandview | 5 | 5 | 6 | 8 | 59 |
| Morningside | 4 | 6 | 6 | 8 | 58 |
| East English Village | 3 | 6 | 7 | 8 | 56 |

- **Why the gap exists (cited):** Sister Pie closed its Kercheval shop under financial strain ([Crain's](https://www.facebook.com/CrainsDetroit/posts/sister-pie-a-popular-detroit-bakery-is-closing-its-kercheval-avenue-shop-in-west/1782345777223994)). Mother Loaf closed after a lease dispute ([Free Press](https://www.freep.com/story/entertainment/dining/2025/12/16/bevs-bagels-expands-mother-loaf-bakery-closes-in-detroit/87743649007)). A new Jefferson Chalmers cafe needs a ~$150K build-out. → **Skip the storefront: sell preorders from home under Michigan's cottage food exemption.**
- **Cheap test in Jefferson Chalmers:** preorders by text or Facebook for two weekends, $540 budget (ingredients, tins and boxes, labels, filing, reserve), with steps tied to [MDARD cottage food rules](https://www.michigan.gov/mdard/food-dairy/cottage-food/getting-started-faq).
- **Go/no-go:** go if there are at least 20 paid preorders across two weekends, with at least 6 from repeat customers or referrals and a profit of at least $8 per item; otherwise rework or stop.

Scores are Claude's judgment from the cited evidence, not counts of businesses or residents. Full output with every source URL: [`samples/east-side-home-cook.json`](samples/east-side-home-cook.json).

## Challenge requirements
**By official judging criterion** (Local impact breaks ties):
| Criterion | Evidence | Where |
|---|---|---|
| **Local impact** | 5 real east-side neighborhoods; Detroit sources preferred (r/Detroit, BridgeDetroit, Outlier, Free Press…); rules from detroitmi.gov and michigan.gov; cited Detroit data in [Why this matters](#why-this-matters-in-detroit-tavily-research) | [`web/lib/engine.ts`](web/lib/engine.ts), [sample result](#latest-live-run-driven-end-to-end-by-playwright-dec-12-2026-219-pm) |
| **It works** | One command runs it; a real live run is saved, and the table above comes straight from it | [Run it](#run-it), [`samples/`](samples/) |
| **Real Claude + Tavily** | Up to 18 Tavily calls per analysis (search with domain preference, official-domain search, extract with query); Claude returns structured scores, a diagnosis and a plan; the total is computed in code | [`web/lib/engine.ts`](web/lib/engine.ts) `gatherEvidence`, `score` |
| **Originality** | Explains *why* the gap exists and picks a format that gets around it, instead of just saying a gap exists | [sample result](#latest-live-run-driven-end-to-end-by-playwright-dec-12-2026-219-pm) |
| **Usefulness** | A lease-free cheap test with official-rule steps, a budget and a numeric go/no-go target | sample `cheap_test` |

**By build requirement:**
| Requirement | How we meet it | Where |
|---|---|---|
| Claude API at runtime | Structures the founder's idea; reconciles Tavily evidence into four scored parts, a "why the gap exists" diagnosis and a cheap-test plan | [`web/lib/engine.ts`](web/lib/engine.ts) `structureIdea`, `score` |
| Tavily at runtime | Up to 18 calls per analysis, in parallel: per-neighborhood supply and local-context searches (5 each), demand and why-the-gap-exists searches preferring Detroit outlets, a search restricted to official domains, then **extract** of those official pages, plus review and news searches on up to 4 competitors that Mapbox found | [`web/lib/engine.ts`](web/lib/engine.ts) `gatherEvidence` |
| Detroit audience + Main Street problem | East-side would-be founders deciding what to start and where | this README, [`samples/`](samples/) |
| Cheap test before any storefront | Preorder/pop-up steps tied to official sources, a budget within the founder's means, a numeric go/no-go | [`web/lib/engine.ts`](web/lib/engine.ts) `score` |
| Four score parts visible | Four animated meters for the top neighborhood, plus a side panel comparing every neighborhood's four parts with evidence and sources, and a "How this was calculated" panel with the worked formula | [`web/app/page.tsx`](web/app/page.tsx) |
| Proof it ran | Real run through the API on the demo persona | [`samples/east-side-home-cook.json`](samples/east-side-home-cook.json) |

## How it works
```
browser ──POST /api/idea──▶ Claude (structures the founder's idea; HMAC-signed)
        ──POST /api/analyze (signed idea)──▶ Tavily ×(up to 18) in parallel ──▶ Claude (score, diagnose, plan)
        ◀── streamed NDJSON: live progress lines, then the result
                   ├ search  "<category> in <neighborhood>, Detroit" ×5         → supply gap
                   ├ search  food access / venues per neighborhood ×5           → gap + venues
                   ├ search  demand signals, prefer Detroit outlets + Reddit    → demand
                   ├ search  why businesses close / never open                  → why the gap exists
                   └ search  official domains only → extract with query         → rules for the cheap test
```
- **Next.js 16 app** in [`web/`](web/). The page ([`app/page.tsx`](web/app/page.tsx)) implements our results-screen design. The API routes ([`app/api/details`](web/app/api/details/route.ts), [`app/api/idea`](web/app/api/idea/route.ts), [`app/api/analyze`](web/app/api/analyze/route.ts)) run on the server only and stream progress lines (Tavily evidence gathering, then Claude scoring) while the analysis runs.
- **Tavily:** `searchDepth: "advanced"` with `includeDomains: [reddit.com, bridgedetroit.com, outliermedia.org, freep.com, crainsdetroit.com, planetdetroit.org, …]` and `includeDomainsMode: "prefer"`, so Detroit sources rank first without hiding others. Rules come from `includeDomains: [detroitmi.gov, michigan.gov, waynecounty.com]` only, then `extract(urls, { query, chunksPerSource: 3 })` pulls the relevant passages from those official pages.
- **Claude API (`claude-sonnet-5-5`):** told to use only the evidence and cite URLs from it, to separate *why* a gap exists from *whether* it exists, and to differentiate neighborhoods only where the evidence differs. The total is computed in code, not by the model.
- **Live first, cache as fallback:** every run is live. Each good run is saved server-side, and it is replayed only if a live call fails, with a visible warning in the header.
- **Claude Code:** scoped the team brief against the judging rubric, ran the Tavily market research, wrote the pipeline, API and UI, and debugged the live runs.

## Security
- **Accounts and saved runs (SQLite), off by default:** set `ACCOUNTS_UI=1` in `.env` to show the panel. Sign up / sign in, a profile listing each saved run's best neighborhood and score, and every analysis a signed-in user runs is saved and can be reopened later ([`lib/db.ts`](web/lib/db.ts), [`api/auth`](web/app/api/auth/route.ts), [`api/my-runs`](web/app/api/my-runs/route.ts)). Node's built-in `node:sqlite`, so there is no extra dependency. Passwords are salted scrypt hashes compared in constant time, with the same work done for unknown emails. Sessions are random 32-byte tokens stored only as SHA-256 hashes, in an `HttpOnly; SameSite=Strict` cookie that logout invalidates. Auth goes through the same origin check, rate limit and strict schema as the rest of the API, and a saved run can be read only by its owner. The DB file (`web/.data/`) is gitignored. Limit: it is a single file on one server, and the cookie has no `Secure` flag because the app is served over http on 127.0.0.1.
- **Keys never reach the browser.** `TAVILY_API_KEY` and `ANTHROPIC_API_KEY` are read only in `server-only` modules ([`lib/engine.ts`](web/lib/engine.ts)). The page talks only to its own API.
- **Strict input validation** ([`lib/security.ts`](web/lib/security.ts)): zod schemas reject unknown fields and bound every length and number. Bodies are capped at 16 KB and must be JSON.
- **No open proxy:** `/api/analyze` runs only ideas this server generated. Each idea is HMAC-SHA256-signed together with the profile it was made for, and checked with a timing-safe compare, so nobody can send arbitrary search terms or prompts. Tavily `extract` runs only on official-domain URLs that search returned, never on user-supplied URLs.
- **Same-origin only:** POSTs without a matching `Origin` header are rejected (403).
- **Rate limits** per IP: 10 idea requests and 4 analyses per minute. These are in-memory, so they're good for one instance, not a distributed setup.
- **Prompt-injection hardening:** user input and web evidence go to Claude inside `<profile>`/`<evidence>` tags, marked as data, never instructions. Model output is normalized to a bounded schema before it reaches the browser.
- **Output safety:** React escapes all text, links render only for `http(s)` URLs with `rel="noopener noreferrer"`, and nothing uses `dangerouslySetInnerHTML`.
- **Headers:** a CSP that allows this site's own origin only (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, a locked-down `Permissions-Policy`, and no `X-Powered-By` header.
- **Mapbox:** geocoding, reverse geocoding and POI search run server-side through [`/api/geocode`](web/app/api/geocode/route.ts) and [`lib/mapbox.ts`](web/lib/mapbox.ts), with the same origin check, a rate limit and a 120-character query cap. Results and locations outside Detroit's bounding box are refused, and neighborhoods and competitors are always derived on the server, never taken from the browser. Only a public `pk.` token is ever sent to the browser, for map tiles; restrict it to your URLs in the Mapbox dashboard. The CSP adds only Mapbox's tile and API hosts, plus `blob:` workers for the map. Map labels use `textContent` and popups use `setText`, never HTML.
- **Errors** shown to users are generic; details are logged on the server only. The server binds to 127.0.0.1 only.

## Run it
```bash
cp .env.example .env          # add TAVILY_API_KEY, ANTHROPIC_API_KEY, MAPBOX_TOKEN (pk.) (repo root; web/.env.local also works)
cd web && npm install
npm run build && npm start    # open http://localhost:3000 (click 'fill demo founder' for the demo persona)
```

## Limits & what's next
- **Supply gap is an evidence-based 1–10 score, not businesses per 1,000 residents.** Next: Detroit business-license counts and population by neighborhood from the Detroit Open Data Portal, compared against similar areas.
- **No spending-leakage data yet.** Demand comes from what residents write online, which skews toward people who post. The Detroit Food Policy Council's estimate of $500M a year in lost grocery spending (see the research) is the kind of figure to add next.
- Detroit is the deepest: hand-picked local outlets (BridgeDetroit, Outlier Media, r/Detroit…) and 5 east-side fallback neighborhoods. In the other 9 cities, Tavily finds local outlets with one search at runtime, and the neighborhoods come from Mapbox around the searched spot.
- Scores are Claude's judgment from cited web evidence: a starting point for a founder's own legwork, not a market study.
- `starter/` is the event's Python smoke test (Tavily search → Claude), kept as provided.
