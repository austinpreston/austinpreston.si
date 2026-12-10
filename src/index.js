// Single Worker: content negotiation, MCP server, and ambient discovery headers.
// All content comes from public/_data/site.json.

const ROUTES = ["/", "/builds", "/notes", "/now"];
const VERSION = "3.0.0";
const TOOLS = ["get_profile", "search_builds", "read_notes", "get_now"];
const DISCOVERY = [
  '</llms.txt>; rel="llms-txt"',
  '</.well-known/agent.json>; rel="agent-card"',
  '</api/mcp>; rel="mcp-server"'
].join(", ");
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    if (path === "/api/mcp") return handleMcp(request, env, url);

    if (ROUTES.includes(path) && (request.method === "GET" || request.method === "HEAD")) {
      const format = negotiate(request, url);
      if (format) {
        const site = await getSite(env, url.origin);
        const slice = routeSlice(path, site);
        const body = format === "json" ? JSON.stringify(slice.json, null, 2) : slice.markdown;
        const type = format === "json" ? "application/json" : "text/markdown";
        return new Response(request.method === "HEAD" ? null : body, {
          headers: { "Content-Type": `${type}; charset=utf-8`, Link: DISCOVERY, Vary: "Accept", ...CORS }
        });
      }
    }

    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    if (ROUTES.includes(path)) {
      headers.set("Link", DISCOVERY);
      headers.set("Vary", "Accept");
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
};

function negotiate(request, url) {
  const param = (url.searchParams.get("format") || "").toLowerCase();
  if (param === "json") return "json";
  if (param === "md" || param === "markdown") return "markdown";
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  if (accept.includes("text/html")) return null;
  if (accept.includes("application/json")) return "json";
  if (accept.includes("text/markdown")) return "markdown";
  return null;
}

async function getSite(env, origin) {
  const res = await env.ASSETS.fetch(new URL("/_data/site.json", origin));
  return res.json();
}

const readingLine = (r) => `- *${r.title}*, ${r.author}. ${r.why}`;
const contact = (i) => [`- Email: ${i.email}`, `- GitHub: ${i.links.github}`, `- LinkedIn: ${i.links.linkedin}`];

function routeSlice(path, site) {
  const { identity: i, now, builds, notes } = site;

  if (path === "/builds") {
    return {
      json: { owner: i.name, builds },
      markdown: [
        `# Selected Work: ${i.name}`, ``,
        ...builds.flatMap((b) => [
          `## ${b.title} (${b.category}, ${b.status}, ${b.year})`, b.summary,
          `- Stack: ${b.stack.join(", ")}`, `- URL: ${b.url}`, `- Source: ${b.repo}`, ``
        ])
      ].join("\n")
    };
  }

  if (path === "/notes") {
    return {
      json: { author: i.name, notes },
      markdown: [
        `# Field Notes: ${i.name}`, ``,
        ...notes.flatMap((n) => [`## ${n.title} (${n.date})`, `*${n.summary}*`, ``, n.body, ``])
      ].join("\n")
    };
  }

  if (path === "/now") {
    return {
      json: { name: i.name, availability: i.availability, now },
      markdown: [
        `# Now: ${i.name}`, `Updated ${now.updated}`, ``,
        `## Current focus`, ...now.focus.map((f) => `- ${f}`), ``,
        `## Reading`, ...now.reading.map(readingLine), ``,
        `## Availability`, i.availability.summary
      ].join("\n")
    };
  }

  return {
    json: { identity: i, now, selected_work: builds, field_notes: notes.slice(0, 2) },
    markdown: [
      `# ${i.name}`, `> ${i.thesis}`, ``, i.bio, ``,
      `## Availability`, i.availability.summary, ``,
      `## Selected work`, ...builds.map((b) => `- **${b.title}** (${b.category}, ${b.status}): ${b.tagline} ${b.url}`), ``,
      `## Field notes`, ...notes.slice(0, 2).map((n) => `- **${n.title}** (${n.date}): ${n.summary}`), ``,
      `## Connect`, ...contact(i)
    ].join("\n")
  };
}

// ---- MCP (JSON-RPC 2.0 over HTTP) ----

const TOOL_DEFS = [
  { name: "get_profile", description: "Austin Preston's thesis, bio, availability, focus areas, and verified links.", inputSchema: { type: "object", properties: {} } },
  { name: "search_builds", description: "List or filter systems, models, and experiments.", inputSchema: { type: "object", properties: {
      category: { type: "string", description: "Optional: system or experiment" },
      query: { type: "string", description: "Optional text to match in title, summary, or stack" } } } },
  { name: "read_notes", description: "Read field notes on physical intelligence, cognitive science, and ecological interfaces.", inputSchema: { type: "object", properties: {
      slug: { type: "string", description: "Optional note slug for a single note" } } } },
  { name: "get_now", description: "Current focus, reading, and availability.", inputSchema: { type: "object", properties: {} } }
];

const rpc = (id, body, status = 200) => Response.json({ jsonrpc: "2.0", id: id ?? null, ...body }, { status, headers: CORS });

async function handleMcp(request, env, url) {
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (request.method === "GET") {
    return Response.json({
      name: "austinpreston-os", version: VERSION, protocol: "MCP (JSON-RPC 2.0 over HTTP)",
      endpoint: `${url.origin}/api/mcp`, tools: TOOLS
    }, { headers: CORS });
  }
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: CORS });

  let msg;
  try { msg = await request.json(); } catch { return rpc(null, { error: { code: -32700, message: "Parse error" } }, 400); }
  const { id, method, params } = msg || {};

  if (id === undefined && typeof method === "string" && method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: CORS });
  }
  if (method === "initialize") {
    return rpc(id, { result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "austinpreston.si", version: VERSION } } });
  }
  if (method === "ping") return rpc(id, { result: {} });
  if (method === "tools/list") return rpc(id, { result: { tools: TOOL_DEFS } });

  if (method === "tools/call") {
    const site = await getSite(env, url.origin);
    const args = params?.arguments || {};
    let data;
    switch (params?.name) {
      case "get_profile": data = site.identity; break;
      case "search_builds": {
        const cat = (args.category || "").toLowerCase();
        const q = (args.query || "").toLowerCase();
        data = site.builds.filter((b) =>
          (!cat || b.category.toLowerCase() === cat) &&
          (!q || [b.title, b.summary, b.tagline, ...b.stack].join(" ").toLowerCase().includes(q)));
        break;
      }
      case "read_notes":
        data = args.slug ? site.notes.find((n) => n.slug === args.slug) || { error: "Note not found" } : site.notes;
        break;
      case "get_now": data = { availability: site.identity.availability, ...site.now }; break;
      default: return rpc(id, { error: { code: -32602, message: `Unknown tool: ${params?.name}` } });
    }
    return rpc(id, { result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] } });
  }

  return rpc(id, { error: { code: -32601, message: "Method not found" } });
}
