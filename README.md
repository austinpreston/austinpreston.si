# austinpreston.si

Personal operating system and AI-native web presence for **Austin Preston**.

Built from a single data source (`_data/site.json`) to serve an editorial multi-page interface to human visitors alongside structured Markdown, JSON, discovery metadata, and an MCP endpoint for autonomous agents.

## Structure

```text
├── public/
│   ├── _data/
│   │   └── site.json          # Single source of truth (identity, builds, notes, now)
│   ├── .well-known/
│   │   └── agent.json         # Machine discovery & capability manifest
│   ├── assets/
│   │   ├── style.css          # Editorial visual styles & human/machine view toggle
│   │   └── app.js             # Page hydration & live view switcher
│   ├── index.html             # Overview, thesis, featured builds & recent notes
│   ├── builds.html            # Filterable builds, products & experiments
│   ├── notes.html             # Essays & field notes
│   ├── now.html               # Current focus, reading & availability
│   └── llms.txt               # Plain-text index for LLM crawlers & agents
└── functions/                 # Edge handlers / Worker logic
    ├── _middleware.js         # Content negotiation & ambient Link headers
    └── api/
        └── mcp.js             # JSON-RPC MCP server over HTTP
