(function () {
  const data = window.HUB_DATA;
  if (!data) return;

  const CHECK_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd"/></svg>';

  // Hydrate branding & links
  document.getElementById("brand-name").textContent = data.site.brand;
  document.getElementById("brand-tagline").textContent = data.site.tagline;
  document.getElementById("hero-headline").textContent = data.site.headline;
  document.getElementById("hero-subheadline").textContent = data.site.subheadline;
  document.getElementById("last-updated").textContent = data.site.lastUpdated;
  document.getElementById("discord-note").textContent = data.site.discordServerNote;
  document.getElementById("footer-brand").textContent = data.site.brand;
  document.getElementById("footer-year").textContent = new Date().getFullYear();

  ["hero-discord-btn", "support-discord-btn", "footer-discord"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = data.site.discordInviteUrl;
  });

  ["nav-youtube", "footer-youtube"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = data.site.channelUrl;
  });

  // Render Discord channel cards
  document.getElementById("discord-channels").innerHTML = (data.site.discordChannels || [])
    .map(
      (ch) => `
      <div class="channel-chip">
        <strong>${escapeHtml(ch.name)}</strong>
        <span>${escapeHtml(ch.desc)}</span>
      </div>`
    )
    .join("");

  // Render Ban Limits 2027 Sheet
  const sheet = data.banLimitsSheet;
  document.getElementById("sheet-title").textContent = sheet.title;
  document.getElementById("sheet-subtitle").textContent = sheet.subtitle;

  document.getElementById("high-risk-list").innerHTML = sheet.highRisk
    .map(
      (entry) => `
      <li>
        <strong>${escapeHtml(entry.label)}</strong>
        ${entry.note ? `<span class="risk-note">${escapeHtml(entry.note)}</span>` : ""}
      </li>`
    )
    .join("");

  document.getElementById("safe-limits-list").innerHTML = sheet.safe
    .map(
      (row) => `
      <div class="safe-row">
        <span class="safe-item">${escapeHtml(row.item)}</span>
        <span class="safe-val">${escapeHtml(row.limit)}</span>
      </div>`
    )
    .join("");

  document.getElementById("account-safety-list").innerHTML = sheet.accountSafety
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join("");

  document.getElementById("final-warning-text").textContent = sheet.finalWarning;
  document.getElementById("motto-row").innerHTML = sheet.motto
    .map((m) => `<span class="motto-pill">${escapeHtml(m)}</span>`)
    .join("");

  // Elements
  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-search");
  const quickQueriesEl = document.getElementById("quick-queries");
  const filterBarEl = document.getElementById("filter-bar");
  const tabGuidesBtn = document.getElementById("tab-guides");
  const tabEntBtn = document.getElementById("tab-entertainment");
  const guidesCountEl = document.getElementById("guides-count");
  const entCountEl = document.getElementById("entertainment-count");
  const libraryMetaEl = document.getElementById("library-meta");
  const videoGridEl = document.getElementById("video-grid");
  const shareBarEl = document.getElementById("share-query-bar");
  const shareTextEl = document.getElementById("share-query-text");
  const copyLinkBtn = document.getElementById("copy-query-link");
  const faqListEl = document.getElementById("faq-list");
  const faqMetaEl = document.getElementById("faq-meta");
  const toggleAllFaqBtn = document.getElementById("toggle-all-faq");

  // State synced with URL (?q=...&tab=...&cat=...)
  const params = new URLSearchParams(window.location.search);
  let state = {
    query: (params.get("q") || "").trim(),
    tab: params.get("tab") === "entertainment" ? "entertainment" : "guides",
    category: params.get("cat") || "all",
  };

  if (!data.guideFilters.some((c) => c.id === state.category)) {
    state.category = "all";
  }

  searchInput.value = state.query;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  function tokenize(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
  }

  function scoreItem(query, fieldWeights) {
    if (!query) return 1;
    const q = query.toLowerCase().trim();
    const tokens = tokenize(q);
    let score = 0;

    for (const [text, weight] of fieldWeights) {
      const hay = (text || "").toLowerCase();
      if (!hay) continue;
      if (hay.includes(q)) score += weight * 3;
      for (const token of tokens) {
        if (hay.includes(token)) score += weight;
      }
    }
    return score;
  }

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.query) next.set("q", state.query);
    if (state.tab !== "guides") next.set("tab", state.tab);
    if (state.tab === "guides" && state.category !== "all") next.set("cat", state.category);
    const qs = next.toString();
    const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, "", target);
  }

  function thumbUrl(videoId) {
    return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
  }

  function rankList(items, isGuides) {
    return items
      .filter((item) => !isGuides || state.category === "all" || item.category === state.category)
      .map((item) => {
        const score = scoreItem(state.query, [
          [item.title, 4],
          [(item.keywords || []).join(" "), 3],
          [item.game, 2],
          [(item.platforms || []).join(" "), 2],
          [item.summary, 1],
        ]);
        return { item, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (state.query) return b.score - a.score;
        if (isGuides && Boolean(b.item.featured) !== Boolean(a.item.featured)) {
          return b.item.featured ? 1 : -1;
        }
        return 0;
      });
  }

  function renderQuickQueries() {
    quickQueriesEl.innerHTML = data.quickQueries
      .map((term) => {
        const active = state.query.toLowerCase() === term.toLowerCase() ? "chip active" : "chip";
        return `<button type="button" class="${active}" data-query="${escapeHtml(term)}">${escapeHtml(term)}</button>`;
      })
      .join("");
  }

  function renderFilters() {
    if (state.tab !== "guides") {
      filterBarEl.innerHTML = "";
      return;
    }
    filterBarEl.innerHTML = data.guideFilters
      .map((cat) => {
        const active = state.category === cat.id ? "filter-pill active" : "filter-pill";
        return `<button type="button" role="tab" aria-selected="${state.category === cat.id}" class="${active}" data-cat="${escapeHtml(cat.id)}">${escapeHtml(cat.label)}</button>`;
      })
      .join("");
  }

  function renderCard(item, isGuide) {
    const thumbBadge = isGuide && item.upToDate
      ? `<span class="thumb-badge verified">${CHECK_ICON} ${escapeHtml(item.statusText || "Up to Date")}</span>`
      : `<span class="thumb-badge entertainment">${escapeHtml(item.tag || "Entertainment")}</span>`;

    const platforms = (item.platforms || [])
      .map((p) => `<span class="platform-tag">${escapeHtml(p)}</span>`)
      .join("");

    const footerRight = isGuide && item.upToDate
      ? `<span class="up-to-date-check">${CHECK_ICON} Up to date</span>`
      : `<span class="card-date">${escapeHtml(item.publishedLabel || "")}</span>`;

    return `
      <article class="video-card ${isGuide && item.featured ? "featured" : ""}">
        <a class="thumb-wrap" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(item.title)}">
          <img src="${thumbUrl(item.videoId)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          ${thumbBadge}
        </a>
        <div class="card-body">
          <div class="card-meta-row">
            <span class="game-label">${escapeHtml(item.game)}</span>
            <span>${escapeHtml(item.publishedLabel || "")}</span>
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.summary)}</p>
          ${platforms ? `<div class="platform-row">${platforms}</div>` : ""}
          <div class="card-actions">
            <a class="card-cta" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(item.ctaLabel || "Watch Video")} →
            </a>
            ${footerRight}
          </div>
        </div>
      </article>
    `;
  }

  function renderLibrary() {
    const guideMatches = rankList(data.guides, true);
    const entMatches = rankList(data.entertainment, false);

    // Tab counts update live with search
    guidesCountEl.textContent = guideMatches.length;
    entCountEl.textContent = entMatches.length;

    tabGuidesBtn.classList.toggle("active", state.tab === "guides");
    tabGuidesBtn.setAttribute("aria-selected", String(state.tab === "guides"));
    tabEntBtn.classList.toggle("active", state.tab === "entertainment");
    tabEntBtn.setAttribute("aria-selected", String(state.tab === "entertainment"));

    const activeMatches = state.tab === "guides" ? guideMatches : entMatches;
    const label = state.tab === "guides" ? "guide" : "video";

    libraryMetaEl.textContent = state.query
      ? `${activeMatches.length} ${label}${activeMatches.length === 1 ? "" : "s"} matching "${state.query}"`
      : state.tab === "guides"
      ? `Showing ${activeMatches.length} up-to-date guide${activeMatches.length === 1 ? "" : "s"}`
      : `Showing ${activeMatches.length} entertainment video${activeMatches.length === 1 ? "" : "s"}`;

    if (state.query || state.tab !== "guides" || state.category !== "all") {
      shareBarEl.hidden = false;
      shareTextEl.textContent = state.query ? `Shareable link for "${state.query}"` : "Shareable tab link ready";
    } else {
      shareBarEl.hidden = true;
    }

    if (activeMatches.length === 0) {
      const otherTab = state.tab === "guides" ? "entertainment" : "guides";
      const otherCount = state.tab === "guides" ? entMatches.length : guideMatches.length;
      const switchBtn =
        otherCount > 0
          ? `<button type="button" class="btn btn-secondary" data-switch-tab="${otherTab}">View ${otherCount} match${otherCount === 1 ? "" : "es"} in ${otherTab === "guides" ? "Guides" : "Entertainment"}</button>`
          : "";

      videoGridEl.innerHTML = `
        <div class="empty-state">
          <h3>No ${state.tab === "guides" ? "guides" : "videos"} matched "${escapeHtml(state.query)}"</h3>
          <p>Check the Ban Limits 2027 sheet below or join Discord (#FAQ / #purchases) for dedicated support.</p>
          <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap;">
            ${switchBtn}
            <a href="${escapeHtml(data.site.discordInviteUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              Ask in Discord
            </a>
          </div>
        </div>
      `;
      return;
    }

    videoGridEl.innerHTML = activeMatches
      .map(({ item }) => renderCard(item, state.tab === "guides"))
      .join("");
  }

  function renderFaqs() {
    const ranked = data.faqs
      .map((faq) => {
        const score = scoreItem(state.query, [
          [faq.question, 4],
          [(faq.keywords || []).join(" "), 3],
          [faq.category, 2],
          [faq.answer, 1],
        ]);
        return { faq, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => (state.query ? b.score - a.score : 0));

    faqMetaEl.textContent = state.query
      ? `${ranked.length} FAQ answer${ranked.length === 1 ? "" : "s"} matching "${state.query}"`
      : `${ranked.length} answers synced with the 2027 guide`;

    if (ranked.length === 0) {
      faqListEl.innerHTML = `
        <div class="empty-state">
          <h3>No FAQ entry matched "${escapeHtml(state.query)}"</h3>
          <p>Join the Discord server and check #FAQ or ask in support.</p>
        </div>
      `;
      return;
    }

    faqListEl.innerHTML = ranked
      .map(({ faq }, index) => {
        const shouldOpen = state.query ? index < 2 : index === 0;
        const linkHtml = faq.linkUrl
          ? `<p><a class="card-cta" href="${escapeHtml(faq.linkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(faq.linkLabel || "Open Link")} →</a></p>`
          : "";

        return `
          <details class="faq-item" id="${escapeHtml(faq.id)}" ${shouldOpen ? "open" : ""}>
            <summary>
              <span class="faq-summary-left">
                <span class="faq-cat">${escapeHtml(faq.category)}</span>
                <span>${escapeHtml(faq.question)}</span>
              </span>
              <svg class="faq-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </summary>
            <div class="faq-body">
              <p>${escapeHtml(faq.answer)}</p>
              ${linkHtml}
            </div>
          </details>
        `;
      })
      .join("");
    updateToggleAllLabel();
  }

  function updateToggleAllLabel() {
    const items = [...faqListEl.querySelectorAll("details")];
    const allOpen = items.length > 0 && items.every((d) => d.open);
    toggleAllFaqBtn.textContent = allOpen ? "Collapse all" : "Expand all";
  }

  function render() {
    clearBtn.hidden = !state.query;
    renderQuickQueries();
    renderFilters();
    renderLibrary();
    renderFaqs();
    syncUrl();
  }

  // Events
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

  quickQueriesEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-query]");
    if (!btn) return;
    const term = btn.getAttribute("data-query");
    state.query = state.query.toLowerCase() === term.toLowerCase() ? "" : term;
    searchInput.value = state.query;
    render();
  });

  tabGuidesBtn.addEventListener("click", () => {
    state.tab = "guides";
    render();
  });

  tabEntBtn.addEventListener("click", () => {
    state.tab = "entertainment";
    render();
  });

  videoGridEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-switch-tab]");
    if (!btn) return;
    state.tab = btn.getAttribute("data-switch-tab");
    render();
  });

  filterBarEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.category = btn.getAttribute("data-cat");
    render();
  });

  copyLinkBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copyLinkBtn.textContent = "Copied!";
    } catch {
      copyLinkBtn.textContent = "Copy from address bar";
    }
    setTimeout(() => {
      copyLinkBtn.textContent = "Copy direct link";
    }, 1800);
  });

  toggleAllFaqBtn.addEventListener("click", () => {
    const items = [...faqListEl.querySelectorAll("details")];
    const shouldOpen = items.some((d) => !d.open);
    items.forEach((d) => (d.open = shouldOpen));
    updateToggleAllLabel();
  });

  faqListEl.addEventListener("toggle", updateToggleAllLabel, true);

  document.addEventListener("keydown", (e) => {
    if (
      e.key === "/" &&
      document.activeElement !== searchInput &&
      !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
    ) {
      e.preventDefault();
      searchInput.focus();
    }
  });

  render();
})();
