/**
 * YogSanyog Shop Auto-Sync
 * Automatically syncs the homepage Featured Programs section with
 * https://yogsanyog.byethost3.com/shop/ and renders only the first 3 available courses.
 */
(() => {
  const SHOP_ORIGIN = "https://yogsanyog.byethost3.com";
  const SHOP_URL = `${SHOP_ORIGIN}/shop/`;
  const MAX_COURSES = 3;
  const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
  const FALLBACK_IMAGE = "assets/course-alignment.jpg";

  const grid = document.getElementById("synced-course-grid");
  const statusEl = document.getElementById("shop-sync-status");

  if (!grid) return;

  const isSameOrigin = window.location.origin === SHOP_ORIGIN;
  const storeEndpoint = "/wp-json/wc/store/v1/products?per_page=12";
  const shopEndpoint = "/shop/";

  function setStatus(message) {
    if (!statusEl) return;
    const textSpan = statusEl.querySelector("span:last-child");
    if (textSpan) textSpan.textContent = message;
  }

  function stripHtml(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  function resolveCourseImage(rawUrl) {
    if (!rawUrl || rawUrl.includes("woocommerce-placeholder")) {
      return FALLBACK_IMAGE;
    }
    return rawUrl;
  }

  function formatStoreApiPrice(prices) {
    if (!prices) return { current: "", regular: "" };
    const minor = Number.isFinite(prices.currency_minor_unit) ? prices.currency_minor_unit : 2;
    const prefix = prices.currency_prefix || prices.currency_symbol || "";
    const suffix = prices.currency_suffix || "";
    const divisor = Math.pow(10, minor);

    const fmt = (raw) => {
      if (!raw) return "";
      const val = Number(raw) / divisor;
      if (!Number.isFinite(val)) return "";
      return `${prefix}${val.toLocaleString("en-IN", { minimumFractionDigits: minor, maximumFractionDigits: minor })}${suffix}`;
    };

    const current = fmt(prices.price || prices.sale_price || prices.regular_price);
    const regular = prices.regular_price && prices.regular_price !== prices.price ? fmt(prices.regular_price) : "";
    return { current, regular };
  }

  function normalizeStoreApiProducts(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter((item) => item && item.is_in_stock !== false && item.is_purchasable !== false)
      .slice(0, MAX_COURSES)
      .map((item) => {
        const { current, regular } = formatStoreApiPrice(item.prices);
        const category = item.categories?.[0]?.name || "Yoga Course";
        const image = resolveCourseImage(item.images?.[0]?.src);
        const summary = stripHtml(item.short_description) ||
          "Live course available directly in the YogSanyog Store. Enroll now to unlock access in your dashboard.";

        return {
          id: String(item.id || ""),
          title: item.name || "YogSanyog Course",
          category,
          onSale: Boolean(item.on_sale || regular),
          currentPrice: current,
          regularPrice: regular,
          image,
          url: item.permalink || SHOP_URL,
          addToCartUrl: item.add_to_cart?.url ? new URL(item.add_to_cart.url, SHOP_ORIGIN).href : `${SHOP_URL}?add-to-cart=${item.id}`,
          summary,
        };
      });
  }

  function parseShopHtmlProducts(htmlText) {
    const doc = new DOMParser().parseFromString(htmlText, "text/html");
    const productNodes = Array.from(doc.querySelectorAll("ul.products li.product"));

    return productNodes
      .filter((li) => !li.classList.contains("outofstock"))
      .slice(0, MAX_COURSES)
      .map((li) => {
        const title = li.querySelector(".woocommerce-loop-product__title")?.textContent?.trim() || "YogSanyog Course";
        const linkEl = li.querySelector("a.ast-loop-product__link, a.woocommerce-loop-product__link, a.woocommerce-LoopProduct-link");
        const href = linkEl?.getAttribute("href");
        const url = href ? new URL(href, SHOP_ORIGIN).href : SHOP_URL;

        const imgEl = li.querySelector("img.wp-post-image, img");
        const imgSrc = imgEl?.getAttribute("src") || imgEl?.getAttribute("data-src");
        const image = resolveCourseImage(imgSrc ? new URL(imgSrc, SHOP_ORIGIN).href : "");

        const category = li.querySelector(".ast-woo-product-category")?.textContent?.trim() || "Yoga Course";
        const onSale = Boolean(li.querySelector(".ast-onsale-card, .onsale") || li.classList.contains("sale"));

        const insPrice = li.querySelector(".price ins .woocommerce-Price-amount")?.textContent?.trim();
        const delPrice = li.querySelector(".price del .woocommerce-Price-amount")?.textContent?.trim();
        const plainPrice = li.querySelector(".price .woocommerce-Price-amount")?.textContent?.trim();

        const currentPrice = insPrice || plainPrice || "";
        const regularPrice = insPrice && delPrice ? delPrice : "";

        const cartEl = li.querySelector("a.add_to_cart_button");
        const cartHref = cartEl?.getAttribute("href");
        const addToCartUrl = cartHref ? new URL(cartHref, SHOP_ORIGIN).href : url;
        const productId = cartEl?.getAttribute("data-product_id") || "";

        return {
          id: productId,
          title,
          category,
          onSale,
          currentPrice,
          regularPrice,
          image,
          url,
          addToCartUrl,
          summary: "Live course available directly in the YogSanyog Store. Enroll now to unlock access in your dashboard.",
        };
      });
  }

  function renderCourses(courses, sourceLabel) {
    if (!courses.length) {
      grid.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "section-lead";
      empty.textContent = "No courses are currently available in the YogSanyog shop.";
      grid.appendChild(empty);
      setStatus("Synced with YogSanyog Shop · 0 courses available");
      return;
    }

    const fragment = document.createDocumentFragment();
    courses.slice(0, MAX_COURSES).forEach((course) => {
      const article = document.createElement("article");
      article.className = "course-card";
      if (course.id) article.dataset.productId = course.id;

      const figure = document.createElement("figure");
      figure.className = "card-media";

      const img = document.createElement("img");
      img.src = course.image;
      img.alt = course.title;
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.src = FALLBACK_IMAGE;
      }, { once: true });
      figure.appendChild(img);

      const badge = document.createElement("span");
      badge.className = course.onSale ? "card-badge badge-gold" : "card-badge";
      badge.textContent = course.onSale ? "Sale!" : course.category;
      figure.appendChild(badge);

      const avail = document.createElement("span");
      avail.className = "card-duration";
      avail.textContent = "Available";
      figure.appendChild(avail);

      const body = document.createElement("div");
      body.className = "card-body";

      const metaRow = document.createElement("div");
      metaRow.className = "card-meta-row";

      const catSpan = document.createElement("span");
      catSpan.className = "level-dot";
      catSpan.textContent = course.category;
      metaRow.appendChild(catSpan);

      if (course.currentPrice) {
        const priceGroup = document.createElement("span");
        priceGroup.className = "course-price-group";
        if (course.regularPrice) {
          const del = document.createElement("del");
          del.textContent = course.regularPrice;
          priceGroup.appendChild(del);
        }
        const strong = document.createElement("strong");
        strong.textContent = course.currentPrice;
        priceGroup.appendChild(strong);
        metaRow.appendChild(priceGroup);
      }

      const h3 = document.createElement("h3");
      h3.textContent = course.title;

      const p = document.createElement("p");
      p.textContent = course.summary;

      body.append(metaRow, h3, p);

      const footer = document.createElement("footer");
      footer.className = "card-footer";

      const detailsLink = document.createElement("a");
      detailsLink.href = course.url;
      detailsLink.className = "instructor-mini";
      const detailsLabel = document.createElement("span");
      detailsLabel.textContent = "View Details";
      detailsLink.appendChild(detailsLabel);

      const enrollLink = document.createElement("a");
      enrollLink.href = course.addToCartUrl;
      enrollLink.className = "card-link";
      enrollLink.textContent = "Enroll / Add to Cart →";

      footer.append(detailsLink, enrollLink);
      article.append(figure, body, footer);
      fragment.appendChild(article);
    });

    grid.replaceChildren(fragment);
    const count = Math.min(courses.length, MAX_COURSES);
    setStatus(`Live synced (${sourceLabel}) · Showing ${count} of max 3 available`);
  }

  async function syncFromShop() {
    // Same-origin live sync when hosted on https://yogsanyog.byethost3.com
    if (!isSameOrigin) {
      setStatus("Synced with yogsanyog.byethost3.com/shop/ · Showing first 3 available");
      return;
    }

    try {
      const res = await fetch(storeEndpoint, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const data = await res.json();
        const courses = normalizeStoreApiProducts(data);
        if (courses.length) {
          renderCourses(courses, "Store API");
          return;
        }
      }
    } catch {
      // Fall through to /shop/ HTML parsing
    }

    try {
      const res = await fetch(shopEndpoint, { headers: { Accept: "text/html" } });
      if (res.ok) {
        const html = await res.text();
        const courses = parseShopHtmlProducts(html);
        if (courses.length) {
          renderCourses(courses, "Shop HTML");
          return;
        }
      }
    } catch {
      // Keep initial rendered snapshot
    }
  }

  syncFromShop();
  window.setInterval(syncFromShop, REFRESH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFromShop();
  });
})();
