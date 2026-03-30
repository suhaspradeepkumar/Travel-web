/* eslint-disable no-undef */
(() => {
  const API_BASE = ""; // same-origin
  const CONTACT_EMAIL = "yourcompany@example.com";
  const WHATSAPP_NUMBER = ""; // Format: 91XXXXXXXXXX (no +). Example: "919876543210"

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // --------- Mobile menu ----------
  const header = $('[data-header]');
  const menuToggle = $('[data-menu-toggle]');
  const nav = $('[data-nav]');

  if (menuToggle && nav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.classList.toggle("is-open", isOpen);
    });

    // Close menu on nav click (mobile)
    $$(".nav-link", nav).forEach((a) => {
      a.addEventListener("click", () => {
        if (nav.classList.contains("is-open")) {
          nav.classList.remove("is-open");
          menuToggle.setAttribute("aria-expanded", "false");
          menuToggle.classList.remove("is-open");
        }
      });
    });

    // Close menu on Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.classList.remove("is-open");
      }
    });
  }

  // --------- Smooth scrolling + active link ----------
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  const scrollToHash = (hash) => {
    const el = document.querySelector(hash);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const headerOffset = 84;
    const targetY = window.scrollY + rect.top - headerOffset;
    window.scrollTo({ top: targetY, behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  // Intercept internal anchor navigation for smooth scrolling
  document.addEventListener("click", (e) => {
    const a = e.target?.closest?.("a[href^='#']");
    if (!a) return;
    const hash = a.getAttribute("href");
    if (!hash || hash === "#") return;
    e.preventDefault();
    scrollToHash(hash);
    history.pushState(null, "", hash);
  });

  const navLinks = $$(".nav-link");
  const sections = ["home", "destinations", "packages", "gallery", "about", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const markActive = (id) => {
    navLinks.forEach((link) => {
      const href = link.getAttribute("href");
      link.classList.toggle("is-active", href === `#${id}`);
    });
  };

  if ("IntersectionObserver" in window && sections.length) {
    const obs = new IntersectionObserver(
      (entries) => {
        // Pick the most visible intersecting section.
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => (b.intersectionRatio ?? 0) - (a.intersectionRatio ?? 0))[0];
        if (visible?.target?.id) markActive(visible.target.id);
      },
      { root: null, threshold: [0.2, 0.35, 0.5], rootMargin: "-10% 0px -70% 0px" }
    );
    sections.forEach((s) => obs.observe(s));
  } else if (window.location.hash) {
    const id = window.location.hash.replace("#", "");
    markActive(id);
  }

  // --------- API + Rendering ----------
  const apiGet = async (path) => {
    const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  };

  const loadDestinations = async () => {
    const data = await apiGet("/api/destinations");
    return Array.isArray(data?.destinations) ? data.destinations : [];
  };

  const loadPackages = async () => {
    const data = await apiGet("/api/packages");
    return Array.isArray(data?.packages) ? data.packages : [];
  };

  const formatINR = (n) => {
    try {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
    } catch {
      return `₹${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
    }
  };

  const cardMarkup = (opts) => {
    const safeId = opts.id ? ` data-id="${String(opts.id).replace(/"/g, "&quot;")}"` : "";
    const mediaImg = opts.imageUrl
      ? `<img class="card-img" src="${opts.imageUrl}" alt="${opts.imageAlt || opts.title || "Tour image"}" loading="lazy" />`
      : "";
    return `
      <article class="card" ${safeId}>
        <div class="card-media">
          ${mediaImg}
          <div class="card-pill">${opts.pill ?? "Tour"}</div>
        </div>
        <div class="card-body">
          <h3 class="card-title">${opts.title}</h3>
          <p class="card-text">${opts.text}</p>
          <div class="card-meta">
            ${(opts.meta ?? []).map((m) => `<span>${m}</span>`).join("")}
          </div>
          <div class="center" style="margin-top:14px; justify-content:flex-start;">
            <button class="btn btn-small btn-primary js-pick" type="button" data-pick="${opts.pickValue}">
              ${opts.cta ?? "Get Dates"}
            </button>
          </div>
        </div>
      </article>
    `;
  };

  const destinationsGrid = $('[data-destinations-grid]');
  const packagesGrid = $('[data-packages-grid]');

  const renderDestinations = async () => {
    if (!destinationsGrid) return;
    destinationsGrid.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="card-body"><p class="card-text">Loading destinations…</p></div></div>`;
    try {
      const destinations = await loadDestinations();
      destinationsGrid.innerHTML = destinations
        .map((d) =>
          cardMarkup({
            id: `dest-${String(d.title).toLowerCase().replace(/\s+/g, "-")}`,
            title: d.title,
            pill: d.region,
            text: d.bestFor,
            meta: ["All seasons"],
            bgA: d.bgA || "#4f8cff",
            bgB: d.bgB || "#6ee7ff",
            imageUrl: d.image,
            imageAlt: `${d.title} destination photo`,
            pickValue: d.title,
            cta: "Enquire",
          })
        )
        .join("");
    } catch {
      destinationsGrid.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="card-body"><p class="card-text">Could not load destinations. Start the server and refresh.</p></div></div>`;
    }
  };

  const renderPackages = async () => {
    if (!packagesGrid) return;
    packagesGrid.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="card-body"><p class="card-text">Loading packages…</p></div></div>`;
    try {
      const packages = await loadPackages();
      packagesGrid.innerHTML = packages
        .map((p) =>
          cardMarkup({
            id: p.id,
            title: p.title,
            pill: `${p.duration} • From ${formatINR(p.priceFrom)}`,
            text: p.blurb,
            meta: [p.duration, `From ${formatINR(p.priceFrom)}`].concat((p.regionTags ?? []).slice(0, 1)),
            bgA: p.bgA || "#4f8cff",
            bgB: p.bgB || "#6ee7ff",
            imageUrl: p.imageUrl,
            imageAlt: `${p.title} package photo`,
            pickValue: p.title,
            cta: "Choose Package",
          })
        )
        .join("");
    } catch {
      packagesGrid.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="card-body"><p class="card-text">Could not load packages. Start the server and refresh.</p></div></div>`;
    }
  };

  renderDestinations();
  renderPackages();

  // Pick actions -> pre-fill contact form destination
  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.(".js-pick");
    if (!btn) return;
    const dest = btn.getAttribute("data-pick") || "";
    const destinationSelect = $("#destination");
    if (destinationSelect) {
      const options = Array.from(destinationSelect.options).map((o) => o.value);
      const directMatch = options.find((v) => v === dest);
      destinationSelect.value = directMatch ?? "Customize My Own";
    }
    scrollToHash("#contact");
  });

  // --------- Gallery ----------
  const galleryItems = [
    { title: "Hampi — Stone Temples", url: "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1400&q=75" },
    { title: "Coorg — Misty Greens", url: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1400&q=75" },
    { title: "Gokarna — Beach Escape", url: "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1400&q=75" },
    { title: "Jog Falls — Monsoon Power", url: "https://images.unsplash.com/photo-1526481280695-3c687fd643ed?auto=format&fit=crop&w=1400&q=75" },
    { title: "Coffee Trails", url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1400&q=75" },
    { title: "Wildlife Safari", url: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1400&q=75" },
    { title: "Coastal Sunsets", url: "https://images.unsplash.com/photo-1526772662000-3f88f10405ff?auto=format&fit=crop&w=1400&q=75" },
    { title: "Heritage Architecture", url: "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1400&q=75" },
  ];

  const galleryGrid = $('[data-gallery-grid]');
  if (galleryGrid) {
    galleryGrid.innerHTML = galleryItems
      .map(
        (it, idx) => `
          <button class="gallery-item" type="button" data-gallery-open="${idx}" aria-label="View photo: ${it.title}">
            <img src="${it.url}" alt="${it.title}" loading="lazy" />
            <span class="gallery-overlay" aria-hidden="true"></span>
            <span class="gallery-caption">${it.title}</span>
          </button>
        `
      )
      .join("");
  }

  // --------- Modal ----------
  const modal = $('[data-modal]');
  const modalClose = $('[data-modal-close]');
  const modalBody = $('[data-modal-body]');
  const modalCaption = $('[data-modal-caption]');

  const closeModal = () => {
    if (!modal) return;
    modal.setAttribute("hidden", "");
    modalBody.innerHTML = "";
    modalCaption.textContent = "";
    document.body.style.overflow = "";
  };

  const openModal = (idx) => {
    if (!modal || !galleryItems[idx]) return;
    const it = galleryItems[idx];
    modalBody.innerHTML = `<img src="${it.url}" alt="${it.title}" />`;
    modalCaption.textContent = it.title;
    modal.removeAttribute("hidden");
    document.body.style.overflow = "hidden";
  };

  if (modal) {
    modalClose?.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-gallery-open]");
    if (!btn) return;
    openModal(Number(btn.getAttribute("data-gallery-open")));
  });

  // --------- WhatsApp button ----------
  const whatsappBtn = $('[data-whatsapp]');
  if (whatsappBtn) {
    if (WHATSAPP_NUMBER && WHATSAPP_NUMBER.trim()) {
      const number = WHATSAPP_NUMBER.trim().replace(/\s+/g, "");
      whatsappBtn.addEventListener("click", () => {
        const message = encodeURIComponent("Hi! I’d like a customized trip itinerary across Karnataka. Please share your availability and package options.");
        window.open(`https://wa.me/${number}?text=${message}`, "_blank", "noopener");
      });
      whatsappBtn.style.display = "";
    } else {
      // If not configured, hide to avoid confusing users.
      whatsappBtn.style.display = "none";
    }
  }

  // --------- Contact form ----------
  const form = $("#contact-form");
  const statusEl = $("#form-status");
  const resetBtn = $("#reset-form");

  const sanitize = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

  if (form) {
    const buildMessage = ({ name, email, destination, message }) => {
      const lines = [
        "Hello Karnataka Travel & Tours,",
        "",
        "I’d like a quote / itinerary for:",
        `Name: ${sanitize(name) || "-"}`,
        `Contact: ${sanitize(email) || "-"}`,
        `Destination/Package: ${sanitize(destination) || "-"}`,
        "",
        "Trip details:",
        sanitize(message) || "-",
        "",
        "Preferred travel dates: (add dates here)",
        "",
        "Thanks!"
      ];
      return lines.join("\n");
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!statusEl) return;

      const payload = {
        name: $("#name")?.value ?? "",
        contact: $("#email")?.value ?? "",
        destination: $("#destination")?.value ?? "",
        message: $("#message")?.value ?? ""
      };

      const msg = buildMessage(payload);

      statusEl.textContent = "Sending your request…";

      // Primary: send to backend (stores to data/quotes.jsonl)
      fetch(`${API_BASE}/api/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.ok) throw new Error(data?.error || `Failed (${res.status})`);
          if (data?.email?.sent === true) {
            statusEl.textContent = "Request received! Email sent to your team.";
          } else if (data?.email?.sent === false && data?.email?.reason) {
            statusEl.textContent = `Request received! Saved, but email not sent (${data.email.reason}).`;
          } else {
            statusEl.textContent = "Request received! We’ll contact you soon.";
          }
          form.reset();
        })
        .catch(() => {
          // Fallback: mailto + copy
          navigator.clipboard?.writeText?.(msg).catch(() => {});
          if (CONTACT_EMAIL && CONTACT_EMAIL.includes("@")) {
            const subject = encodeURIComponent(`Karnataka Tour Enquiry: ${payload.destination || "Custom Trip"}`);
            window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${encodeURIComponent(msg)}`;
            statusEl.textContent = "Could not reach server. Opening your email client with the prepared message…";
            return;
          }
          statusEl.textContent = "Could not reach server. Message copied to clipboard.";
        });
    });

    resetBtn?.addEventListener("click", () => {
      form.reset();
      if (statusEl) statusEl.textContent = "";
    });
  }
})();

