from pathlib import Path
import json, re

out = Path('../../demo')
timeline = json.loads((out/'timeline.json').read_text())
blocks = re.findall(r'^> (.+)$', Path('../../PREVIEW-SCRIPT.md').read_text(), re.M)
shots = [
    "Show the Detroit profile and highlight the budget.",
    "Submit the form and highlight Claude’s weekend preorder idea.",
    "Show Tavily sources, then highlight the official guidance in the test.",
    "Compare rankings and expand the Jefferson Chalmers demand explanation.",
    "Highlight the Mother Loaf finding and the proposed alternative to a lease.",
    "Highlight the eligibility check, test budget and decision rule.",
    "Return to the ranking and download the report.",
]
lines = ['# White Space Engine | Recorded narration', '',
         'Saved [Detroit run](../samples/east-side-home-cook.json) replayed in Chromium with local Piper narration.', '']
for i, (shot, block) in enumerate(zip(shots, blocks, strict=True)):
    t = 0 if i == 0 else round(next(c['start'] for c in timeline['cues'] if c['scene'] == i))
    lines.extend([f'## {t//60}:{t%60:02d} · {shot}', '', '> '+block, ''])
(out/'script.md').write_text('\n'.join(lines))
