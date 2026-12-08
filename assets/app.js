(async function init() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const res = await fetch("/_data/site.json");
  const site = await res.json();

  // Populate shared footer links
  const footerLinks = document.getElementById("footer-links");
  if (footerLinks) {
    footerLinks.innerHTML = `
      <a href="mailto:${site.identity.email}">${site.identity.email}</a>
      <a href="${site.identity.links.github}" rel="me">GitHub</a>
      <a href="${site.identity.links.linkedin}" rel="me">LinkedIn</a>
    `;
  }

  // Hydrate route-specific human view
  if (path === "/") {
    document.getElementById("thesis").textContent = site.identity.thesis;
    document.getElementById("bio").textContent = site.identity.bio;
    document.getElementById("availability").textContent = site.identity.availability.summary;
    document.getElementById("home-builds").innerHTML = site.builds
      .map(
        (b) => `
        <article class="card">
          <div class="card-header">
            <a class="card-title" href="/builds">${b.title}</a>
            <span class="meta">${b.category} · ${b.status}</span>
          </div>
          <p style="margin:0;color:var(--muted)">${b.tagline}</p>
        </article>`
      )
      .join("");
    document.getElementById("home-notes").innerHTML = site.notes
      .slice(0, 2)
      .map(
        (n) => `
        <article class="card">
          <div class="card-header">
            <a class="card-title" href="/notes">${n.title}</a>
            <span class="meta">${n.date}</span>
          </div>
          <p style="margin:0;color:var(--muted)">${n.summary}</p>
        </article>`
      )
      .join("");
  }

  if (path === "/builds") {
    const list = document.getElementById("builds-list");
    const renderBuilds = (filter) => {
      const items =
        filter === "all"
          ? site.builds
          : site.builds.filter((b) => b.category === filter);
      list.innerHTML = items
        .map(
          (b) => `
          <article class="card">
            <div class="card-header">
              <a class="card-title" href="${b.url}">${b.title}</a>
              <span class="meta">${b.category} · ${b.status} · ${b.year}</span>
            </div>
            <p style="margin:0.4rem 0 0;color:var(--muted)">${b.summary}</p>
            <div class="tags">
              ${b.stack.map((t) => `<span class="tag">${t}</span>`).join("")}
            </div>
          </article>`
        )
        .join("");
    };
    renderBuilds("all");
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderBuilds(btn.dataset.filter);
      });
    });
  }

  if (path === "/notes") {
    document.getElementById("notes-list").innerHTML = site.notes
      .map(
        (n) => `
        <article class="card">
          <div class="card-header">
            <span class="card-title">${n.title}</span>
            <span class="meta">${n.date}</span>
          </div>
          <p style="margin:0.5rem 0;font-weight:500">${n.summary}</p>
          <p style="margin:0;color:var(--muted)">${n.body}</p>
        </article>`
      )
      .join("");
  }

  if (path === "/now") {
    document.getElementById("now-updated").textContent = `Updated ${site.now.updated}`;
    document.getElementById("now-focus").innerHTML = site.now.focus
      .map((f) => `<li>${f}</li>`)
      .join("");
    document.getElementById("now-reading").innerHTML = site.now.reading
      .map((r) => `<li>${r}</li>`)
      .join("");
    document.getElementById("now-availability").textContent = site.identity.availability.summary;
  }

  // Subtle footer toggle: switches between editorial HTML and edge-negotiated Markdown
  const toggleBtn = document.getElementById("mode-toggle");
  const machineView = document.getElementById("machine-view");
  if (toggleBtn && machineView) {
    let loaded = false;
    toggleBtn.addEventListener("click", async () => {
      const isMachine = document.body.classList.toggle("machine-mode");
      toggleBtn.textContent = isMachine ? "view: machine (switch to human)" : "view: human";
      if (isMachine && !loaded) {
        const mdRes = await fetch(window.location.pathname, {
          headers: { Accept: "text/markdown" }
        });
        machineView.textContent = await mdRes.text();
        loaded = true;
      }
    });
  }
})();
