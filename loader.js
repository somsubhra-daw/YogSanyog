/**
 * YogSanyog Sanctuary Loader
 * Shows a mindful loading screen with rotating messages on every page load
 * and before navigating to external websites so users see it until loading completes.
 */
(() => {
  const loader = document.getElementById("page-loader");
  const messageEl = document.getElementById("loader-message");
  const subEl = document.getElementById("loader-subtext");

  if (!loader || !messageEl) return;

  const LOAD_MESSAGES = [
    "Inhale stillness, exhale distraction…",
    "Aligning breath, body, and intention…",
    "Opening your YogSanyog sanctuary…",
    "Stepping onto the mat with clarity…",
    "Ground your breath. Find your balance…",
    "Where classical lineage meets mindful movement…",
  ];

  const CONTEXT_MESSAGES = {
    cart: [
      "Preparing your YogSanyog Cart…",
      "Gathering your selected courses…",
    ],
    shop: [
      "Opening YogSanyog Courses…",
      "Curating your learning pathways…",
    ],
    dashboard: [
      "Entering My Dashboard…",
      "Syncing your personal practice space…",
    ],
    whatsapp: [
      "Connecting you on WhatsApp…",
      "Opening direct YogSanyog support…",
    ],
    default: [
      "Connecting to YogSanyog…",
      "Preparing your next destination…",
    ],
  };

  let hideTimer = null;
  let rotateTimer = null;

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function showLoader(primaryText, subText) {
    window.clearTimeout(hideTimer);
    window.clearInterval(rotateTimer);

    messageEl.textContent = primaryText || pickRandom(LOAD_MESSAGES);
    if (subEl) {
      subEl.textContent = subText || "Please wait a moment";
    }

    loader.classList.remove("is-hidden");
    loader.classList.add("is-active");
    loader.setAttribute("aria-hidden", "false");
    document.body.classList.add("loader-lock");
  }

  function hideLoader() {
    window.clearTimeout(hideTimer);
    window.clearInterval(rotateTimer);
    loader.classList.remove("is-active");
    loader.classList.add("is-hidden");
    loader.setAttribute("aria-hidden", "true");
    document.body.classList.remove("loader-lock");
  }

  // Initial load sequence with cool message
  showLoader(pickRandom(LOAD_MESSAGES), "Preparing your experience");

  const startTime = performance.now();
  const MIN_INITIAL_MS = 950;

  function dismissWhenReady() {
    const elapsed = performance.now() - startTime;
    const wait = Math.max(0, MIN_INITIAL_MS - elapsed);
    hideTimer = window.setTimeout(hideLoader, wait);
  }

  if (document.readyState === "complete") {
    dismissWhenReady();
  } else {
    window.addEventListener("load", dismissWhenReady, { once: true });
    // Failsafe so slow external fonts never trap the user
    window.setTimeout(hideLoader, 2400);
  }

  // Reset loader if user returns via browser Back/Forward cache (bfcache)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      hideLoader();
    }
  });

  // Intercept external website links to show loading screen before & during external load
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link) return;

    // Respect modifier keys, downloads, hash links, and phone tel: links
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      link.hasAttribute("download")
    ) {
      return;
    }

    const rawHref = link.getAttribute("href") || "";
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("tel:") || rawHref.startsWith("mailto:")) {
      return;
    }

    let targetUrl;
    try {
      targetUrl = new URL(link.href, window.location.href);
    } catch {
      return;
    }

    const isExternal = targetUrl.origin !== window.location.origin && /^https?:$/.test(targetUrl.protocol);
    if (!isExternal) return;

    event.preventDefault();

    // Close mobile drawer if open
    const navToggle = document.getElementById("nav-toggle");
    if (navToggle) navToggle.checked = false;

    const hrefLower = targetUrl.href.toLowerCase();
    let group = CONTEXT_MESSAGES.default;
    let subLabel = "Loading YogSanyog…";

    if (hrefLower.includes("/cart")) {
      group = CONTEXT_MESSAGES.cart;
      subLabel = "Taking you to your Cart";
    } else if (hrefLower.includes("/shop")) {
      group = CONTEXT_MESSAGES.shop;
      subLabel = "Taking you to Courses";
    } else if (hrefLower.includes("/dashboard") || targetUrl.pathname === "/") {
      group = CONTEXT_MESSAGES.dashboard;
      subLabel = "Taking you to your Dashboard";
    } else if (hrefLower.includes("wa.me")) {
      group = CONTEXT_MESSAGES.whatsapp;
      subLabel = "Opening WhatsApp chat";
    }

    showLoader(pickRandom(group), subLabel);

    // Cycle cool message if external host takes longer to respond
    rotateTimer = window.setInterval(() => {
      messageEl.textContent = pickRandom(LOAD_MESSAGES);
    }, 1800);

    // Navigate after brief visible transition; loader stays on screen until external site finishes loading
    window.setTimeout(() => {
      window.location.href = targetUrl.href;
    }, 520);
  });
})();
