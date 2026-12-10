(async function init() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const paras = (s) => s.split("\n\n").map((p) => `<p>${esc(p)}</p>`).join("");
  const $ = (id) => document.getElementById(id);

  let site;
  try {
    site = await (await fetch("/_data/site.json")).json();
  } catch (e) {
    site = null; // static fallback content stays in place
  }

  if (site) {
    const { identity, now, builds, notes } = site;
    const buildEntry = (b, full) => `
      <article class="entry">
        <h3><a href="${esc(full ? b.url : "/builds")}">${esc(b.title)}</a></h3>
        <div class="meta">${esc(b.category)}, ${esc(b.status)}, ${esc(b.year)}</div>
        <p>${esc(full ? b.summary : b.tagline)}</p>
        ${full ? `<div class="tags">${b.stack.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <p class="meta"><a href="${esc(b.repo)}" rel="me">Source on GitHub</a></p>` : ""}
      </article>`;

    if (path === "/") {
      $("thesis").textContent = identity.thesis;
      $("bio").textContent = identity.bio;
      $("availability").textContent = identity.availability.summary;
      $("interests").textContent = identity.interests.slice(0, -1).join(", ") + ", and " + identity.interests.at(-1);
      $("home-builds").innerHTML = builds.map((b) => buildEntry(b, false)).join("");
      $("home-notes").innerHTML = notes.slice(0, 2).map((n) => `
        <article class="entry">
          <h3><a href="/notes#${esc(n.slug)}">${esc(n.title)}</a></h3>
          <div class="meta">${esc(n.date)}</div>
          <p>${esc(n.summary)}</p>
        </article>`).join("");
    }

    if (path === "/builds") {
      const list = $("builds-list");
      const buttons = document.querySelectorAll(".filter-btn");
      const render = (f) => {
        list.innerHTML = builds.filter((b) => f === "all" || b.category === f).map((b) => buildEntry(b, true)).join("");
      };
      render("all");
      buttons.forEach((btn) => btn.addEventListener("click", () => {
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        render(btn.dataset.filter);
      }));
    }

    if (path === "/notes") {
      $("notes-list").innerHTML = notes.map((n) => `
        <article class="entry" id="${esc(n.slug)}">
          <h3>${esc(n.title)}</h3>
          <div class="meta">${esc(n.date)}</div>
          <p><strong>${esc(n.summary)}</strong></p>
          <div class="note-body">${paras(n.body)}</div>
        </article>`).join("");
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }

    if (path === "/now") {
      $("now-updated").textContent = `Updated ${now.updated}`;
      $("now-focus").innerHTML = now.focus.map((f) => `<li>${esc(f)}</li>`).join("");
      $("now-reading").innerHTML = now.reading.map((r) =>
        `<li><em>${esc(r.title)}</em>, ${esc(r.author)}. ${esc(r.why)}</li>`).join("");
      $("now-availability").textContent = identity.availability.summary;
    }
  }

  // Ask this site: retrieval + generation over site.json, served by /api/ask.
  const askForm = $("ask-form");
  if (askForm) {
    askForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = $("ask-input").value.trim();
      const out = $("ask-out");
      if (!q) return;
      out.textContent = "Thinking…";
      try {
        const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || res.status);
        out.innerHTML = (d.answer ? `<p>${esc(d.answer)}</p>` : "<p>Closest matches on this site:</p>") +
          `<p class="meta">Sources: ${d.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.title)}</a>`).join(", ")}</p>`;
      } catch (err) {
        out.textContent = "Ask is unavailable right now. The pages above have the same content.";
      }
    });
  }

  // Footer toggle: shows this page's Markdown, fetched on demand through content negotiation.
  const toggle = $("mode-toggle");
  const machine = $("machine-view");
  if (toggle && machine) {
    let loaded = false;
    toggle.addEventListener("click", async () => {
      const on = document.body.classList.toggle("machine-mode");
      toggle.setAttribute("aria-pressed", String(on));
      toggle.textContent = on ? "view: machine" : "view: human";
      if (on && !loaded) {
        machine.textContent = "Loading Markdown…";
        try {
          const res = await fetch(window.location.pathname, { headers: { Accept: "text/markdown" } });
          if (!res.ok) throw new Error(res.status);
          machine.textContent = await res.text();
          loaded = true;
        } catch (e) {
          machine.textContent = "Could not load the Markdown version. Try /?format=md directly.";
        }
      }
    });
  }
})();
