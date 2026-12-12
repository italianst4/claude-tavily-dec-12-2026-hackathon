# Challenge

**Event:** Claude Community × Tavily Build Day, Detroit, Dec 12 2026. Build with Claude Code, the Claude API and Tavily.
**Track:** Main Street (problem areas: opening a business · knowing the local market · finding customers · staying compliant).

## Judging criteria announced at kickoff
Five criteria, 1–5 each, total out of 25. **Local impact breaks ties.**
- Local impact
- It works
- Real Claude + Tavily
- Originality
- Usefulness

## What the judge receives
Claude reads the repo and watches and listens to the demo video.

## Requirements (checkable)
- [x] R1: Uses the Claude API at runtime (idea generation + neighborhood scoring): `web/lib/engine.ts`
- [x] R2: Uses Tavily at runtime (search with local-domain preference, official-domain search, extract): `web/lib/engine.ts`
- [x] R3: Clear Detroit audience and problem in the Main Street track: a would-be east-side founder choosing what to start and where
- [x] R4: Score shown as four separate parts (gap × demand × fit × cost): `web/app/page.tsx`
- [x] R5: Cheap test (pop-up / preorder / market) recommended before any storefront: `web/lib/engine.ts` `score()`
- [x] R6: Real run saved for the judge: `samples/`

## Team brief (word for word, as written at kickoff)

```
Context: I'm on a hackathon team in Detroit. We have about 75 minutes to build a working demo. Help me scope and build it.

THE PRODUCT: "White Space Engine"
Helps a would-be Detroit entrepreneur figure out which business to start and where to start it, by matching their skills to neighborhood needs that aren't being met.

One-line pitch: "Tell us what you're good at, and we'll show you which business Detroit is missing and where to start it."

Problem framing (keep it to ONE story, not two):
- Detroit has real access gaps, e.g. grocery/food deserts. These gaps ARE the white space.
- Over 50% of Detroiters are entrepreneurs or want to be (from our Pop-Up Pulse study; we need to be able to cite the method). Their question is: "What business should I start that fits me and would actually work?"
- Food access is our showcase example, not a separate pitch.

What makes us different: "suggest a business from my skills" is something any chatbot already does. The local Detroit data, plus explaining WHY a gap exists, is the real value. Keep skills matching thin and spend the effort on the local data.

HOW WE IDENTIFY WHITE SPACE (the scoring model):
1. Supply gap: businesses in a category per 1,000 residents, by neighborhood, compared against similar areas.
2. Demand signal: spending leakage if available; otherwise "I wish there was…" signals from Reddit, local news and reviews (via Tavily).
3. Why the gap exists: failed businesses, zoning, rent, insurance/crime, access to capital. If the cause is structural, suggest a format that works around it (pop-up, delivery, etc.).
4. Founder fit: skills, capital, hours per week, how much risk they can take.
5. Cheap test: recommend a pop-up, preorder list or single market weekend before a storefront.
Score = gap × demand × fit × startup cost. Show the four parts separately in the UI so judges can see why an idea won.

MVP SCOPE (75 min):
- Input form: skills/background, interests, budget, hours per week.
- LLM returns 3 business ideas, each with a format (pop-up / consulting / storefront / content) and why it fits.
- Pick one → Tavily pulls Detroit context (competitors, demand signals, news).
- Suggest 3–5 neighborhoods from a SMALL pre-pulled dataset (income, vacancy, food access). Label it as sample data if it isn't real yet.
- CACHE the Tavily results for the demo persona. No live search during the demo.

CUT: accounts, LLC filing flow, a full map, live parcel/open-data integration.

Demo persona: a home cook on Detroit's east side with about $2K to start.

Rough timeline: 0–10 lock the persona and stack | 10–25 split work: form+prompt / data snapshot / Tavily queries | 25–55 connect the flow end to end | 55–65 caching | 65–75 demo script.

Still unknown: team size, tech stack, judging criteria, and whether we already have a Tavily key and an LLM API key.

Push back on anything that won't fit in 75 minutes. Ask more questions to make sure we're on the same page before writing code.
```

## Decisions made against the brief (and why)
- **Live by default, cache only as a fallback** (brief said cache-only): the judge scores "It works" on live runs and treats cached data on the main path as a faking sign.
- **No pre-pulled numeric dataset:** real neighborhood names only; supply and demand come from live Tavily results with cited sources, so no unsourced numbers.
- **Supply gap is an evidence-based 1–10 score, not businesses per 1,000 residents:** there was no time to integrate business-license counts. Spending leakage is cut for the same reason.
