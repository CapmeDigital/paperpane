// Paperpane: status and layout info for the popup.
// Counts which Gmail building blocks the styles find, and on request describes
// the page structure: tag names, classes, roles and data attribute names.
// It never includes text, addresses or other content from emails.
(() => {
  "use strict";
  const checks = [
    ["Mail list rows", "tr.zA"],
    ["Two-line rows", "tr.zA:has(> td.yX):has(> td.a4W):has(> td.xW)"],
    ["Date headers", "tr.zA[data-cl-first]"],
    ["Quick folders", "#cl-quick"],
    ["Icon strip on the right", "[data-cl-rail]"],
    ["Cards (list, mail, side)", "[data-cl-pane]"],
    ["Gmail background replaced", "[data-cl-page]"],
    ["Left navigation", ".aim .TO"],
    ["Compose button", ".T-I.T-I-KE.L3"],
    ["Search bar", "form[role=\"search\"]"],
    ["Open mail text", ".a3s"],
    ["Calendar side panel", "iframe[src*=\"calendar.google.com\"]"],
    ["Section headers", "[data-cl-section]"],
    ["Left rail tint", "[data-cl-tint]"],
    ["Toolbar hidden (nothing selected)", "html[data-cl-tbhide]"]
  ];

  function describe(el, depth, budget) {
    if (!el || budget.n <= 0) return null;
    budget.n--;
    const node = { t: el.tagName.toLowerCase() };
    const cls = typeof el.className === "string" ? el.className.trim() : "";
    if (cls) node.c = cls.split(/\s+/).slice(0, 6).join(" ");
    const role = el.getAttribute("role");
    if (role) node.r = role;
    const data = [...el.attributes].map((a) => a.name).filter((n) => n.startsWith("data-") && !n.startsWith("data-cl"));
    if (data.length) node.d = data.slice(0, 6);
    if (depth > 0 && el.children.length) {
      node.k = [...el.children].slice(0, 12).map((c) => describe(c, depth - 1, budget)).filter(Boolean);
    }
    return node;
  }

  function ancestors(el, max) {
    const out = [];
    for (let n = el; n && n !== document.body && out.length < max; n = n.parentElement) {
      const cs = getComputedStyle(n);
      out.push({
        t: n.tagName.toLowerCase(),
        c: typeof n.className === "string" ? n.className.trim().split(/\s+/).slice(0, 6).join(" ") : "",
        r: n.getAttribute("role") || undefined,
        w: Math.round(n.getBoundingClientRect().width),
        maxW: cs.maxWidth !== "none" ? cs.maxWidth : undefined
      });
    }
    return out;
  }

  // The new-message window: its containers and any part wider than it.
  function composeInfo() {
    const subject = document.querySelector('input[name="subjectbox"]');
    const dlg = subject && subject.closest('[role="dialog"]');
    if (!dlg) return null;
    const d = dlg.getBoundingClientRect();
    const wide = [...dlg.querySelectorAll("*")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && (r.right > d.right + 2 || r.left < d.left - 2 || r.bottom > d.bottom + 2);
    }).slice(0, 12).map((e) => {
      const r = e.getBoundingClientRect();
      return { t: e.tagName.toLowerCase(), c: String(e.className || "").slice(0, 80), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), pos: getComputedStyle(e).position };
    });
    return { box: [d.left, d.top, d.width, d.height].map(Math.round), ancestors: ancestors(dlg, 8), outside: wide, inner: describe(dlg, 4, { n: 60 }) };
  }

  function layout() {
    const row = document.querySelector("tr.zA");
    const body = document.querySelector(".a3s");
    const search = document.querySelector('form[role="search"]');
    const cells = row ? [...row.children].map((td) => {
      const r = td.getBoundingClientRect();
      return { c: typeof td.className === "string" ? td.className.trim() : "", x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), display: getComputedStyle(td).display };
    }) : null;
    const rowRect = row ? row.getBoundingClientRect() : null;
    const quick = ["#inbox", "#drafts", "#spam"].map((h) => {
      const link = document.querySelector(`a[href$="${h}"]:not(.cl-chip)`);
      return { hash: h, link: !!link, linkClass: link ? link.className : null, parents: link ? ancestors(link, 5) : null };
    });
    return {
      version: chrome.runtime.getManifest().version,
      panes: document.documentElement.getAttribute("data-cl-panes"),
      paneParts: [...document.querySelectorAll("[data-cl-pane]")].map((p) => ({ pane: p.getAttribute("data-cl-pane"), c: String(p.className || ""), w: Math.round(p.getBoundingClientRect().width) })),
      rowBox: rowRect ? { x: Math.round(rowRect.left), w: Math.round(rowRect.width), h: Math.round(rowRect.height) } : null,
      cells,
      quick,
      tableParents: row ? ancestors(row.parentElement, 6) : null,
      row: row ? describe(row, 6, { n: 140 }) : null,
      compose: composeInfo(),
      rowDisplay: row ? getComputedStyle(row).display : null,
      openMail: body ? ancestors(body, 14) : null,
      searchParent: search ? ancestors(search, 4) : null,
      toolbar: (() => {
        const tb = document.querySelector('[gh="mtb"]');
        if (!tb) return null;
        return { hidden: document.documentElement.hasAttribute("data-cl-tbhide"), parents: ancestors(tb, 5).map((a, i) => {
          let n = tb; for (let k = 0; k < i; k++) n = n.parentElement;
          return Object.assign(a, { h: Math.round(n.getBoundingClientRect().height), styleH: n.style.height || undefined });
        }) };
      })(),
      sections: [...document.querySelectorAll("[data-cl-section]")].slice(0, 3).map((e) => describe(e, 3, { n: 20 })),
      sectionParents: (() => { const h = document.querySelector("[data-cl-section]"); return h ? { self: ancestors(h, 6), siblings: [...h.parentElement.children].slice(0, 8).map((c) => describe(c, 2, { n: 12 })) } : null; })(),
      empty: [...document.querySelectorAll("[data-cl-empty]")].slice(0, 2).map((e) => ({ el: describe(e, 1, { n: 3 }), parents: ancestors(e, 5) })),
      tint: [...document.querySelectorAll("[data-cl-tint]")].slice(0, 3).map((e) => describe(e, 1, { n: 4 }))
    };
  }

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg) return;
    if (msg.type === "cl-status") {
      reply({
        on: document.documentElement.hasAttribute("data-cl-on"),
        items: checks.map(([label, sel]) => ({ label, count: document.querySelectorAll(sel).length }))
      });
    } else if (msg.type === "cl-layout") {
      reply(layout());
    }
  });
})();
