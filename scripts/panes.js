// Clean Light for Gmail: three separate cards (mail list, open mail, side panel).
// Finds Gmail's panes by their position on the page and marks them with
// data attributes; CSS draws the cards. Uses sizes and positions only.
(() => {
  "use strict";

  const rect = (el) => el.getBoundingClientRect();
  const visible = (el) => { const r = rect(el); return r.width > 0 && r.height > 0; };
  const mark = (el, value) => { if (el && el.getAttribute("data-cl-pane") !== value) el.setAttribute("data-cl-pane", value); };
  const clear = (el) => { if (el && !el.hasAttribute("data-cl-clear")) el.setAttribute("data-cl-clear", ""); };

  // Make every painted container between a pane and <body> transparent, so the
  // grey page background shows between the cards.
  function clearUp(from) {
    for (let n = from.parentElement; n && n !== document.body; n = n.parentElement) {
      if (n.matches("header, [role='banner'], [role='navigation']")) break;
      clear(n);
    }
  }

  // Walk up from the first mail row until an ancestor has a wide sibling on
  // its right: that ancestor is the list pane, the sibling the open-mail pane.
  function findSplit(row) {
    for (let a = row; a && a.parentElement && a !== document.body; a = a.parentElement) {
      const p = a.parentElement;
      const ra = rect(a);
      if (ra.width < 150) continue;
      let best = null;
      for (const c of p.children) {
        if (c === a || !visible(c)) continue;
        const rc = rect(c);
        const overlaps = rc.top < ra.bottom && rc.bottom > ra.top;
        if (overlaps && rc.left >= ra.right - 4 && rc.width > 240) {
          if (!best || rc.width > rect(best).width) best = c;
        }
      }
      if (best) return { list: a, read: best, split: p };
    }
    return null;
  }

  // The side panel card: the widest ancestor of the Calendar frame that is
  // still about as wide as the frame (so the icon strip stays outside).
  function findSide() {
    const frame = document.querySelector('iframe[src*="calendar.google.com"]');
    if (!frame || !visible(frame)) return null;
    const fw = rect(frame).width;
    let side = frame;
    for (let n = frame.parentElement; n && n !== document.body; n = n.parentElement) {
      if (rect(n).width > fw + 24) break;
      side = n;
    }
    return side;
  }

  // Gmail paints its page colour (#f8fafd, older #f6f8fc) on wrapper elements.
  // Every large one outside the cards gets the extension's page colour.
  const GMAIL_PAGE = new Set(["rgb(248, 250, 253)", "rgb(246, 248, 252)", "rgb(242, 246, 252)"]);
  function repaintPage() {
    const starts = [
      document.querySelector("header, [role='banner']"),
      document.querySelector("[role='navigation']"),
      document.querySelector("[role='main']"),
      document.querySelector('form[role="search"]'),
      document.querySelector("[data-cl-pane='side']")
    ].filter(Boolean);
    const seen = new Set();
    const consider = (el) => {
      if (!el || seen.has(el) || el.hasAttribute("data-cl-page") || el.closest("[data-cl-pane]")) return;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < 200 || r.height < 40) return;
      if (GMAIL_PAGE.has(getComputedStyle(el).backgroundColor)) el.setAttribute("data-cl-page", "");
    };
    for (const start of starts) {
      for (let n = start; n && n !== document.documentElement; n = n.parentElement) {
        consider(n);
        if (n.parentElement) for (const sib of n.parentElement.children) consider(sib);
      }
    }
    for (const el of document.body.querySelectorAll(":scope > *, :scope > * > *, :scope > * > * > *")) consider(el);
  }

  // Gmail's action toolbar (select, archive, delete ...) sits above the panes.
  // Give it the top of the cards: white pieces exactly above the list card and
  // the open-mail card, joined to them, so the toolbar reads as part of them.
  function findToolbar(list, read) {
    let tb = document.querySelector('[gh="mtb"]');
    if (!tb) {
      const box = [...document.querySelectorAll("[role='checkbox']")].find((c) => !c.closest("tr") && visible(c) && rect(c).bottom <= rect(list).top + 4);
      if (!box) return null;
      const want = (read ? rect(read).right : rect(list).right) - rect(list).left;
      tb = box;
      while (tb.parentElement && rect(tb).width < want * 0.9) tb = tb.parentElement;
    }
    return tb && visible(tb) ? tb : null;
  }
  function placeToolbar(list, read, side) {
    const tb = findToolbar(list, read);
    for (const old of document.querySelectorAll("[data-cl-toolbar]")) if (old !== tb) old.removeAttribute("data-cl-toolbar");
    if (!tb) { document.documentElement.removeAttribute("data-cl-joined"); return; }
    const t = rect(tb), l = rect(list);
    const gap = Math.max(0, Math.round(l.top - t.bottom));
    if (l.top - t.bottom > 40) { document.documentElement.removeAttribute("data-cl-joined"); return; }
    if (!tb.hasAttribute("data-cl-toolbar")) tb.setAttribute("data-cl-toolbar", "");
    const set = (k, v) => { const val = v + "px"; if (tb.style.getPropertyValue(k) !== val) tb.style.setProperty(k, val); };
    set("--cl-l1", Math.round(l.left - t.left));
    set("--cl-w1", Math.round(l.width - (read ? 5 : 10)));
    if (read) {
      const r = rect(read);
      set("--cl-l2", Math.round(r.left - t.left + 5));
      set("--cl-w2", Math.round(r.width - 10));
    } else {
      set("--cl-l2", 0); set("--cl-w2", 0);
    }
    set("--cl-gap", gap);
    // Reach up to the top of the side panel card, so all cards start together.
    set("--cl-up", side ? Math.max(0, Math.round(t.top - rect(side).top)) : 0);
    document.documentElement.setAttribute("data-cl-joined", "");
  }

  // The narrow icon strip right of the side panel (Calendar, Keep, Tasks ...)
  // loses its background, so the icons sit directly on the page colour.
  function findRail(side) {
    const sr = rect(side);
    for (let a = side; a && a.parentElement && a !== document.body; a = a.parentElement) {
      for (const c of a.parentElement.children) {
        if (c === a || !visible(c)) continue;
        const r = rect(c);
        if (r.left >= sr.right - 6 && r.width < 100 && r.height > 300) return c;
      }
    }
    return null;
  }
  function clearRail(side) {
    const rail = side ? findRail(side) : null;
    if (!rail) return;
    if (!rail.hasAttribute("data-cl-rail")) rail.setAttribute("data-cl-rail", "");
    clearUp(rail);
  }

  // All cards end at the same height: the lowest common bottom edge.
  function alignBottoms(panes) {
    if (!panes.length) return;
    const bottom = Math.min(...panes.map((p) => rect(p).bottom));
    for (const p of panes) {
      const cut = Math.round(rect(p).bottom - bottom + 6) + "px";
      if (p.style.getPropertyValue("--cl-cut") !== cut) p.style.setProperty("--cl-cut", cut);
    }
  }

  let found = { split: false, side: false };
  let scheduled = false;
  function update() {
    scheduled = false;
    // Anchor in the list column: a mail row, or for an empty folder (Drafts,
    // Spam) the list's own containers.
    const anchor = [...document.querySelectorAll("tr.zA")].find(visible) ||
      [...document.querySelectorAll('[role="main"] [role="tabpanel"], [role="main"] .ae4, [role="main"] .Cp, [role="main"] .Zs')].find(visible);
    const main = document.querySelector('div[role="main"]');
    const split = anchor ? findSplit(anchor) : null;
    // Forget marks from an earlier layout (e.g. after switching folders).
    const keep = new Set([split && split.list, split && split.read]);
    for (const el of document.querySelectorAll('[data-cl-pane="list"], [data-cl-pane="read"]')) {
      if (!keep.has(el) && !(!split && el === main)) el.removeAttribute("data-cl-pane");
    }
    if (split) {
      mark(split.list, "list");
      mark(split.read, "read");
      for (const c of split.split.children) {
        if (c !== split.list && c !== split.read) clear(c);
      }
      clearUp(split.list);
    } else if (main && visible(main)) {
      mark(main, "list");
      clearUp(main);
    }
    const side = findSide();
    if (side) { mark(side, "side"); clearUp(side); clearRail(side); }
    if (split) placeToolbar(split.list, split.read, side);
    else if (main && visible(main)) placeToolbar(main, null, side);
    alignBottoms([split ? split.list : main, split ? split.read : null, side].filter(Boolean));
    found = { split: !!split, side: !!side };
    repaintPage();
    document.documentElement.setAttribute("data-cl-panes", (split ? "split" : "single") + (side ? " side" : ""));
  }
  // Lay out on the next frame (at most every 80 ms), so the cards are in place
  // while Gmail is still loading instead of jumping a moment later.
  let last = 0;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    const wait = Math.max(0, 80 - (performance.now() - last));
    setTimeout(() => requestAnimationFrame(() => { last = performance.now(); update(); }), wait);
  }
  for (const t of [0, 150, 400, 900, 1800, 3500]) setTimeout(schedule, t);

  // Remember which mail was opened from the list, to highlight its row.
  document.addEventListener("click", (e) => {
    const row = e.target.closest && e.target.closest("tr.zA");
    if (!row || e.target.closest("td.oZ-x3, td.apU, td.bq4")) return;
    for (const r of document.querySelectorAll("tr.zA[data-cl-open]")) if (r !== row) r.removeAttribute("data-cl-open");
    row.setAttribute("data-cl-open", "");
  }, true);
  window.addEventListener("hashchange", () => {
    // Back on a plain folder view: nothing is open any more.
    if (!/#[^/]+\/./.test(location.hash)) {
      for (const r of document.querySelectorAll("tr.zA[data-cl-open]")) r.removeAttribute("data-cl-open");
    }
  });

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", schedule);
  schedule();
})();
