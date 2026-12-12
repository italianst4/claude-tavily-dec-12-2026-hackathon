# Tavily quick reference (check docs.tavily.com if anything errors)

Install: `pip install tavily-python anthropic python-dotenv` or `npm i @tavily/core @anthropic-ai/sdk`

```python
from tavily import TavilyClient
tv = TavilyClient(api_key=os.environ["TAVILY_API_KEY"])

tv.search(query, search_depth="basic"|"advanced", topic="general"|"news"|"finance",
          max_results=5, include_domains=[...], exclude_domains=[...],
          include_answer=False, include_raw_content=False, time_range="week")
tv.extract(urls=[...])            # clean page text, up to 20 URLs per call
tv.crawl(url, instructions="...") # walk a site, return page content
tv.map(url)                       # list a site's URLs (structure only)
# Research endpoint: deeper multi-step research. Check docs for the current SDK call.
```

Endpoints: Search, Extract, Crawl, Map, Research. Free tier: 1,000 credits/month;
basic search = 1 credit, advanced = 2.

## Claude Code MCP (for dev-time lookups, not a substitute for runtime use)
`claude mcp add --transport http --scope user tavily "https://mcp.tavily.com/mcp/?tavilyApiKey=$TAVILY_API_KEY"`

## Patterns that stand out
- Map/Crawl a specific authoritative site → Extract → Claude structures it into a checklist/table
- Search news with `time_range` → Claude diffs against a baseline → "what changed" alert
- Search with `include_domains` restricted to trusted sources → Claude cites each claim
