export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    const discoveryLinks = [
      '</llms.txt>; rel="llms-txt"',
      '</.well-known/agent.json>; rel="agent-card"',
      '</api/mcp>; rel="mcp-server"'
    ].join(", ");

    // 1. Remote MCP Server (/api/mcp)
    if (path === "/api/mcp") {
      return handleMcp(request, env, url);
    }

    // 2. Content negotiation on main pages
    const accept = (request.headers.get("Accept") || "").toLowerCase();
    const formatParam = (url.searchParams.get("format") || "").toLowerCase();
    const wantsJson =
      formatParam === "json" ||
      (accept.includes("application/json") && !accept.includes("text/html"));
    const wantsMarkdown =
      formatParam === "md" ||
      formatParam === "markdown" ||
      (accept.includes("text/markdown") && !accept.includes("text/html"));

    if ((wantsJson || wantsMarkdown) && ["/", "/builds", "/notes", "/now"].includes(path)) {
      const site = await getSiteData(env, url.origin);
      const slice = resolveRouteSlice(path, site);

      if (wantsJson) {
        return new Response(JSON.stringify(slice.json, null, 2), {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Link": discoveryLinks,
            "Vary": "Accept",
            "Access-Control-Allow-Origin": "*"
          }
        });
      }

      return new Response(slice.markdown, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Link": discoveryLinks,
          "Vary": "Accept",
          "Access-Control-Allow-Origin": "*"
        }
      });
    }

    // 3. Static asset / HTML response with ambient Link discovery headers
    const assetRes = await env.ASSETS.fetch(request);
    const headers = new Headers(assetRes.headers);
    headers.set("Link", discoveryLinks);
    headers.set("Vary", "Accept");

    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers
    });
  }
};

async function getSiteData(env, origin) {
  const res = await env.ASSETS.fetch(new URL("/_data/site.json", origin));
  return res.json();
}

function resolveRouteSlice(path, site) {
  const { identity, now, builds, notes } = site;

  if (path === "/") {
    return {
      json: { identity, now, featured_builds: builds, recent_notes: notes.slice(0, 2) },
      markdown: [
        `# ${identity.name}`,
        `> ${identity.thesis}`,
        ``,
        `${identity.bio}`,
        ``,
        `## Availability`,
        `${identity.availability.summary}`,
        ``,
        `## Current Focus (${now.updated})`,
        ...now.focus.map((item) => `- ${item}`),
        ``,
        `## Selected Builds`,
        ...builds.map((b) => `- **${b.title}** (${b.status}): ${b.tagline} — ${b.url}`),
        ``,
        `## Connect`,
        `- Email: ${identity.email}`,
        `- GitHub: ${identity.links.github}`,
        `- LinkedIn: ${identity.links.linkedin}`
      ].join("\n")
    };
  }

  if (path === "/builds") {
    return {
      json: { owner: identity.name, builds },
      markdown: [
        `# Builds — ${identity.name}`,
        ``,
        ...builds.flatMap((b) => [
          `## ${b.title} [${b.category} · ${b.status}]`,
          `${b.summary}`,
          `- Stack: ${b.stack.join(", ")}`,
          `- URL: ${b.url}`,
          ``
        ])
      ].join("\n")
    };
  }

  if (path === "/notes") {
    return {
      json: { author: identity.name, notes },
      markdown: [
        `# Notes — ${identity.name}`,
        ``,
        ...notes.flatMap((n) => [
          `## ${n.title} (${n.date})`,
          `*${n.summary}*`,
          ``,
          `${n.body}`,
          ``
        ])
      ].join("\n")
    };
  }

  return {
    json: { name: identity.name, availability: identity.availability, now },
    markdown: [
      `# Now — ${identity.name}`,
      `Last updated: ${now.updated}`,
      ``,
      `## Focus`,
      ...now.focus.map((f) => `- ${f}`),
      ``,
      `## Reading`,
      ...now.reading.map((r) => `- ${r}`),
      ``,
      `## Availability`,
      `${identity.availability.summary}`
    ].join("\n")
  };
}

async function handleMcp(request, env, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  if (request.method === "GET") {
    return Response.json({
      name: "austinpreston-os",
      version: "2.0.0",
      protocol: "MCP (JSON-RPC 2.0 over HTTP)",
      endpoint: "https://austinpreston.si/api/mcp",
      tools: ["get_profile", "search_builds", "read_notes", "get_now"]
    });
  }

  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const { id, method, params } = await request.json();

  if (method === "initialize") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "austinpreston.si", version: "2.0.0" }
      }
    });
  }

  if (method === "tools/list") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "get_profile",
            description: "Get Austin Preston's thesis, bio, availability, and verified links.",
            inputSchema: { type: "object", properties: {} }
          },
          {
            name: "search_builds",
            description: "List or filter Austin Preston's products, systems, and experiments.",
            inputSchema: {
              type: "object",
              properties: {
                category: { type: "string", description: "Optional filter: product, system, or experiment" }
              }
            }
          },
          {
            name: "read_notes",
            description: "Read Austin Preston's essays and technical field notes.",
            inputSchema: {
              type: "object",
              properties: {
                slug: { type: "string", description: "Optional note slug to fetch full text" }
              }
            }
          },
          {
            name: "get_now",
            description: "Check what Austin Preston is currently building, reading, and open to.",
            inputSchema: { type: "object", properties: {} }
          }
        ]
      }
    });
  }

  if (method === "tools/call") {
    const site = await getSiteData(env, url.origin);
    const toolName = params?.name;
    const args = params?.arguments || {};
    let payload;

    if (toolName === "get_profile") {
      payload = site.identity;
    } else if (toolName === "search_builds") {
      payload = args.category
        ? site.builds.filter((b) => b.category.toLowerCase() === args.category.toLowerCase())
        : site.builds;
    } else if (toolName === "read_notes") {
      payload = args.slug
        ? site.notes.find((n) => n.slug === args.slug) || { error: "Note not found" }
        : site.notes;
    } else if (toolName === "get_now") {
      payload = { availability: site.identity.availability, ...site.now };
    } else {
      return Response.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      });
    }

    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }]
      }
    });
  }

  return Response.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: "Method not supported" }
  });
}
