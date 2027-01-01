(() => {
  "use strict";

  const state = {
    data: null,
    activeCategory: "all",
    activeTech: "all",
    activeStatus: "all",
    searchQuery: "",
    activeOsModule: "api-playground",
    cliHistory: [],
    cliHistoryIndex: -1,
  };

  // Safe DOM creation helper
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on") && typeof value === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        node.setAttribute(key, String(value));
      }
    });
    const list = Array.isArray(children) ? children : [children];
    list.forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function isValidUrl(url) {
    if (!url || typeof url !== "string") return false;
    return url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/");
  }

  function formatJson(obj) {
    return JSON.stringify(obj, null, 2);
  }

  // Theme toggle
  function initThemeToggle() {
    const btn = document.getElementById("theme-toggle-btn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("portfolio-theme", next);
      } catch (_err) {
        // Ignore storage errors
      }
    });
  }

  // Mobile menu
  function initMobileMenu() {
    const btn = document.getElementById("mobile-menu-btn");
    const nav = document.getElementById("mobile-nav");
    if (!btn || !nav) return;

    const closeMenu = () => {
      nav.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    };

    btn.addEventListener("click", () => {
      const opening = nav.hidden;
      nav.hidden = !opening;
      btn.setAttribute("aria-expanded", String(opening));
    });

    nav.querySelectorAll("a, button").forEach((item) => {
      item.addEventListener("click", closeMenu);
    });
  }

  // Hero live status card check
  async function runHeroPreview() {
    const latencyEl = document.getElementById("live-api-latency");
    const stateEl = document.getElementById("live-api-state");
    const opPill = document.getElementById("live-op-pill");
    const termStatus = document.getElementById("hero-term-status");
    const termMeta = document.getElementById("hero-term-meta");

    const t0 = performance.now();
    try {
      const res = await fetch("/api/health");
      const ms = Math.max(1, Math.round(performance.now() - t0));
      const health = await res.json();

      if (latencyEl) latencyEl.textContent = `${ms}ms response`;
      if (stateEl) stateEl.textContent = `FastAPI: ${health.status === "ok" ? "Active" : "Degraded"}`;
      if (opPill) {
        opPill.innerHTML = "";
        opPill.appendChild(el("span", { class: "status-dot", "aria-hidden": "true" }));
        opPill.appendChild(document.createTextNode(health.status === "ok" ? "Operational" : "Issue"));
      }
      if (termStatus) termStatus.textContent = `HTTP/1.1 ${res.status} OK`;
      if (termMeta) {
        const provider = health.contact_configured ? health.contact_provider : "none";
        termMeta.textContent = `service: ${health.service} · contact: ${provider}`;
      }
    } catch (_err) {
      if (latencyEl) latencyEl.textContent = "Unreachable";
      if (stateEl) stateEl.textContent = "FastAPI: Offline";
      if (termStatus) termStatus.textContent = "Connection error";
    }
  }

  // Official brand SVG icons (filled 18px) for the six Let's Connect platforms
  const SOCIAL_ICON_PATHS = {
    linkedin: '<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
    github: '<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>',
    instagram: '<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/>',
    facebook: '<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>',
    x: '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>',
    email: '<path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/>',
  };

  function createSocialIcon(id) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = SOCIAL_ICON_PATHS[id] || SOCIAL_ICON_PATHS.email;
    return svg;
  }

  function renderConnectStrip(profile) {
    const socialsWrap = document.getElementById("connect-socials");
    if (!socialsWrap) return;
    const links = Array.isArray(profile.socialLinks) ? profile.socialLinks : [];
    // Preserve server-rendered icons if API payload doesn't provide socialLinks
    if (links.length === 0 && socialsWrap.children.length > 0) return;

    socialsWrap.innerHTML = "";
    links.forEach((item) => {
      const url = typeof item.url === "string" ? item.url.trim() : "";
      const isMailto = url.startsWith("mailto:");
      const isExternal = url.startsWith("https://") || url.startsWith("http://");
      const isConfigured = isMailto || isExternal;

      const node = isConfigured
        ? el("a", {
            class: "social-icon-link",
            href: url,
            target: isExternal ? "_blank" : null,
            rel: isExternal ? "noopener noreferrer" : null,
            "aria-label": item.label,
            title: item.label,
            "data-tooltip": item.label,
          })
        : el("span", {
            class: "social-icon-link is-unconfigured",
            role: "img",
            "aria-label": `${item.label} (coming soon)`,
            "aria-disabled": "true",
            title: item.label,
            "data-tooltip": `${item.label} (coming soon)`,
          });

      node.appendChild(createSocialIcon(String(item.id || "").toLowerCase()));
      socialsWrap.appendChild(node);
    });
  }

  // Render profile links gracefully (never emit broken or "#" links)
  function renderProfileSections(data) {
    const { profile } = data;
    renderConnectStrip(profile);

    // Portrait photo if provided
    const portraitSlot = document.getElementById("portrait-slot");
    if (portraitSlot && profile.photo && isValidUrl(profile.photo)) {
      portraitSlot.innerHTML = "";
      portraitSlot.appendChild(
        el("img", {
          src: profile.photo,
          alt: `${profile.name} portrait`,
          loading: "eager",
        })
      );
    }

    // Social & email links (hide unavailable ones)
    const availableLinks = [];
    if (profile.contact && profile.contact.email) {
      availableLinks.push({
        label: "Email",
        href: `mailto:${profile.contact.email}`,
        text: profile.contact.email,
        external: false,
      });
    }
    (profile.socialLinks || []).forEach((item) => {
      if (isValidUrl(item.url)) {
        availableLinks.push({
          label: item.label,
          href: item.url,
          text: item.url.replace(/^https?:\/\//, ""),
          external: true,
        });
      }
    });

    const heroLinks = document.getElementById("hero-social-links");
    if (heroLinks) {
      heroLinks.innerHTML = "";
      availableLinks.forEach((link) => {
        heroLinks.appendChild(
          el("a", {
            class: "text-link",
            href: link.href,
            target: link.external ? "_blank" : null,
            rel: link.external ? "noopener noreferrer" : null,
            text: link.label,
          })
        );
      });
    }

    const footerLinks = document.getElementById("footer-social-links");
    if (footerLinks) {
      footerLinks.innerHTML = "";
      availableLinks.forEach((link) => {
        footerLinks.appendChild(
          el("a", {
            class: "text-link",
            href: link.href,
            target: link.external ? "_blank" : null,
            rel: link.external ? "noopener noreferrer" : null,
            text: link.label,
          })
        );
      });
    }

    const contactChannels = document.getElementById("contact-channels");
    if (contactChannels) {
      contactChannels.innerHTML = "";
      if (availableLinks.length === 0) {
        contactChannels.appendChild(
          el("div", { class: "channel-row" }, [
            el("span", { class: "meta-label", text: "Direct links" }),
            el("span", { class: "mono", text: "Pending configuration in data/profile.json" }),
          ])
        );
      } else {
        availableLinks.forEach((link) => {
          contactChannels.appendChild(
            el("div", { class: "channel-row" }, [
              el("span", { text: link.label }),
              el("a", {
                class: "text-link mono",
                href: link.href,
                target: link.external ? "_blank" : null,
                rel: link.external ? "noopener noreferrer" : null,
                text: link.text,
              }),
            ])
          );
        });
      }
    }

    // About prose & interests
    const aboutProse = document.getElementById("about-paragraphs");
    if (aboutProse) {
      aboutProse.innerHTML = "";
      (profile.aboutParagraphs || []).forEach((para) => {
        aboutProse.appendChild(el("p", { text: para }));
      });
    }

    const interests = document.getElementById("about-interests");
    if (interests) {
      interests.innerHTML = "";
      (profile.engineeringInterests || []).forEach((item) => {
        interests.appendChild(el("li", { text: item }));
      });
    }
  }

  function renderSkills(data) {
    const container = document.getElementById("skills-container");
    if (!container) return;
    container.innerHTML = "";

    (data.skills.categories || []).forEach((cat) => {
      const tags = el("div", { class: "tag-list" });
      (cat.items || []).forEach((item) => {
        const label = item.level ? `${item.name} · ${item.level}` : item.name;
        tags.appendChild(el("span", { class: "tag", text: label }));
      });

      container.appendChild(
        el("div", { class: "skill-group" }, [
          el("h3", { class: "skill-group-title", text: cat.name }),
          tags,
        ])
      );
    });
  }

  function statusClass(status) {
    if (status === "completed") return "status-pill status-completed";
    if (status === "ongoing") return "status-pill status-ongoing";
    return "status-pill status-practice";
  }

  function buildProjectCard(project, isSecondary) {
    const techList = el("div", { class: "project-tech" });
    const limit = isSecondary ? 4 : 6;
    (project.technologies || []).slice(0, limit).forEach((tech) => {
      techList.appendChild(el("span", { class: "tag tag-mono", text: tech }));
    });
    if ((project.technologies || []).length > limit) {
      techList.appendChild(
        el("span", { class: "tag tag-mono", text: `+${project.technologies.length - limit}` })
      );
    }

    const extLinks = el("div", { class: "project-ext-links" });
    if (isValidUrl(project.githubUrl)) {
      extLinks.appendChild(
        el("a", {
          class: "text-link",
          href: project.githubUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Code",
        })
      );
    }
    if (isValidUrl(project.liveUrl)) {
      extLinks.appendChild(
        el("a", {
          class: "text-link",
          href: project.liveUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Live",
        })
      );
    }

    return el("article", { class: isSecondary ? "project-card project-card-secondary" : "project-card" }, [
      el("div", { class: "project-card-top" }, [
        el("span", { class: statusClass(project.status), text: project.statusLabel || project.status }),
        el("span", { class: "project-category", text: project.category }),
      ]),
      el("h4", { class: "project-title", text: project.name }),
      el("p", { class: "project-desc", text: project.description }),
      techList,
      el("div", { class: "project-actions" }, [
        el("button", {
          class: "btn-inline",
          type: "button",
          text: "Case study",
          onClick: () => openProjectModal(project),
        }),
        extLinks,
      ]),
    ]);
  }

  function populateProjectFilters(projects) {
    const catContainer = document.getElementById("category-filters");
    const techSelect = document.getElementById("tech-filter");
    const statusSelect = document.getElementById("status-filter");
    const searchInput = document.getElementById("project-search");
    const resetBtn = document.getElementById("reset-filters-btn");

    const categories = ["all", ...new Set(projects.map((p) => p.category))];
    if (catContainer) {
      catContainer.innerHTML = "";
      categories.forEach((cat) => {
        const btn = el("button", {
          class: `filter-btn${state.activeCategory === cat ? " is-active" : ""}`,
          type: "button",
          text: cat === "all" ? "All" : cat,
          onClick: () => {
            state.activeCategory = cat;
            catContainer.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            renderProjects();
          },
        });
        catContainer.appendChild(btn);
      });
    }

    if (techSelect) {
      const techs = [...new Set(projects.flatMap((p) => p.technologies || []))].sort((a, b) =>
        a.localeCompare(b)
      );
      techs.forEach((t) => techSelect.appendChild(el("option", { value: t, text: t })));
      techSelect.addEventListener("change", () => {
        state.activeTech = techSelect.value;
        renderProjects();
      });
    }

    if (statusSelect) {
      statusSelect.addEventListener("change", () => {
        state.activeStatus = statusSelect.value;
        renderProjects();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.searchQuery = searchInput.value.trim().toLowerCase();
        renderProjects();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.activeCategory = "all";
        state.activeTech = "all";
        state.activeStatus = "all";
        state.searchQuery = "";
        if (techSelect) techSelect.value = "all";
        if (statusSelect) statusSelect.value = "all";
        if (searchInput) searchInput.value = "";
        if (catContainer) {
          catContainer.querySelectorAll(".filter-btn").forEach((b, idx) => {
            b.classList.toggle("is-active", idx === 0);
          });
        }
        renderProjects();
      });
    }
  }

  function renderProjects() {
    const featuredGrid = document.getElementById("featured-projects-grid");
    const secondaryGrid = document.getElementById("secondary-projects-grid");
    const secondaryHead = document.getElementById("secondary-projects-header");
    const emptyEl = document.getElementById("projects-empty");
    const countEl = document.getElementById("project-count");
    if (!state.data || !featuredGrid || !secondaryGrid) return;

    const showExp = state.data.site?.sections?.showExperimentalProjects !== false;
    const filtered = (state.data.projects || [])
      .filter((p) => (showExp ? true : p.status !== "experimental"))
      .filter((p) => state.activeCategory === "all" || p.category === state.activeCategory)
      .filter(
        (p) =>
          state.activeTech === "all" ||
          (p.technologies || []).some((t) => t === state.activeTech)
      )
      .filter((p) => state.activeStatus === "all" || p.status === state.activeStatus)
      .filter((p) => {
        if (!state.searchQuery) return true;
        const haystack = [
          p.name,
          p.description,
          p.category,
          ...(p.technologies || []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(state.searchQuery);
      })
      .sort((a, b) => (a.order || 999) - (b.order || 999));

    const featured = filtered.filter((p) => p.featured);
    const secondary = filtered.filter((p) => !p.featured);

    featuredGrid.innerHTML = "";
    secondaryGrid.innerHTML = "";

    featured.forEach((p) => featuredGrid.appendChild(buildProjectCard(p, false)));
    secondary.forEach((p) => secondaryGrid.appendChild(buildProjectCard(p, true)));

    featuredGrid.hidden = featured.length === 0;
    const featHeader = featuredGrid.previousElementSibling;
    if (featHeader) featHeader.hidden = featured.length === 0;

    secondaryGrid.hidden = secondary.length === 0;
    if (secondaryHead) secondaryHead.hidden = secondary.length === 0;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;
    if (countEl) countEl.textContent = `${filtered.length} shown`;
  }

  // Project case-study modal
  function openProjectModal(project) {
    const modal = document.getElementById("project-modal");
    const status = document.getElementById("modal-project-status");
    const category = document.getElementById("modal-project-category");
    const title = document.getElementById("modal-project-title");
    const body = document.getElementById("modal-project-body");
    const footer = document.getElementById("modal-project-footer");
    if (!modal || !body || !footer) return;

    status.className = statusClass(project.status);
    status.textContent = project.statusLabel || project.status;
    category.textContent = project.categoryDetail || project.category;
    title.textContent = project.name;

    body.innerHTML = "";
    body.appendChild(el("p", { text: project.detailedDescription || project.description }));

    if (project.problem) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Problem" }),
          el("p", { text: project.problem }),
        ])
      );
    }

    if (project.solution) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Approach" }),
          el("p", { text: project.solution }),
        ])
      );
    }

    if (project.role) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Role and contribution" }),
          el("p", { text: project.role }),
        ])
      );
    }

    if (Array.isArray(project.features) && project.features.length > 0) {
      const list = el("ul", { class: "clean-list" });
      project.features.forEach((f) => list.appendChild(el("li", { text: f })));
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Implemented / documented scope" }),
          list,
        ])
      );
    }

    if (Array.isArray(project.plannedFeatures) && project.plannedFeatures.length > 0) {
      const list = el("ul", { class: "clean-list" });
      project.plannedFeatures.forEach((f) => list.appendChild(el("li", { text: f })));
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Planned (not yet claimed complete)" }),
          list,
        ])
      );
    }

    if (project.challenges) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Technical notes" }),
          el("p", { text: project.challenges }),
        ])
      );
    }

    if (Array.isArray(project.technologies) && project.technologies.length > 0) {
      const tags = el("div", { class: "tag-list" });
      project.technologies.forEach((t) => tags.appendChild(el("span", { class: "tag tag-mono", text: t })));
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "modal-section-title", text: "Technologies" }),
          tags,
        ])
      );
    }

    if (Array.isArray(project.gallery) && project.gallery.length > 0) {
      const grid = el("div", { class: "gallery-grid" });
      project.gallery.filter(isValidUrl).forEach((src, i) => {
        grid.appendChild(
          el("img", {
            class: "gallery-img",
            src,
            alt: `${project.name} screenshot ${i + 1}`,
            loading: "lazy",
          })
        );
      });
      if (grid.children.length > 0) {
        body.appendChild(
          el("div", {}, [
            el("h4", { class: "modal-section-title", text: "Gallery" }),
            grid,
          ])
        );
      }
    }

    footer.innerHTML = "";
    if (isValidUrl(project.githubUrl)) {
      footer.appendChild(
        el("a", {
          class: "btn btn-secondary btn-sm",
          href: project.githubUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "View repository",
        })
      );
    }
    if (isValidUrl(project.liveUrl)) {
      footer.appendChild(
        el("a", {
          class: "btn btn-primary btn-sm",
          href: project.liveUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Visit live site",
        })
      );
    }
    footer.appendChild(
      el("button", {
        class: "btn btn-secondary btn-sm",
        type: "button",
        text: "Close",
        onClick: () => closeModal(modal),
      })
    );

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function renderExperience(data) {
    const container = document.getElementById("experience-container");
    if (!container) return;
    container.innerHTML = "";

    (data.experience || []).forEach((item) => {
      const list = el("ul", { class: "clean-list" });
      (item.responsibilities || []).forEach((r) => list.appendChild(el("li", { text: r })));

      const tags = el("div", { class: "project-tech" });
      (item.technologies || []).forEach((t) => tags.appendChild(el("span", { class: "tag tag-mono", text: t })));

      const org = item.company ? `${item.company} · ${item.employmentType}` : `${item.industry} · ${item.employmentType}`;

      container.appendChild(
        el("article", { class: "role-card" }, [
          el("div", { class: "role-header" }, [
            el("div", {}, [
              el("h3", { class: "role-title", text: item.role }),
              el("div", { class: "role-sub", text: org }),
            ]),
            el("span", { class: "role-period", text: item.period }),
          ]),
          list,
          tags,
        ])
      );
    });
  }

  function renderEducationAndAchievements(data) {
    const eduContainer = document.getElementById("education-container");
    if (eduContainer) {
      eduContainer.innerHTML = "";
      (data.education || []).forEach((item) => {
        const meta = el("div", { class: "info-card-meta" });
        (item.details || []).forEach((d) => meta.appendChild(el("span", { class: "tag", text: d })));
        eduContainer.appendChild(
          el("article", { class: "info-card" }, [
            el("div", { class: "info-card-head" }, [
              el("h3", { class: "info-card-title", text: item.degree }),
              el("span", { class: "mono project-category", text: item.period }),
            ]),
            el("div", { class: "info-card-sub", text: item.institution }),
            meta,
          ])
        );
      });
    }

    const achContainer = document.getElementById("achievements-container");
    if (achContainer) {
      achContainer.innerHTML = "";
      (data.achievements || []).forEach((item) => {
        achContainer.appendChild(
          el("article", { class: "info-card" }, [
            el("div", { class: "info-card-head" }, [
              el("h3", { class: "info-card-title", text: item.title }),
              el("span", { class: statusClass(item.status), text: item.statusLabel || item.status }),
            ]),
            el("div", { class: "info-card-sub", text: item.context }),
          ])
        );
      });
    }
  }

  function renderOptionalSections(data) {
    // Services (hidden unless owner sets enabled: true)
    const servicesSec = document.getElementById("services");
    const servicesGrid = document.getElementById("services-container");
    if (servicesSec && servicesGrid && data.services?.enabled && data.services.items?.length) {
      servicesGrid.innerHTML = "";
      data.services.items.forEach((srv) => {
        servicesGrid.appendChild(
          el("article", { class: "info-card" }, [
            el("h3", { class: "info-card-title", text: srv.title }),
            el("p", { class: "info-card-sub", text: srv.description }),
          ])
        );
      });
      servicesSec.hidden = false;
    }

    // Testimonials (hidden unless owner adds real quotes and sets enabled: true)
    const testSec = document.getElementById("testimonials");
    const testGrid = document.getElementById("testimonials-container");
    if (testSec && testGrid && data.testimonials?.enabled && data.testimonials.items?.length) {
      testGrid.innerHTML = "";
      data.testimonials.items.forEach((t) => {
        testGrid.appendChild(
          el("article", { class: "info-card" }, [
            el("p", { class: "info-card-sub", text: `"${t.quote}"` }),
            el("div", { class: "info-card-meta", text: `${t.author}${t.role ? `, ${t.role}` : ""}` }),
          ])
        );
      });
      testSec.hidden = false;
    }
  }

  // -------------------------------------------------------------------------
  // Utsav.os — 6 Core Modules
  // -------------------------------------------------------------------------
  async function renderOsModule(moduleId) {
    const stage = document.getElementById("os-stage");
    if (!stage) return;
    stage.innerHTML = "";

    if (moduleId === "api-playground") {
      const output = el("pre", { class: "code-box", text: "Select an endpoint to send a real GET request." });
      const statusBadge = el("span", { class: "mono console-badge", text: "Ready" });

      const callEndpoint = async (url) => {
        statusBadge.textContent = "Fetching...";
        const t0 = performance.now();
        try {
          const res = await fetch(url);
          const json = await res.json();
          const ms = (performance.now() - t0).toFixed(1);
          statusBadge.textContent = `HTTP ${res.status} · ${ms} ms`;
          output.textContent = formatJson(json);
        } catch (_err) {
          statusBadge.textContent = "Network error";
          output.textContent = formatJson({ error: "Failed to reach endpoint" });
        }
      };

      const endpoints = [
        "/api/health",
        "/api/projects?featured=true",
        "/api/projects/backend-playground",
        "/api/projects?category=Python%20Fundamentals",
      ];

      stage.appendChild(
        el("div", { class: "os-stage-head" }, [
          el("div", {}, [
            el("h3", { class: "os-stage-title", text: "API Playground" }),
            el("p", { class: "os-stage-desc", text: "Fire live read-only requests against the FastAPI server powering this portfolio." }),
          ]),
          statusBadge,
        ])
      );

      const controls = el("div", { class: "os-controls" });
      endpoints.forEach((ep) => {
        controls.appendChild(
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: `GET ${ep}`,
            onClick: () => callEndpoint(ep),
          })
        );
      });

      stage.appendChild(controls);
      stage.appendChild(output);
      await callEndpoint("/api/health");
      return;
    }

    if (moduleId === "request-lifecycle") {
      const list = el("div", { class: "lifecycle-list" });
      const res = await fetch("/api/os/lifecycle?path=/api/projects");
      const data = await res.json();

      stage.appendChild(
        el("div", { class: "os-stage-head" }, [
          el("div", {}, [
            el("h3", { class: "os-stage-title", text: "Request Lifecycle" }),
            el("p", { class: "os-stage-desc", text: "How an incoming HTTP request travels through Uvicorn, middleware, FastAPI, and serialization." }),
          ]),
          el("span", { class: "mono console-badge", text: data.endpoint }),
        ])
      );

      (data.stages || []).forEach((s) => {
        list.appendChild(
          el("div", { class: "lifecycle-step" }, [
            el("div", { class: "step-num", text: String(s.step) }),
            el("div", {}, [
              el("div", { class: "meta-value", text: `${s.name} · ${s.component}` }),
              el("p", { class: "os-stage-desc", text: s.detail }),
            ]),
          ])
        );
      });
      stage.appendChild(list);
      return;
    }

    if (moduleId === "observability") {
      const refresh = async () => {
        const res = await fetch("/api/os/observability");
        const data = await res.json();
        stage.innerHTML = "";
        stage.appendChild(
          el("div", { class: "os-stage-head" }, [
            el("div", {}, [
              el("h3", { class: "os-stage-title", text: "System Observability" }),
              el("p", { class: "os-stage-desc", text: data.note }),
            ]),
            el("button", {
              class: "btn btn-secondary btn-sm",
              type: "button",
              text: "Refresh",
              onClick: refresh,
            }),
          ])
        );

        const r = data.runtime;
        stage.appendChild(
          el("div", { class: "metrics-grid" }, [
            el("div", { class: "metric-tile" }, [
              el("div", { class: "metric-label", text: "Uptime" }),
              el("div", { class: "metric-val", text: `${r.uptime_seconds}s` }),
            ]),
            el("div", { class: "metric-tile" }, [
              el("div", { class: "metric-label", text: "Recent API calls" }),
              el("div", { class: "metric-val", text: String(r.recent_requests) }),
            ]),
            el("div", { class: "metric-tile" }, [
              el("div", { class: "metric-label", text: "Avg latency" }),
              el("div", { class: "metric-val", text: `${r.avg_latency_ms} ms` }),
            ]),
            el("div", { class: "metric-tile" }, [
              el("div", { class: "metric-label", text: "Error responses" }),
              el("div", { class: "metric-val", text: String(r.error_responses) }),
            ]),
          ])
        );

        const tbody = el("tbody");
        (data.recent_log || []).forEach((row) => {
          tbody.appendChild(
            el("tr", {}, [
              el("td", { class: "mono", text: row.timestamp }),
              el("td", { class: "mono", text: row.method }),
              el("td", { class: "mono", text: row.path }),
              el("td", { class: "mono", text: String(row.status) }),
              el("td", { class: "mono", text: `${row.duration_ms} ms` }),
            ])
          );
        });

        stage.appendChild(
          el("div", { class: "data-table-wrap" }, [
            el("table", { class: "data-table" }, [
              el("thead", {}, [
                el("tr", {}, [
                  el("th", { text: "UTC" }),
                  el("th", { text: "Method" }),
                  el("th", { text: "Path" }),
                  el("th", { text: "Status" }),
                  el("th", { text: "Latency" }),
                ]),
              ]),
              tbody,
            ]),
          ])
        );
      };
      await refresh();
      return;
    }

    if (moduleId === "break-backend") {
      const output = el("pre", { class: "code-box", text: "Trigger a safe, controlled HTTP failure to inspect structured error handling." });
      const statusBadge = el("span", { class: "mono console-badge", text: "Idle" });

      const trigger = async (scenario) => {
        const res = await fetch("/api/os/break", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenario }),
        });
        const data = await res.json();
        statusBadge.textContent = `HTTP ${res.status}`;
        output.textContent = formatJson(data);
      };

      const scenarios = [
        { id: "validation_error", label: "422 Validation error" },
        { id: "not_found", label: "404 Not found" },
        { id: "unauthorized", label: "401 Unauthorized" },
        { id: "rate_limit", label: "429 Rate limit" },
        { id: "timeout_guard", label: "504 Timeout guard" },
      ];

      stage.appendChild(
        el("div", { class: "os-stage-head" }, [
          el("div", {}, [
            el("h3", { class: "os-stage-title", text: "Break My Backend" }),
            el("p", { class: "os-stage-desc", text: "Inspect safe error responses without leaking stack traces or internal secrets." }),
          ]),
          statusBadge,
        ])
      );

      const controls = el("div", { class: "os-controls" });
      scenarios.forEach((s) => {
        controls.appendChild(
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: s.label,
            onClick: () => trigger(s.id),
          })
        );
      });

      stage.appendChild(controls);
      stage.appendChild(output);
      return;
    }

    if (moduleId === "database-explorer") {
      const res = await fetch("/api/os/database");
      const data = await res.json();

      stage.appendChild(
        el("div", { class: "os-stage-head" }, [
          el("div", {}, [
            el("h3", { class: "os-stage-title", text: "Database Explorer" }),
            el("p", { class: "os-stage-desc", text: data.source }),
          ]),
          el("span", { class: "mono console-badge", text: `${data.tables.length} entities` }),
        ])
      );

      const grid = el("div", { class: "schema-grid" });
      (data.tables || []).forEach((tbl) => {
        const card = el("div", { class: "schema-card" }, [
          el("div", { class: "schema-card-head", text: tbl.name }),
        ]);
        (tbl.columns || []).forEach((col) => {
          card.appendChild(
            el("div", { class: "schema-col" }, [
              el("span", { text: col.name }),
              el("span", { class: "schema-col-meta", text: `${col.type} · ${col.constraint}` }),
            ])
          );
        });
        grid.appendChild(card);
      });
      stage.appendChild(grid);
      return;
    }

    if (moduleId === "automation-lab") {
      const output = el("pre", { class: "code-box", text: "Run a deterministic Python workflow on the FastAPI backend." });
      const runWorkflow = async (workflow, payload = null) => {
        const res = await fetch("/api/os/automation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workflow, payload }),
        });
        const data = await res.json();
        output.textContent = formatJson(data);
      };

      stage.appendChild(
        el("div", { class: "os-stage-head" }, [
          el("div", {}, [
            el("h3", { class: "os-stage-title", text: "Automation Lab" }),
            el("p", { class: "os-stage-desc", text: "Execute real Python utilities server-side: CSV aggregation, RBAC checks, and health digests." }),
          ]),
        ])
      );

      stage.appendChild(
        el("div", { class: "os-controls" }, [
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: "Run csv_summary",
            onClick: () => runWorkflow("csv_summary"),
          }),
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: "Check RBAC (analyst)",
            onClick: () => runWorkflow("rbac_matrix_check", { role: "analyst" }),
          }),
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: "Check RBAC (viewer)",
            onClick: () => runWorkflow("rbac_matrix_check", { role: "viewer" }),
          }),
          el("button", {
            class: "btn btn-secondary btn-sm mono",
            type: "button",
            text: "Run api_health_digest",
            onClick: () => runWorkflow("api_health_digest"),
          }),
        ])
      );
      stage.appendChild(output);
    }
  }

  function initOsTabs() {
    const tabs = document.querySelectorAll(".os-tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const moduleId = tab.getAttribute("data-module");
        if (!moduleId) return;
        state.activeOsModule = moduleId;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        renderOsModule(moduleId);
      });
    });
    renderOsModule(state.activeOsModule);
  }

  // Portfolio CLI modal (Python Typer via /api/cli)
  function initCli() {
    const modal = document.getElementById("cli-modal");
    const openBtns = [
      document.getElementById("cli-toggle-btn"),
      document.getElementById("hero-open-cli"),
      document.getElementById("mobile-cli-btn"),
    ].filter(Boolean);
    const closeBtn = document.getElementById("cli-close-btn");
    const form = document.getElementById("cli-form");
    const input = document.getElementById("cli-input");
    const output = document.getElementById("cli-output");

    if (!modal || !form || !input || !output) return;

    const openCli = () => {
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      input.focus();
    };

    const runCommand = async (raw) => {
      const cmd = raw.trim();
      if (!cmd) return;
      state.cliHistory.unshift(cmd);
      state.cliHistoryIndex = -1;

      if (cmd.toLowerCase() === "clear") {
        output.innerHTML = "";
        return;
      }

      output.appendChild(el("div", { class: "cli-cmd-line", text: `$ ${cmd}` }));
      try {
        const res = await fetch("/api/cli", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command: cmd }),
        });
        const data = await res.json();
        output.appendChild(el("pre", { class: "cli-pre", text: data.output || "" }));
      } catch (_err) {
        output.appendChild(el("pre", { class: "cli-pre", text: "Error reaching /api/cli" }));
      }
      output.scrollTop = output.scrollHeight;
    };

    openBtns.forEach((btn) => btn.addEventListener("click", openCli));
    if (closeBtn) closeBtn.addEventListener("click", () => closeModal(modal));

    modal.querySelectorAll("[data-cli-cmd]").forEach((chip) => {
      chip.addEventListener("click", () => {
        runCommand(chip.getAttribute("data-cli-cmd") || "help");
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = input.value;
      input.value = "";
      await runCommand(val);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (state.cliHistoryIndex < state.cliHistory.length - 1) {
          state.cliHistoryIndex += 1;
          input.value = state.cliHistory[state.cliHistoryIndex];
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (state.cliHistoryIndex > 0) {
          state.cliHistoryIndex -= 1;
          input.value = state.cliHistory[state.cliHistoryIndex];
        } else {
          state.cliHistoryIndex = -1;
          input.value = "";
        }
      }
    });
  }

  // Contact form
  function initContactForm() {
    const form = document.getElementById("contact-form");
    const statusEl = document.getElementById("contact-status");
    const submitBtn = document.getElementById("contact-submit-btn");
    if (!form || !statusEl || !submitBtn) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const payload = {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        subject: form.subject.value.trim(),
        message: form.message.value.trim(),
        website: form.website.value,
      };

      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";
      statusEl.className = "form-status";
      statusEl.textContent = "";

      try {
        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          statusEl.className = "form-status is-err";
          statusEl.textContent = data.detail || "Unable to send message.";
        } else {
          statusEl.className = "form-status is-ok";
          statusEl.textContent = `${data.message} (${data.reference_id})`;
          form.reset();
        }
      } catch (_err) {
        statusEl.className = "form-status is-err";
        statusEl.textContent = "Network error while sending message.";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send message";
      }
    });
  }

  // Modals backdrop & Escape key
  function initModalDismissal() {
    const projectModal = document.getElementById("project-modal");
    const cliModal = document.getElementById("cli-modal");
    const projectClose = document.getElementById("modal-close-btn");

    if (projectClose) projectClose.addEventListener("click", () => closeModal(projectModal));

    [projectModal, cliModal].forEach((modal) => {
      if (!modal) return;
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (projectModal && !projectModal.hidden) closeModal(projectModal);
        if (cliModal && !cliModal.hidden) closeModal(cliModal);
      }
    });
  }

  // Bootstrap
  async function init() {
    initThemeToggle();
    initMobileMenu();
    initModalDismissal();
    initCli();
    initContactForm();

    const pingBtn = document.getElementById("hero-ping-btn");
    if (pingBtn) pingBtn.addEventListener("click", runHeroPreview);

    const topBtn = document.getElementById("back-to-top-btn");
    if (topBtn) {
      topBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const yearEl = document.getElementById("copyright-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    try {
      const res = await fetch("/api/portfolio");
      const data = await res.json();
      state.data = data;

      renderProfileSections(data);
      renderSkills(data);
      populateProjectFilters(data.projects || []);
      renderProjects();
      renderExperience(data);
      renderEducationAndAchievements(data);
      renderOptionalSections(data);
    } catch (_err) {
      const projGrid = document.getElementById("featured-projects-grid");
      if (projGrid) {
        projGrid.textContent = "Unable to load portfolio data from /api/portfolio.";
      }
    }

    await runHeroPreview();
    initOsTabs();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
