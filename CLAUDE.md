# Claude x Tavily Build Day — Detroit, Sat Dec 12 2026

You (Claude Code) are helping Anthony build a hackathon entry under a hard time limit.
Read this whole file before doing anything.

## Hard facts
- Build window: **12:50 PM – 2:30 PM ET (100 min)**. Submissions due **2:30 PM sharp**.
- Required tools: **Claude Code, the Claude API, and Tavily**. The shipped app must call
  BOTH the Claude API and Tavily at runtime. Code written by Claude Code alone doesn't count as "using Claude".
- Judging is done **by Claude** (2:30–4:00 PM), then a city winner is named.
  Assume the judge reads the repo: README, code, sample output. See `docs/JUDGING.md`.
- The challenge text lives in `CHALLENGE.md`. **If it is still a placeholder, stop and ask
  Anthony to paste it before writing any code.**

## How to work
- Before building, ask 2–3 sharp clarifying questions if the challenge is ambiguous, then move.
  Do NOT run a long planning phase. There's no time for it.
- Build the smallest end-to-end pipeline first: input → Tavily → Claude → structured output.
  Get one real run working before adding anything.
- No auth, no database, no deploy, no polished UI unless the challenge demands it.
  CLI or a single-page local app is fine.
- Prefer Tavily endpoints beyond plain search (extract / crawl / map / research) when they
  fit the problem. Most teams will only do "search + summarize". See `docs/TAVILY.md`.
- Keep secrets in `.env` (never commit). `.env.example` lists the keys.
- Save one real run's output to `samples/` so the judge can verify without running anything.
- Keep `README.md` current as you go. It's the pitch the judge reads.

## Time checkpoints (remind Anthony if we're behind)
- 1:05 Idea + target user locked, README problem statement written
- 2:00 Core pipeline works end to end
- 2:15 **Feature freeze.** Save sample output, run `/judge`
- 2:30 README final, pushed, submitted

## Commands
- `/judge`: run the mock-judge skill against the current repo (`.claude/skills/judge`)
