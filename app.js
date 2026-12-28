(function () {
  const data = window.HUB_DATA;
  if (!data) return;

  const CHECK_SVG =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd"/></svg>';

  // Hydrate site details
  document.getElementById("brand-name").textContent = data.site.brand;
  document.getElementById("brand-icon").src = data.site.iconSrc;
  document.getElementById("hero-subtitle").textContent = data.site.subtitle;
  document.getElementById("last-updated").textContent = data.site.lastUpdated;
  document.getElementById("discord-label").textContent = data.site.discordLabel;
  document.getElementById("discord-btn").href = data.site.discordInviteUrl;
  document.getElementById("footer-discord").href = data.site.discordInviteUrl;
  document.getElementById("nav-youtube").href = data.site.channelUrl;
  document.getElementById("footer-youtube").href = data.site.channelUrl;

  document.getElementById("discord-channels").innerHTML = data.site.discordChannels
    .map(
      (ch) =>
        `<div class="channel-item"><strong>${esc(ch.name)}</strong><span>${esc(ch.desc)}</span></div>`
    )
    .join("");

  // Ban limits sheet
  const sheet = data.banLimitsSheet;
  document.getElementById("high-risk-list").innerHTML = sheet.highRisk
    .map(
      (entry) =>
        `<li>${esc(entry.label)}${entry.note ? `<span class="risk-note">${esc(entry.note)}</span>` : ""}</li>`
    )
    .join("");

  document.getElementById("safe-limits-list").innerHTML = sheet.safe
    .map(
      (row) =>
        `<div class="safe-dl-row"><dt>${esc(row.item)}</dt><dd>${esc(row.limit)}</dd></div>`
    )
    .join("");

  document.getElementById("account-safety-list").innerHTML = sheet.accountSafety
    .map((line) => `<li>${esc(line)}</li>`)
    .join("");

  document.getElementById("final-warning").textContent = sheet.finalWarning;
  document.getElementById("motto-line").textContent = sheet.motto;

  // Elements
  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-search");
  const quickEl = document.getElementById("quick-queries");
  const tabsEl = document.getElementById("tabs");
  const shareBarEl = document.getElementById("share-bar");
  const copyBtn = document.getElementById("copy-link");
  const metaEl = document.getElementById("results-meta");
  const gridEl = document.getElementById("card-grid");
  const faqListEl = document.getElementById("faq-list");
  const faqMetaEl = document.getElementById("faq-meta");
  const toggleFaqBtn = document.getElementById("toggle-faq");

  const params = new URLSearchParams(window.location.search);
  const validTabIds = data.tabs.map((t) => t.id);
  const state = {
    query: (params.get("q") || "").trim(),
    tab: validTabIds.includes(params.get("tab")) ? params.get("tab") : validTabIds[0],
  };

  searchInput.value = state.query;

  function esc(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const m = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return m[ch];
    });
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Normalize text so "pvz2" and "pvz 2" match strictly without matching "2" inside "2027"
  function normalizeForSearch(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/,/g, "")
      .replace(/\bpvz\s*2\b/g, "pvz2")
      .replace(/\bpvz\s*h\b/g, "pvzh")
      .replace(/\bcat\s+food\b/g, "catfood")
      .replace(/\b45000\b/g, "45k")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasWord(hay, token) {
    if (!hay || !token) return false;
    const re = new RegExp(`\\b${escapeRegex(token)}\\b`);
    return re.test(hay);
  }

  function scoreItem(query, fields) {
    if (!query) return 1;
    const normQ = normalizeForSearch(query);
    if (!normQ) return 1;

    const tokens = normQ.split(" ").filter(Boolean);
    const fullText = fields.map(([t]) => normalizeForSearch(t)).join(" ");

    // Strict word-boundary check: ALL query tokens must exist as whole words in the item
    // This guarantees "pvz 2" / "pvz2" / "pvz" never flags Battle Cats videos.
    const allMatch = tokens.every((tok) => hasWord(fullText, tok));
    if (!allMatch) return 0;

    let score = 0;
    for (const [raw, weight] of fields) {
      const hay = normalizeForSearch(raw);
      if (!hay) continue;
      if (hasWord(hay, normQ)) score += weight * 4;
      for (const tok of tokens) {
        if (hasWord(hay, tok)) score += weight;
      }
    }
    return score;
  }

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.query) next.set("q", state.query);
    if (state.tab !== validTabIds[0]) next.set("tab", state.tab);
    const qs = next.toString();
    window.history.replaceState({}, "", qs ? `${location.pathname}?${qs}` : location.pathname);
  }

  function thumbUrl(videoId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
  }

  function getMatchesByTab(tabId) {
    const tabObj = data.tabs.find((t) => t.id === tabId);
    if (tabObj && tabObj.type === "links") {
      return data.importantLinks
        .map((link) => ({
          item: link,
          score: scoreItem(state.query, [
            [link.title, 4],
            [(link.keywords || []).join(" "), 3],
            [link.category, 2],
            [link.description, 1],
          ]),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => (state.query ? b.score - a.score : 0));
    }

    return data.items
      .filter((item) => item.tab === tabId)
      .map((item) => ({
        item,
        score: scoreItem(state.query, [
          [item.title, 4],
          [(item.keywords || []).join(" "), 3],
          [item.platforms, 2],
          [item.summary, 1],
        ]),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => (state.query ? b.score - a.score : 0));
  }

  function renderQuick() {
    quickEl.innerHTML = data.quickQueries
      .map((term) => {
        const cls = state.query.toLowerCase() === term.toLowerCase() ? "quick-btn active" : "quick-btn";
        return `<button type="button" class="${cls}" data-q="${esc(term)}">${esc(term)}</button>`;
      })
      .join("");
  }

  function renderLinksTab(matches) {
    const noteHtml = `<div class="links-note">${esc(data.importantLinksNote)}</div>`;
    if (matches.length === 0) {
      gridEl.className = "links-stack";
      gridEl.innerHTML = `${noteHtml}<div class="empty-state"><p>No links matched "${esc(state.query)}".</p></div>`;
      return;
    }

    gridEl.className = "links-stack";
    gridEl.innerHTML =
      noteHtml +
      matches
        .map(
          ({ item }) => `
        <a class="link-row" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
          <div class="link-row-main">
            <span class="link-cat">${esc(item.category)}</span>
            <h3>${esc(item.title)}</h3>
            <p>${esc(item.description)}</p>
          </div>
          <span class="link-cta">${esc(item.cta)}</span>
        </a>`
        )
        .join("");
  }

  function renderTabsAndGrid() {
    const counts = {};
    data.tabs.forEach((t) => {
      counts[t.id] = getMatchesByTab(t.id);
    });

    tabsEl.innerHTML = data.tabs
      .map((t) => {
        const active = state.tab === t.id;
        return `<button type="button" role="tab" aria-selected="${active}" class="tab-btn${active ? " active" : ""}" data-tab="${esc(t.id)}">${esc(t.label)}<span class="tab-count">${counts[t.id].length}</span></button>`;
      })
      .join("");

    const activeTabObj = data.tabs.find((t) => t.id === state.tab);
    const matches = counts[state.tab];

    const noun = activeTabObj.type === "links" ? (matches.length === 1 ? "link" : "links") : matches.length === 1 ? "video" : "videos";
    metaEl.textContent = state.query
      ? `${matches.length} result${matches.length === 1 ? "" : "s"} in ${activeTabObj.label} for "${state.query}"`
      : `${matches.length} ${noun} in ${activeTabObj.label}`;

    shareBarEl.hidden = !state.query && state.tab === validTabIds[0];

    if (activeTabObj.type === "links") {
      renderLinksTab(matches);
      return;
    }

    gridEl.className = "card-grid";

    if (matches.length === 0) {
      const otherWithHits = data.tabs.filter((t) => t.id !== state.tab && counts[t.id].length > 0);
      const links = otherWithHits
        .map(
          (t) =>
            `<button type="button" class="btn btn-outline" data-tab="${esc(t.id)}">${esc(t.label)} (${counts[t.id].length})</button>`
        )
        .join(" ");

      gridEl.innerHTML = `
        <div class="empty-state">
          <p>No matches in ${esc(activeTabObj.label)} for "${esc(state.query)}".</p>
          ${links || `<a class="btn btn-outline" href="${esc(data.site.discordInviteUrl)}" target="_blank" rel="noopener noreferrer">Ask on Discord</a>`}
        </div>
      `;
      return;
    }

    gridEl.innerHTML = matches
      .map(({ item }) => {
        const statusHtml = item.upToDate
          ? `<span class="check-status">${CHECK_SVG} Up to date</span>`
          : `<span>Video</span>`;

        return `
          <article class="card">
            <a class="thumb" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.title)}">
              <img src="${thumbUrl(item.videoId)}" alt="${esc(item.title)}" loading="lazy" />
            </a>
            <div class="card-body">
              <div class="card-top">
                ${statusHtml}
                <span>${esc(item.date)}</span>
              </div>
              <h3>${esc(item.title)}</h3>
              <p>${esc(item.summary)}</p>
              <div class="card-foot">
                <span class="platforms">${esc(item.platforms || "YouTube")}</span>
                <a class="watch-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Watch</a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderFaqs() {
    const matches = data.faqs
      .map((faq) => ({
        faq,
        score: scoreItem(state.query, [
          [faq.question, 4],
          [(faq.keywords || []).join(" "), 3],
          [faq.answer, 1],
        ]),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => (state.query ? b.score - a.score : 0));

    faqMetaEl.textContent = state.query
      ? `${matches.length} matching answer${matches.length === 1 ? "" : "s"}.`
      : "Answers based on the 2027 guide.";

    if (matches.length === 0) {
      faqListEl.innerHTML = `<div class="empty-state"><p>No FAQ matched "${esc(state.query)}". Check #FAQ on Discord.</p></div>`;
      return;
    }

    faqListEl.innerHTML = matches
      .map(({ faq }, i) => {
        const open = state.query ? i < 2 : i === 0;
        const link = faq.linkUrl
          ? `<p><a class="faq-link" href="${esc(faq.linkUrl)}" target="_blank" rel="noopener noreferrer">${esc(faq.linkLabel)}</a></p>`
          : "";
        return `
          <details class="faq-item" id="${esc(faq.id)}"${open ? " open" : ""}>
            <summary>
              <span>${esc(faq.question)}</span>
              <span class="faq-plus" aria-hidden="true">${open ? "-" : "+"}</span>
            </summary>
            <div class="faq-body">
              <p>${esc(faq.answer)}</p>
              ${link}
            </div>
          </details>
        `;
      })
      .join("");
    syncFaqToggle();
  }

  function syncFaqToggle() {
    const items = [...faqListEl.querySelectorAll("details")];
    items.forEach((d) => {
      const icon = d.querySelector(".faq-plus");
      if (icon) icon.textContent = d.open ? "-" : "+";
    });
    const allOpen = items.length > 0 && items.every((d) => d.open);
    toggleFaqBtn.textContent = allOpen ? "Collapse all" : "Expand all";
  }

  function render() {
    clearBtn.hidden = !state.query;
    renderQuick();
    renderTabsAndGrid();
    renderFaqs();
    syncUrl();
  }

  searchInput.addEventListener("input", () => {
    state.query = searchInput.value.trim();
    render();
  });

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.query = searchInput.value.trim();
    render();
    document.getElementById("library").scrollIntoView({ behavior: "smooth" });
  });

  clearBtn.addEventListener("click", () => {
    state.query = "";
    searchInput.value = "";
    searchInput.focus();
    render();
  });

  quickEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-q]");
    if (!btn) return;
    const term = btn.getAttribute("data-q");
    state.query = state.query.toLowerCase() === term.toLowerCase() ? "" : term;
    searchInput.value = state.query;
    render();
  });

  tabsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (!btn) return;
    state.tab = btn.getAttribute("data-tab");
    render();
  });

  gridEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (!btn) return;
    state.tab = btn.getAttribute("data-tab");
    render();
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copyBtn.textContent = "Copied";
    } catch {
      copyBtn.textContent = "Copy URL from address bar";
    }
    setTimeout(() => {
      copyBtn.textContent = "Copy link to this view";
    }, 1800);
  });

  toggleFaqBtn.addEventListener("click", () => {
    const items = [...faqListEl.querySelectorAll("details")];
    const shouldOpen = items.some((d) => !d.open);
    items.forEach((d) => (d.open = shouldOpen));
    syncFaqToggle();
  });

  faqListEl.addEventListener("toggle", syncFaqToggle, true);

  render();
})();
