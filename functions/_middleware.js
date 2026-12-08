export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";

  // Do not intercept static assets or dedicated API/well-known files
  if (
    path.startsWith("/assets/") ||
    path.startsWith("/api/") ||
    path.startsWith("/.well-known/") ||
    path === "/llms.txt" ||
    path.startsWith("/_data/")
  ) {
    return next();
  }

  const accept = (request.headers.get("Accept") || "").toLowerCase();
  const formatParam = (url.searchParams.get("format") || "").toLowerCase();

  const wantsJson =
    formatParam === "json" ||
    (accept.includes("application/json") && !accept.includes("text/html"));
  const wantsMarkdown =
    formatParam === "md" ||
    formatParam === "markdown" ||
    (accept.includes("text/markdown") && !accept.includes("text/html"));

  const discoveryLinks = [
    '</llms.txt>; rel="llms-txt"',
    '</.well-known/agent.json>; rel="agent-card"',
    '</api/mcp>; rel="mcp-server"'
  ].join(", ");

  // Handle Machine Requests (JSON or Markdown) directly at any route
  if (wantsJson || wantsMarkdown) {
    const dataRes = await context.env.ASSETS.fetch(new URL("/_data/site.json", url.origin));
    const site = await dataRes.json();
    const slice = resolveRouteSlice(path, site);

    if (!slice) {
      return new Response("Not Found", { status: 404 });
    }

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

  // Handle Human Browser Requests: pass through to HTML and attach ambient Link headers
  const response = await next();
  const headers = new Headers(response.headers);
  headers.set("Link", discoveryLinks);
  headers.set("Vary", "Accept");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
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

  if (path === "/now") {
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

  return null;
}
