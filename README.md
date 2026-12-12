# <Project name>

> One sentence: who it's for and what it does for them.

**Built at the Claude x Tavily Build Day, Detroit, Dec 12 2026.** Claude Code + Claude API + Tavily.

## The problem
<Specific user, specific job, why it's painful today.>

## What it does
<2–4 bullets. What goes in, what comes out.>

## Challenge requirements
| Requirement (from the challenge) | How we meet it | Where |
|---|---|---|
| R1 | | `file.py` |
| R2 | | |

## How it works
```
input → Tavily <endpoint(s)> → Claude <model> → output
```
- **Tavily:** which endpoints, which parameters, and why
- **Claude API:** what reasoning/structuring Claude does, and the output format
- **Claude Code:** how we used it to build

## Run it
```bash
cp .env.example .env   # add TAVILY_API_KEY and ANTHROPIC_API_KEY
pip install -r requirements.txt
python main.py "<example input>"
```
Sample output from a real run: [`samples/`](samples/)

## Limits & what's next
<Be honest: what's stubbed, what we'd build with another day.>
