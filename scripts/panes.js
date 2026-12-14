// Paperpane: three separate cards (mail list, open mail, side panel).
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
    // Hidden on purpose (nothing selected): there is no toolbar to join.
    if (document.documentElement.hasAttribute("data-cl-tbhide")) return null;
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
  // Without a toolbar the cards would start lower than the side panel card:
  // they are drawn taller upwards instead (CSS: --cl-lift), so all tops match.
  function liftPanes(panes, side) {
    const root = document.documentElement;
    let any = false;
    // Not where filter chips or a notice sit above the cards (Spam, search).
    const band = [...document.querySelectorAll("[data-cl-filter], [data-cl-notice]")].filter(visible);
    for (const p of document.querySelectorAll("[data-cl-pane]")) {
      let lift = side && panes.includes(p) ? Math.round(rect(p).top - rect(side).top) : 0;
      if (band.some((b) => rect(b).bottom <= rect(p).top + 2 && rect(b).top >= rect(p).top - lift - 2)) lift = 0;
      if (lift > 0 && lift <= 80) {
        any = true;
        if (p.style.getPropertyValue("--cl-lift") !== lift + "px") p.style.setProperty("--cl-lift", lift + "px");
      } else if (p.style.getPropertyValue("--cl-lift")) p.style.removeProperty("--cl-lift");
    }
    if (any) root.setAttribute("data-cl-lift", ""); else root.removeAttribute("data-cl-lift");
  }
  function placeToolbar(list, read, side) {
    const tb = findToolbar(list, read);
    for (const old of document.querySelectorAll("[data-cl-toolbar]")) if (old !== tb) old.removeAttribute("data-cl-toolbar");
    liftPanes(tb ? [] : [list, read].filter(Boolean), side);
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

  // ---- Toolbar only while mails are selected ------------------------------
  // With the setting on, Gmail's action toolbar is hidden while no mail is
  // ticked. In the full-page mail view it stays, because the back arrow lives
  // there. Gmail recalculates its pane heights on resize, so one is sent
  // after every change.
  // The toolbar row also holds Gmail's view switch (≡▾) on the right. Mark the
  // whole row while it is visible, so it can be hidden as one piece.
  function markToolbarRow(list, read) {
    const tb = document.querySelector('[gh="mtb"]');
    if (!tb || !visible(tb) || !list) return;
    const want = (read ? rect(read).right : rect(list).right) - rect(list).left;
    let row = tb;
    for (let n = tb.parentElement; n && n !== document.body; n = n.parentElement) {
      const r = rect(n);
      if (r.height > 90 || n.contains(list)) break;
      // Climb to the outermost wrapper that holds only the toolbar row, so
      // a fixed-height wrapper does not leave a gap behind.
      if (r.width < want * 0.9 && row !== tb) break;
      row = n;
    }
    for (const old of document.querySelectorAll("[data-cl-tbrow]")) if (old !== row) old.removeAttribute("data-cl-tbrow");
    if (!row.hasAttribute("data-cl-tbrow")) row.setAttribute("data-cl-tbrow", "");
  }
  const isSelected = () => !!document.querySelector('tr.zA.x7, tr.zA [role="checkbox"][aria-checked="true"]');
  function syncToolbar(split) {
    const root = document.documentElement;
    const open = /#[^/]+\/./.test(location.hash);
    const hide = root.hasAttribute("data-cl-tbauto") && !isSelected() && (split || !open);
    if (hide === root.hasAttribute("data-cl-tbhide")) return;
    if (hide) root.setAttribute("data-cl-tbhide", ""); else root.removeAttribute("data-cl-tbhide");
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  let lastSplit = false;
  const resync = () => { syncToolbar(lastSplit); schedule(); };
  for (const type of ["click", "keyup"]) {
    document.addEventListener(type, () => { setTimeout(resync, 0); setTimeout(resync, 150); }, true);
  }
  new MutationObserver(() => syncToolbar(lastSplit))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-cl-tbauto"] });

  // ---- Section headers (Unread, Everything else ...) -----------------------
  // Found by their count text ("1–50 of 1,284"), outside the toolbar and rows.
  const COUNT = /^\s*[\d.,]+\s*[–-]\s*[\d.,]+\s+\S{1,4}\s+[\d.,]+\s*$/;
  function markSections(list) {
    if (!list) return;
    const lw = rect(list).width;
    const heads = new Set();
    for (const el of list.querySelectorAll("div, span")) {
      if (el.childElementCount > 4 || el.closest('[gh="mtb"], tr.zA, [data-cl-tbrow]')) continue;
      const text = el.textContent;
      if (text.length > 40 || !COUNT.test(text)) continue;
      if (el.parentElement && COUNT.test(el.parentElement.textContent) && el.parentElement.childElementCount <= 4) continue;
      let head = el;
      while (head.parentElement && head.parentElement !== list && rect(head).width < lw * 0.85) head = head.parentElement;
      const h = rect(head).height;
      if (h < 24 || h > 110) continue;
      heads.add(head);
      if (!el.hasAttribute("data-cl-seccount")) el.setAttribute("data-cl-seccount", "");
    }
    // Headers without a count (e.g. "Unread" when everything is read) share
    // the class of a header that has one.
    for (const head of [...heads]) {
      const cls = typeof head.className === "string" && head.className.trim();
      if (!cls) continue;
      const first = cls.split(/\s+/)[0], hh = rect(head).height;
      for (const twin of list.getElementsByClassName(first)) {
        if (twin.tagName === head.tagName && !twin.closest("tr.zA") && Math.abs(rect(twin).height - hh) < 14 && twin.textContent.trim().length < 60) heads.add(twin);
      }
    }
    for (const head of heads) if (!head.hasAttribute("data-cl-section")) head.setAttribute("data-cl-section", "");
    markEmpty(list, lw);
  }

  // Empty section ("You have read all messages"): Gmail's empty-list cell, or
  // a short centred text in the list that is neither a mail nor a header. The
  // header right above it gets the quiet section style as well.
  function markEmpty(list, lw) {
    const lr = rect(list);
    const found = new Set(list.querySelectorAll("td.TC"));
    const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const text = t.nodeValue.trim();
      if (text.length < 15 || text.length > 140) continue;
      const el = t.parentElement;
      if (!el || el.closest("tr.zA, [data-cl-section], [data-cl-tbrow], [gh='mtb']")) continue;
      const r = rect(el);
      if (!r.width || r.height > 80) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const tr = range.getBoundingClientRect();
      const centred = Math.abs((tr.left - lr.left) - (lr.right - tr.right)) < 40 && tr.width < lr.width * 0.95;
      if (centred || getComputedStyle(el).textAlign === "center") found.add(el);
    }
    for (const el of found) {
      // Gmail's empty-folder cell gets the envelope, "all read" the check.
      const kind = el.matches("td.TC") ? "folder" : "done";
      if (el.getAttribute("data-cl-empty") !== kind) el.setAttribute("data-cl-empty", kind);
      // The header above: the nearest earlier sibling (on the way up) that
      // is a short block without mail rows.
      for (let up = el; up && up !== list; up = up.parentElement) {
        const prev = up.previousElementSibling;
        if (!prev) continue;
        const h = rect(prev).height;
        if (h >= 30 && h <= 90 && !prev.querySelector("tr.zA") && prev.textContent.trim().length < 40) {
          if (!prev.hasAttribute("data-cl-section")) prev.setAttribute("data-cl-section", "");
        }
        break;
      }
    }
  }

  // ---- Left app rail (Mail, Chat, Meet): Gmail's blue tint to theme grey ---
  const isGmailBlue = (c) => {
    const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c);
    if (!m || (m[4] !== undefined && +m[4] < 0.3)) return false;
    const [r, g, b] = [+m[1], +m[2], +m[3]];
    return b >= 235 && b - r >= 20 && b - g >= 6 && r < 240;
  };
  function tintRail() {
    const hits = new Set();
    for (const y of [90, 120, 150, 180, 210, 240, 270, 300]) {
      for (const el of document.elementsFromPoint(36, y)) {
        if (el === document.body || el === document.documentElement) break;
        const r = rect(el);
        if (r.left > 80 || r.width > 90) continue;
        for (const n of [el, ...el.querySelectorAll("*")]) {
          if (!hits.has(n) && isGmailBlue(getComputedStyle(n).backgroundColor)) hits.add(n);
        }
      }
    }
    for (const n of hits) if (!n.hasAttribute("data-cl-tint")) n.setAttribute("data-cl-tint", "");
  }
  // Side panel header outside the Calendar frame: Google blue to theme text.
  function blueToText(side) {
    const top = rect(side).top, sw = rect(side).width;
    for (const el of side.querySelectorAll("*")) {
      if (el.tagName === "IFRAME") continue;
      const r = rect(el);
      if (r.width > 0 && r.top - top < 120) {
        if (/^(kalender|calendar)$/i.test(el.textContent.trim()) && el.childElementCount === 0 && !el.hasAttribute("data-cl-hide")) el.setAttribute("data-cl-hide", "");
        if (r.height <= 2 && r.width >= sw * 0.6 && !el.hasAttribute("data-cl-noline")) el.setAttribute("data-cl-noline", "");
      }
      if (el.hasAttribute("data-cl-blue")) continue;
      const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(el).color);
      if (m && +m[3] >= 150 && m[3] - m[1] >= 80 && m[3] - m[2] >= 30) el.setAttribute("data-cl-blue", "");
    }
  }
  // ---- Band above the cards (Spam, search): filter chips and notice bar ---
  // Everything between the top of the side card (or the search bar) and the
  // top of the list card, across both mail cards. Found by position only.
  function styleBand(list, read, side) {
    if (!list) return;
    const l = rect(list), right = read ? rect(read).right : l.right;
    const search = document.querySelector('form[role="search"]');
    const top = Math.max(search ? rect(search).bottom : 0, side ? rect(side).top : 0);
    if (l.top - top < 30) return;
    const seen = new Set();
    for (let y = top + 4; y < l.top - 2; y += 10) {
      for (let x = l.left + 10; x < right - 10; x += 60) {
        for (const el of document.elementsFromPoint(x, y)) {
          if (seen.has(el) || el === document.body || el === document.documentElement) continue;
          seen.add(el);
        }
      }
    }
    const bandW = right - l.left;
    for (const el of seen) {
      if (el.closest("[data-cl-pane], [data-cl-tbrow], #cl-quick, header, [role='banner']")) continue;
      const r = rect(el);
      if (r.top < top - 4 || r.bottom > l.top + 4 || r.height < 6) continue;
      const cs = getComputedStyle(el);
      const bg = cs.backgroundColor;
      const painted = bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      // The notice bar: a wide painted strip.
      if (painted && r.width >= bandW * 0.7 && r.height >= 24 && r.height <= 80) {
        if (!el.hasAttribute("data-cl-notice")) el.setAttribute("data-cl-notice", "");
        continue;
      }
      // Wide painted wrappers in the band lose their colour.
      if (painted && r.width >= bandW * 0.7 && !el.hasAttribute("data-cl-page")) el.setAttribute("data-cl-page", "");
    }
    for (const el of seen) {
      const r = rect(el);
      if (r.top < top - 4 || r.bottom > l.top + 4) continue;
      for (const b of [el, ...el.querySelectorAll("*")]) {
        if (b.closest("[data-cl-pane], #cl-quick")) continue;
        const br = rect(b), bs = getComputedStyle(b);
        if (b.matches("[role='button'], button") && br.height >= 26 && br.height <= 48 && br.width < 260 && parseFloat(bs.borderTopWidth) > 0 && !b.hasAttribute("data-cl-filter")) b.setAttribute("data-cl-filter", "");
        const m = /rgba?\((\d+), (\d+), (\d+)/.exec(bs.color);
        if (m && +m[3] >= 150 && m[3] - m[1] >= 80 && !b.hasAttribute("data-cl-bandlink")) b.setAttribute("data-cl-bandlink", "");
      }
    }
    closeBandGap(l, right);
  }

  // With the toolbar hidden: hide the space Gmail keeps between the filter
  // chips and the notice, then move the notice into the chips row on the
  // right when it fits there (otherwise it just closes up under the chips).
  function closeBandGap(l, right) {
    const root = document.documentElement;
    const notice = document.querySelector("[data-cl-notice]");
    const chips = [...document.querySelectorAll("[data-cl-filter]")].filter(visible);
    const reset = (el) => { el.removeAttribute("data-cl-pull"); el.removeAttribute("data-cl-inline"); el.style.removeProperty("--cl-pull"); };
    for (const el of document.querySelectorAll("[data-cl-pull]")) if (!root.hasAttribute("data-cl-tbhide") || el !== notice) reset(el);
    if (!root.hasAttribute("data-cl-tbhide") || !notice || !chips.length || notice.hasAttribute("data-cl-pull")) return;
    const cTop = Math.min(...chips.map((c) => rect(c).top));
    const from = Math.max(...chips.map((c) => rect(c).bottom));
    const n = rect(notice), gap = n.top - from;
    if (gap >= 28) {
      const y = from + gap / 2, x = (l.left + right) / 2;
      const empty = document.elementsFromPoint(x, y).find((el) => {
        const r = rect(el);
        return r.top >= from - 2 && r.bottom <= n.top + 2 && r.height > 16 && !el.textContent.trim() && !el.closest("[data-cl-pane]");
      });
      if (empty && !empty.hasAttribute("data-cl-gap")) {
        empty.setAttribute("data-cl-gap", "");
        requestAnimationFrame(() => { window.dispatchEvent(new Event("resize")); schedule(); });
        return;
      }
    }
    // Width of the notice's text, and the right end of the chips row
    // (including links like "Advanced search").
    const range = document.createRange(); range.selectNodeContents(notice);
    const textW = range.getBoundingClientRect().width;
    const rowEnd = Math.max(...[...chips, ...document.querySelectorAll("[data-cl-bandlink]")]
      .filter((e) => visible(e) && !notice.contains(e) && Math.abs(rect(e).top - cTop) < 24).map((e) => rect(e).right));
    const chipsMid = (cTop + from) / 2;
    let pull = 0;
    if (rowEnd + textW + 40 <= right - 8) {
      pull = Math.round(n.top + n.height / 2 - chipsMid);
      notice.setAttribute("data-cl-inline", "");
    } else if (gap >= 28) pull = Math.round(gap - 12);
    if (pull <= 0) return;
    notice.style.setProperty("--cl-pull", pull + "px");
    notice.setAttribute("data-cl-pull", "");
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  let slowAt = 0;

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
    lastSplit = !!split;
    {
      // The toolbar row must be measured while visible. If it is hidden but
      // not marked yet (page load, or Gmail rebuilt it), show it for one
      // synchronous measurement; nothing is painted in between.
      const root = document.documentElement;
      const tb = document.querySelector('[gh="mtb"]');
      const row = document.querySelector("[data-cl-tbrow]");
      const listEl = split ? split.list : main, readEl = split ? split.read : null;
      if (!root.hasAttribute("data-cl-tbhide")) markToolbarRow(listEl, readEl);
      else if (tb && (!row || !row.contains(tb))) {
        root.removeAttribute("data-cl-tbhide");
        markToolbarRow(listEl, readEl);
        root.setAttribute("data-cl-tbhide", "");
        if (document.querySelector("[data-cl-tbrow]")) {
          requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
          setTimeout(schedule, 0);
        }
      }
    }
    syncToolbar(lastSplit);
    repaintPage();
    if (performance.now() - slowAt > 1000) {
      slowAt = performance.now();
      markSections(split ? split.list : main);
      tintRail();
      if (side) blueToText(side);
      styleBand(split ? split.list : main, split ? split.read : null, side);
    }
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
    setTimeout(resync, 0);
    // Back on a plain folder view: nothing is open any more.
    if (!/#[^/]+\/./.test(location.hash)) {
      for (const r of document.querySelectorAll("tr.zA[data-cl-open]")) r.removeAttribute("data-cl-open");
    }
  });

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", schedule);
  schedule();
})();
