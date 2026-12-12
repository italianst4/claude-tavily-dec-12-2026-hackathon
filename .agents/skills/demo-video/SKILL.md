---
name: demo-video
description: Build or refresh a narrated White Space Engine website demo MP4 for the Detroit hackathon with captions, saved-run browser footage and judging evidence.
---

Work from the repository root. Read .agents/skills/demo-script/SKILL.md and follow its rubric and evidence workflow. Use samples/east-side-home-cook.json unless the user requests another run. This is a labeled replay in the real UI. Do not claim fresh API execution.

1. Inspect tools/demo-video/record.mjs against the current site. Refresh PREVIEW-SCRIPT.md unless asked to preserve it. Use exactly seven single-line spoken Markdown blockquotes, one each for profile, Claude's idea, Tavily research, ranking and demand, lease risk, test budget and targets, and report. Match screen directions to the recording, including Sources instead of simulated live progress. Keep evidence tables outside the blockquotes.
2. Adapt selectors, replay data, timings and labels in the recorder if the UI, example or story changed. Keep the saved-run disclosure visible. Avoid changing application code. The default is about 90 seconds. If the user sets a strict maximum, check actual duration and shorten narration as needed.
3. Run bash tools/demo-video/build.sh. It bootstraps missing dependencies, launches Chromium, downloads the report from the UI and encodes demo/final-demo.mp4. Fix any failing cue and retry.
4. Inspect frames across all seven scenes. Check captions, framing, timing, sample claims and the exported report. Compare with the official rubric, append specific limitations and recommended improvements to demo/judging-report.md. Address correctable problems and re-render. Link the MP4, script, subtitles and report. Disclose synthetic speech and saved evidence. Do not commit or publish.
