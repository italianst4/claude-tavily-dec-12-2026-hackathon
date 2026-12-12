"""Smoke test: Tavily search -> Claude summary. Copy/rename once the challenge is known."""
import os, sys, json
from dotenv import load_dotenv
from tavily import TavilyClient
from anthropic import Anthropic

load_dotenv()
tv = TavilyClient(api_key=os.environ["TAVILY_API_KEY"])
claude = Anthropic()  # reads ANTHROPIC_API_KEY

query = " ".join(sys.argv[1:]) or "latest OSHA construction rule changes"
results = tv.search(query, search_depth="advanced", max_results=5)
sources = [{"title": r["title"], "url": r["url"], "content": r["content"]} for r in results["results"]]

msg = claude.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1500,
    messages=[{"role": "user", "content":
        f"Question: {query}\n\nSources (JSON):\n{json.dumps(sources)}\n\n"
        "Answer in 5 bullets. Cite the source URL after each bullet. Say what's uncertain."}],
)
print(msg.content[0].text)
