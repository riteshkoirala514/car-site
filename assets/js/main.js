/* AURELIA Modena — interactions, drawer, page transitions */

(function () {
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isFinePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Page → preview image map (used by drawer hover preview)
  const PAGE_IMAGES = {
    "index.html":     "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=80",
    "aurelia-s1.html":"https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1400&q=80",
    "coupe.html":     "https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1400&q=80",
    "restomod.html":  "https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=1400&q=80",
    "defender.html":  "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1400&q=80",
    "motorbikes.html":"https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=1400&q=80",
    "company.html":   "https://images.unsplash.com/photo-1486006920555-c77dcf18193c?auto=format&fit=crop&w=1400&q=80",
    "studios.html":   "https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?auto=format&fit=crop&w=1400&q=80",
    "contact.html":   "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1400&q=80"
  };

  /* ----------------------------------------------------------
     CURTAIN — page enter / leave transition

     The curtain only animates between pages (link click → next page).
     On a fresh first visit (typed URL, refresh, external referrer) the
     page just appears with the hero clip-reveal + word stagger, no curtain.

     Detection: when the click handler navigates, it sets a sessionStorage
     flag. On the next page, we read & consume that flag to decide whether
     to play the entrance animation.
  ---------------------------------------------------------- */
  const NAV_FLAG = "aurelia-nav";
  const navigated = sessionStorage.getItem(NAV_FLAG) === "1";
  sessionStorage.removeItem(NAV_FLAG); // consume immediately

  function ensureCurtain() {
    let c = $(".curtain");
    if (c) return c;
    c = document.createElement("div");
    // If user arrived via a link click on the previous page, start in the
    // covered state so there's no flash before we slide it off. Otherwise
    // start in the default below-screen position (invisible).
    c.className = navigated ? "curtain is-cover no-trans" : "curtain";
    c.innerHTML = `<span class="curtain-mark">AURELIA<span>·</span>MODENA</span>`;
    if (document.body) {
      document.body.insertBefore(c, document.body.firstChild);
    }
    return c;
  }

  // Inject IMMEDIATELY so a navigated-to page is covered before first paint.
  ensureCurtain();

  function entrance() {
    const c = ensureCurtain();

    // First visit (or refresh / external referrer) — no curtain animation.
    if (!navigated || reduceMotion) {
      c.classList.add("no-trans");
      c.classList.remove("is-cover", "is-above");
      c.getBoundingClientRect();
      c.classList.remove("no-trans");
      // Trigger hero clip-reveal + word stagger right away.
      requestAnimationFrame(() => {
        setTimeout(() => document.body.classList.add("has-revealed"), 60);
      });
      return;
    }

    // Internal navigation — animate the curtain off the top.
    c.classList.add("no-trans", "is-cover");
    c.classList.remove("is-above");
    c.getBoundingClientRect();
    c.classList.remove("no-trans");

    requestAnimationFrame(() => {
      setTimeout(() => {
        c.classList.add("is-above");
        c.classList.remove("is-cover");
      }, 100);
    });

    setTimeout(() => document.body.classList.add("has-revealed"), 260);

    // Snap the curtain back to its parking position WITHOUT animating —
    // prevents a second visible pass through the viewport.
    setTimeout(() => {
      c.classList.add("no-trans");
      c.classList.remove("is-above");
      c.getBoundingClientRect();
      c.classList.remove("no-trans");
    }, 1080);
  }

  function isInternalLink(a) {
    if (!a) return false;
    const href = a.getAttribute("href");
    if (!href) return false;
    if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return false;
    if (a.target === "_blank") return false;
    if (a.hasAttribute("data-no-transition")) return false;
    if (a.hasAttribute("data-lightbox")) return false;
    try {
      const url = new URL(href, location.href);
      if (url.host !== location.host) return false;
      // Same page (e.g., the active page link)
      if (url.pathname === location.pathname && url.search === location.search) return false;
      return true;
    } catch (e) { return false; }
  }

  function attachTransitions() {
    document.addEventListener("click", e => {
      const a = e.target.closest("a");
      if (!isInternalLink(a)) return;
      e.preventDefault();
      const href = a.getAttribute("href");
      const c = ensureCurtain();
      // close drawer first if open
      document.body.classList.remove("menu-open");
      c.classList.remove("is-above");
      c.classList.add("is-cover");
      // mark as in-app navigation so the next page plays its entrance
      try { sessionStorage.setItem(NAV_FLAG, "1"); } catch (e) {}
      const wait = reduceMotion ? 0 : 700;
      setTimeout(() => { window.location.href = href; }, wait);
    });

    // bfcache: when user hits back, ensure curtain isn't stuck
    window.addEventListener("pageshow", e => {
      if (e.persisted) {
        const c = ensureCurtain();
        c.classList.remove("is-cover", "is-above", "no-trans");
        document.body.classList.add("has-revealed");
      }
    });
  }

  /* ----------------------------------------------------------
     BRAND — inject expanded monogram + wordmark markup
  ---------------------------------------------------------- */
  function buildBrand() {
    $$(".brand").forEach(b => {
      if (b.dataset.built === "1") return;
      b.dataset.built = "1";
      b.innerHTML = `AURELIA<span>·</span>MODENA`;
    });
  }

  /* ----------------------------------------------------------
     DRAWER — rebuild with rich layout + image preview
  ---------------------------------------------------------- */
  function buildDrawer() {
    const drawer = $(".drawer");
    if (!drawer) return;

    // capture existing links
    const items = $$("a", drawer).map(a => ({
      href: a.getAttribute("href"),
      text: a.textContent.trim()
    }));

    const here = (location.pathname.split("/").pop() || "index.html");
    const initialImg = PAGE_IMAGES[here] || PAGE_IMAGES["index.html"];

    drawer.innerHTML = `
      <div class="drawer-grid">
        <div class="drawer-list">
          <p class="eyebrow">Menu · Modena</p>
          <ol>
            ${items.map((l, i) => `
              <li>
                <a href="${l.href}" data-image="${PAGE_IMAGES[l.href] || initialImg}" data-label="${l.text}">
                  <span class="num">${String(i + 1).padStart(2, "0")}</span>
                  <span class="ttl">${l.text}</span>
                </a>
              </li>
            `).join("")}
          </ol>
          <div class="drawer-foot">
            <div>
              Atelier · Modena<br/>
              +39 059 000 4747<br/>
              atelier@aurelia-modena.example
            </div>
            <div>
              Follow
              <div class="socials" style="margin-top:8px;">
                <a href="#" aria-label="Instagram">IG</a>
                <a href="#" aria-label="Facebook">FB</a>
                <a href="#" aria-label="YouTube">YT</a>
                <a href="#" aria-label="LinkedIn">IN</a>
              </div>
            </div>
          </div>
        </div>
        <div class="drawer-media">
          <img src="${initialImg}" alt="" />
          <span class="preview-label">Aurelia Modena · Italia</span>
        </div>
      </div>
    `;

    const previewImg = $(".drawer-media img", drawer);
    const previewLbl = $(".drawer-media .preview-label", drawer);
    $$(".drawer-list a", drawer).forEach(a => {
      a.addEventListener("mouseenter", () => {
        const src = a.getAttribute("data-image");
        const lbl = a.getAttribute("data-label");
        if (src && previewImg && previewImg.src !== src) {
          previewImg.style.opacity = "0";
          setTimeout(() => {
            previewImg.src = src;
            previewImg.onload = () => { previewImg.style.opacity = "1"; };
            previewImg.style.opacity = "1";
          }, 150);
        }
        if (lbl && previewLbl) previewLbl.textContent = lbl;
      });
    });

    // mark active item
    $$(".drawer-list a", drawer).forEach(a => {
      const last = (a.getAttribute("href") || "").split("/").pop();
      if (last === here) a.style.color = "var(--accent)";
    });
  }

  function attachMenu() {
    const toggle = $(".menu-toggle");
    if (toggle) {
      toggle.addEventListener("click", () => {
        document.body.classList.toggle("menu-open");
      });
    }
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") document.body.classList.remove("menu-open");
    });
  }

  /* ----------------------------------------------------------
     HEADER scroll state — also tracks "past hero" so the brand
     and menu-toggle can flip from light-on-image to dark-on-white
  ---------------------------------------------------------- */
  function attachHeaderScroll() {
    const header = $(".site-header");
    if (!header) return;
    const hero = $(".hero, .detail-hero");
    if (!hero) {
      // Page has no hero — header sits over white content from the top
      document.body.classList.add("no-hero");
    }
    let lastPast = null;
    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle("scrolled", y > 30);
      if (hero) {
        const threshold = hero.offsetHeight - 80;
        const past = y > threshold;
        if (past !== lastPast) {
          document.body.classList.toggle("scrolled-past-hero", past);
          lastPast = past;
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
  }

  /* ----------------------------------------------------------
     REVEAL on scroll
  ---------------------------------------------------------- */
  function attachReveal() {
    const els = $$(".reveal");
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach(el => io.observe(el));
  }

  /* ----------------------------------------------------------
     SPLIT WORDS (hero h1 stagger)
  ---------------------------------------------------------- */
  function splitWords(el) {
    if (!el || el.dataset.split) return;
    el.dataset.split = "1";
    const textNodes = [];
    (function walk(n) {
      if (n.nodeType === 3) { textNodes.push(n); return; }
      if (n.nodeType === 1) Array.from(n.childNodes).forEach(walk);
    })(el);
    textNodes.forEach(t => {
      if (!t.textContent.trim()) return;
      const parts = t.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach(p => {
        if (!p) return;
        if (/^\s+$/.test(p)) {
          frag.appendChild(document.createTextNode(p));
        } else {
          const outer = document.createElement("span"); outer.className = "word";
          const inner = document.createElement("span"); inner.className = "inner";
          inner.textContent = p;
          outer.appendChild(inner);
          frag.appendChild(outer);
        }
      });
      t.parentNode.replaceChild(frag, t);
    });
  }

  function attachWordSplit() {
    $$(".hero h1, .detail-hero h1").forEach(splitWords);
  }

  /* ----------------------------------------------------------
     MAGNETIC buttons
  ---------------------------------------------------------- */
  function attachMagnetics() {
    if (!isFinePointer || reduceMotion) return;
    $$(".btn").forEach(btn => {
      btn.addEventListener("mousemove", e => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const y = (e.clientY - (r.top + r.height / 2)) * 0.35;
        btn.style.transform = `translate(${x}px, ${y}px)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
      });
    });
  }

  /* ----------------------------------------------------------
     PARALLAX on hero
  ---------------------------------------------------------- */
  function attachParallax() {
    if (reduceMotion) return;
    const heroes = $$(".hero-media");
    if (!heroes.length) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        heroes.forEach(el => {
          el.style.translate = `0 ${y * 0.25}px`;
        });
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ----------------------------------------------------------
     CUSTOM cursor
  ---------------------------------------------------------- */
  function attachCursor() {
    if (!isFinePointer || reduceMotion) return;
    const dot = document.createElement("div");
    dot.className = "cursor-dot";
    const ring = document.createElement("div");
    ring.className = "cursor-ring";
    document.body.appendChild(dot);
    document.body.appendChild(ring);

    let mx = -100, my = -100, rx = -100, ry = -100;
    document.addEventListener("mousemove", e => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    });
    function loop() {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(loop);
    }
    loop();

    const expandSel = "a, button, .project, .card, .studio-card, .gallery a, [data-lightbox]";
    document.addEventListener("mouseover", e => {
      if (e.target.closest(expandSel)) ring.classList.add("expand");
    });
    document.addEventListener("mouseout", e => {
      if (e.target.closest(expandSel)) ring.classList.remove("expand");
    });

    document.addEventListener("mouseleave", () => {
      dot.style.opacity = "0"; ring.style.opacity = "0";
    });
    document.addEventListener("mouseenter", () => {
      dot.style.opacity = "1"; ring.style.opacity = "1";
    });
  }

  /* ----------------------------------------------------------
     SECTION-BASED URL HASH
     As the user scrolls, the URL hash updates to reflect the
     section currently in the middle of the viewport. Uses
     history.replaceState so it doesn't pollute history.
  ---------------------------------------------------------- */
  function attachSectionUrl() {
    const targets = $$("section[id], article[id], div[data-anchor]");
    if (!targets.length) return;

    let initialised = false;
    setTimeout(() => { initialised = true; }, 800);

    let current = "";
    const io = new IntersectionObserver(entries => {
      // Pick the entry whose ratio is highest among those intersecting
      let best = null;
      entries.forEach(e => {
        if (e.isIntersecting) {
          if (!best || e.intersectionRatio > best.intersectionRatio) best = e;
        }
      });
      if (!best || !initialised) return;
      const id = best.target.id || best.target.getAttribute("data-anchor");
      if (!id || id === current) return;
      current = id;
      try { history.replaceState(null, "", "#" + id); } catch (e) {}
    }, {
      // Trigger when a section is in the middle 30% of the viewport
      rootMargin: "-35% 0px -55% 0px",
      threshold: [0, 0.25, 0.5, 0.75, 1]
    });
    targets.forEach(t => io.observe(t));

    // If the page loaded with a hash, scroll to it after layout settles
    if (location.hash && location.hash.length > 1) {
      const target = document.querySelector(location.hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
      }
    }
  }

  /* ----------------------------------------------------------
     LIGHTBOX
  ---------------------------------------------------------- */
  function attachLightbox() {
    const lb = $("#lightbox");
    if (!lb) return;
    const lbImg = $("#lightbox-img");
    $$("[data-lightbox]").forEach(a => {
      a.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        lbImg.src = a.getAttribute("href");
        lb.classList.add("open");
      });
    });
    lb.addEventListener("click", e => {
      if (e.target === lb || e.target.classList.contains("lightbox-close")) {
        lb.classList.remove("open");
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") lb.classList.remove("open");
    });
  }

  /* ----------------------------------------------------------
     CONTACT form
  ---------------------------------------------------------- */
  function attachContact() {
    const form = $("#contact-form");
    if (!form) return;
    const fb = $(".form-feedback", form);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (!data.email || !data.firstname || !data.lastname) {
        if (fb) { fb.textContent = "Please complete the required fields."; fb.style.color = "var(--danger)"; }
        return;
      }
      if (fb) {
        fb.style.color = "var(--accent)";
        fb.textContent = "Thank you. Our atelier will respond within 48 hours.";
      }
      form.reset();
    });
  }

  /* ----------------------------------------------------------
     BOOT
  ---------------------------------------------------------- */
  // Run word-split before entrance so words start hidden under their masks
  attachWordSplit();
  ensureCurtain();

  document.addEventListener("DOMContentLoaded", () => {
    buildBrand();
    buildDrawer();
    attachMenu();
    attachHeaderScroll();
    attachReveal();
    attachMagnetics();
    attachParallax();
    attachCursor();
    attachLightbox();
    attachContact();
    attachSectionUrl();
    attachTransitions();
    entrance();
  });
})();
