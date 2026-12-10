# austinpreston.si

Personal site of **Austin Preston**: impact driven by curiosity, building the future through technology. Studying computer science after cognitive science; interests include physical AI, embodied intelligence, and world models.

One data file (`public/_data/site.json`) drives everything: editorial HTML for people, plus Markdown, JSON, `llms.txt`, an agent card, and an MCP server for agents, all from the same URLs.

- Site: https://austinpreston.si
- GitHub: https://github.com/austinpreston
- LinkedIn: https://www.linkedin.com/in/austintpreston
- Email: contact@austinpreston.si

## Structure

```text
├── wrangler.jsonc             # Worker + static assets (run_worker_first: true)
├── src/index.js               # Content negotiation, MCP server, Link headers
└── public/
    ├── _data/site.json        # Single source of truth
    ├── .well-known/agent.json # Agent capability manifest
    ├── assets/{style.css,app.js}
    ├── index.html             # Thesis, bio, availability, Selected Work, Field Notes
    ├── builds.html            # /builds  Selected Work
    ├── notes.html             # /notes   Field Notes
    ├── now.html               # /now     Focus, reading, availability
    └── llms.txt               # Plain-text index for LLM crawlers
```

## Reading the same page three ways

| Want | Ask with |
| --- | --- |
| HTML | a browser |
| Markdown | `Accept: text/markdown` or `?format=md` |
| JSON | `Accept: application/json` or `?format=json` |

The footer's `view: human` toggle fetches the page's Markdown on demand.

## MCP

`POST /api/mcp` (JSON-RPC 2.0): `get_profile`, `search_builds`, `read_notes`, `get_now`, `ask`.

## Ask

`POST /api/ask` with `{"question": "..."}` embeds `site.json` with Workers AI (`bge-base-en-v1.5`), retrieves the closest passages, and answers from them with sources. It needs the `AI` binding in `wrangler.jsonc` and falls back to retrieval-only if the chat model is unavailable. Consider a Cloudflare rate-limiting rule on `/api/ask`.

## Editing

Change `site.json` and the Markdown, JSON, and MCP outputs and hydrated pages update together. Keep the static copy in the HTML files, `llms.txt`, and `agent.json` in step by hand.

## Deploy

```sh
npx wrangler deploy
```
