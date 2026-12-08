export async function onRequest(context) {
  const { request } = context;

  // Handle CORS preflight for browser-based AI agents
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  // Friendly GET status check for humans or health crawlers
  if (request.method === "GET") {
    return Response.json({
      name: "austinpreston-mcp",
      version: "1.0.0",
      protocol: "MCP (JSON-RPC 2.0 over HTTP)",
      endpoint: "https://austinpreston.si/api/mcp",
      tools: ["get_profile", "get_projects"]
    });
  }

  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const body = await request.json();
  const { id, method, params } = body;
  const origin = new URL(request.url).origin;

  // 1. MCP Handshake
  if (method === "initialize") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "austinpreston.si", version: "1.0.0" }
      }
    });
  }

  // 2. Expose available tools to the agent
  if (method === "tools/list") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "get_profile",
            description: "Fetch Austin Preston's verified bio, tech stack, availability, and contact links.",
            inputSchema: { type: "object", properties: {} }
          },
          {
            name: "get_projects",
            description: "Fetch Austin Preston's software projects, repositories, and architecture tags.",
            inputSchema: { type: "object", properties: {} }
          }
        ]
      }
    });
  }

  // 3. Execute requested tool by reading your live static JSON endpoints
  if (method === "tools/call") {
    const toolName = params?.name;
    const targetPath =
      toolName === "get_profile" ? "/api/profile.json" :
      toolName === "get_projects" ? "/api/projects.json" : null;

    if (!targetPath) {
      return Response.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      });
    }

    const res = await fetch(`${origin}${targetPath}`);
    const data = await res.text();

    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: data }]
      }
    });
  }

  return Response.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: "Method not supported" }
  });
}
