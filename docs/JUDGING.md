# How Claude will likely judge (working assumptions, confirm at kickoff)

A model judge can only credit what it can see. Optimize for legibility and evidence.

## Rubric used by `/judge` (adjust to the official criteria once announced)
| # | Criterion | Weight | What earns full marks |
|---|---|---|---|
| 1 | Challenge fit | 30 | Every requirement in CHALLENGE.md is met, with evidence pointed to in the README |
| 2 | Meaningful Tavily use | 20 | Tavily is essential to the product; uses the right endpoints (search/extract/crawl/map/research) with deliberate parameters |
| 3 | Meaningful Claude API use | 15 | Claude does real reasoning/structuring at runtime (not just paraphrasing search results); sensible prompts, structured output |
| 4 | It actually works | 15 | One command runs it; a real sample output in `samples/` matches what the README claims |
| 5 | Usefulness & specificity | 10 | A named user with a concrete job; the output is something they'd act on |
| 6 | Clarity of submission | 10 | README is skimmable: problem, user, how it works, how to run, requirement checklist, limits |

## Penalties
- README claims something the code doesn't do (model judges catch this)
- Secrets committed, or a missing `.env.example`
- No sample output / can't tell if it ever ran
- Generic "AI researches X and writes a report" with no specific user
