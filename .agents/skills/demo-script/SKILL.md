---
name: demo-script
description: Regenerate or audit the White Space Engine hackathon video narration and screen cues against current Detroit app behavior, Claude and Tavily evidence, and judging criteria. Use for demo script refreshes after website changes.
---

Work from the repository root. Default to a 90-second first-person founder walkthrough. Honor requested duration, audience, run, and tone. For an audit only, report findings without editing.

## Resolve the rubric on every run

Read CHALLENGE.md, docs/JUDGING.md, the rubric instructions in .claude/skills/judge/SKILL.md and any current JUDGE.md. Official event criteria supersede working assumptions. If unchanged, cover local impact (tie-breaker), it works, real Claude + Tavily, originality and usefulness. Follow any newer official weights or duration limits. Never promise a score.

## Rebuild the story from evidence

- Inspect the working tree including uncommitted changes. Read the current UI, route handlers, runtime engine and report generator under web/. Follow imports if files moved. Compare with PREVIEW-SCRIPT.md for stale claims and useful human edits. Treat README and previous narration as leads.
- Prefer the user's recording or run. Otherwise choose one complete, compatible result in samples/ that best demonstrates local impact. Keep its profile, location mode, rankings, citations, caveats, budget and decision thresholds together. Recompute totals. Never mix runs. If incompatible, use clearly marked recording placeholders for unknown facts and flag the missing evidence.
- Verify button labels, ordering and conditional features against the app or source. Distinguish observed behavior from code inspection. Never describe a saved run as live. Avoid triggering paid API calls solely for script writing.
- Trace one specific local finding through the actual runtime path. Identify what Claude proposes, what Tavily Search targets, what Extract retrieves if used, what Claude infers and what code calculates. Name each service aloud at its contribution. Show a progress line, citation or result that supports it. Identify an uncertainty that changes the founder's decision. Never imply search proves demand.
- Select the strongest visible proof per criterion. Favor one Detroit founder, a neighborhood comparison, a barrier and a measurable next step. Include new features when they strengthen that story. Drop stale shots and generic feature lists.

## Deliver and check

Update PREVIEW-SCRIPT.md with continuous timestamps, exact screen actions and spoken lines in Markdown blockquotes. Include a short recording note linking the chosen evidence and disclosing cuts or saved results. Aim for 130–145 spoken words per minute, allowing time for clicks and reading. Count only spoken words, check each segment and the final duration, then tighten crowded beats.

Append a compact non-spoken table mapping each current criterion to a timestamp, visible proof and repo source. Check every number, API claim and cue against the selected evidence. Revise weak beats before handing off. Report key changes, remaining recording checks and whether existing narration or captions need refreshing. Leave audio and captions untouched unless requested.
