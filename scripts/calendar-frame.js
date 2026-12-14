// Paperpane: Calendar side panel.
// Runs only when Google Calendar is shown inside another page, such as the
// side panel in Gmail; the full calendar.google.com site stays untouched.
// It marks event chips, remembers each chip's own colour for the side bar and
// opens the agenda at today once with Calendar's own Today button.
// It reads no event text.
(() => {
  "use strict";
  let embedded = false;
  try {
    embedded = window.top !== window.self;
  } catch (e) {
    embedded = true;
  }
  if (!embedded) return;

  const root = document.documentElement;
  const THEMES = new Set(["slate", "graphite", "stone", "navy", "teal", "paper"]);
  let enabled = true;
  let theme = "slate";
  const setAttr = (name, value) => {
    if (value === null) { if (root.hasAttribute(name)) root.removeAttribute(name); }
    else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  };
  const applyRoot = () => {
    setAttr("data-cl-embedded", "");
    setAttr("data-cl-on", enabled ? "" : null);
    setAttr("data-cl-theme", theme);
  };
  applyRoot();
  chrome.storage.local.get({ enabled: true, theme: "slate" }, (st) => {
    enabled = st.enabled !== false; theme = THEMES.has(st.theme) ? st.theme : "slate"; applyRoot();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if ("enabled" in changes) enabled = changes.enabled.newValue !== false;
    if ("theme" in changes) theme = THEMES.has(changes.theme.newValue) ? changes.theme.newValue : "slate";
    applyRoot();
  });
  new MutationObserver(applyRoot).observe(root, { attributes: true, attributeFilter: ["data-cl-on", "data-cl-embedded", "data-cl-theme"] });

  const CHIP = "[data-eventid], [data-eventchip]";
  const isColour = (c) => c && c !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(c);

  // Find the colour Calendar painted on the chip: its background, a coloured
  // child (bar or dot), or a coloured border. Called while our styles are off.
  function chipColour(chip) {
    const own = getComputedStyle(chip);
    if (isColour(own.backgroundColor)) return own.backgroundColor;
    if (parseFloat(own.borderLeftWidth) > 0 && isColour(own.borderLeftColor)) return own.borderLeftColor;
    for (const el of chip.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (isColour(cs.backgroundColor)) return cs.backgroundColor;
      if (parseFloat(cs.borderLeftWidth) > 1 && isColour(cs.borderLeftColor)) return cs.borderLeftColor;
    }
    return "";
  }

  // Calendar reuses chip elements while scrolling, so the colour is read
  // again whenever a chip shows a different event.
  function mark(chip) {
    const id = chip.getAttribute("data-eventid") || chip.getAttribute("data-eventchip") || "x";
    if (chip.getAttribute("data-cl-chip") === id) return;
    chip.removeAttribute("data-cl-chip");
    const colour = chipColour(chip) || "#111111";
    chip.style.setProperty("--cl-ev", colour);
    chip.setAttribute("data-cl-chip", id);
  }

  // Day labels in the agenda ("Mo, 14. Dez.", "Mon, Dec 14").
  const MONTHS = {
    jan: 0, feb: 1, mar: 2, "mär": 2, apr: 3, may: 4, mai: 4, jun: 5, jul: 6,
    aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dez: 11
  };
  function parseDay(text) {
    if (!text || text.length > 40) return null;
    const t = text.toLowerCase().replace(/\./g, " ");
    let month = -1;
    for (const w of t.split(/[\s,]+/)) {
      const k = w.slice(0, 3);
      if (k in MONTHS) { month = MONTHS[k]; break; }
    }
    if (month < 0) return null;
    const day = t.replace(/\b(19|20)\d{2}\b/, " ").match(/\b([1-9]|[12]\d|3[01])\b/);
    if (!day) return null;
    const ym = t.match(/\b(20\d{2})\b/);
    const now = new Date();
    const year = ym ? Number(ym[1]) : now.getFullYear();
    let d = new Date(year, month, Number(day[1]));
    if (!ym) {
      const diff = (d - now) / 86400000;
      if (diff > 180) d = new Date(year - 1, month, Number(day[1]));
      else if (diff < -180) d = new Date(year + 1, month, Number(day[1]));
    }
    return d;
  }

  // A day heading in the agenda list: visible text, not a tooltip, not the
  // date picker and not part of an event.
  function isDayLabel(el) {
    if (el.childElementCount !== 0) return false;
    if (el.closest("button, [role='button'], [role='tooltip'], [data-eventid], [aria-hidden='true']")) return false;
    return el.getBoundingClientRect().height > 4;
  }

  // The first day heading from today on.
  function firstUpcomingLabel() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const preferred = document.querySelectorAll("[role='columnheader'] *");
    const pool = preferred.length ? preferred : document.body.querySelectorAll("*");
    for (const el of pool) {
      if (!isDayLabel(el)) continue;
      const d = parseDay(el.textContent.trim());
      if (d && d >= today) return el;
    }
    return null;
  }

  // Scroll so that today's label sits at the top of the agenda list.
  function scrollTodayToTop() {
    const label = firstUpcomingLabel();
    if (!label) return false;
    let box = label.parentElement;
    while (box && box !== document.body) {
      const cs = getComputedStyle(box);
      if (/(auto|scroll)/.test(cs.overflowY) && box.scrollHeight > box.clientHeight) break;
      box = box.parentElement;
    }
    if (box && box !== document.body) {
      // Room below the last day, so today can always reach the top.
      if (!box.hasAttribute("data-cl-scroller")) box.setAttribute("data-cl-scroller", "");
      const heading = label.closest("[role='columnheader']") || label;
      // The date picker above already names the day at the top, so the list
      // starts with that day's first event instead of its heading.
      const chip = [...document.querySelectorAll(CHIP)].find((c) => heading.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
      const target = chip && chip.getBoundingClientRect().top - heading.getBoundingClientRect().top < 200 ? chip : heading;
      const offset = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTop += offset - (target === chip ? 10 : 6);
    } else {
      label.scrollIntoView({ block: "start" });
    }
    return true;
  }

  // Calendar scrolls by itself (smoothly) when the panel opens and when
  // "Heute"/"Today" is pressed, and often stops with the day heading just out
  // of view. So after any such jump we wait until scrolling has stopped, then
  // place the heading of today (or the next day with events) at the top.
  let pending = 0;
  let scroller = null;
  let quietTimer = null;
  let fallbackTimer = null;
  function settle() {
    if (!pending) return;
    pending--;
    scrollTodayToTop();
  }
  function afterJump() {
    pending = 2;
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(settle, 900);
    setTimeout(() => { if (pending) { clearTimeout(quietTimer); quietTimer = setTimeout(settle, 250); } }, 1800);
  }
  function watchScroller() {
    const label = firstUpcomingLabel();
    let box = label ? label.parentElement : null;
    while (box && box !== document.body) {
      const cs = getComputedStyle(box);
      if (/(auto|scroll)/.test(cs.overflowY) && box.scrollHeight > box.clientHeight) break;
      box = box.parentElement;
    }
    if (!box || box === document.body || box === scroller) return;
    scroller = box;
    if (!box.hasAttribute("data-cl-scroller")) box.setAttribute("data-cl-scroller", "");
    box.addEventListener("scroll", () => {
      if (!pending) return;
      clearTimeout(fallbackTimer);
      clearTimeout(quietTimer);
      quietTimer = setTimeout(settle, 180);
    }, { passive: true });
  }
  const isTodayButton = (el) => {
    const b = el && el.closest && el.closest("button, [role='button']");
    return b && /^(heute|today)$/i.test(b.textContent.trim()) ? b : null;
  };
  // The person's own clicks on "Heute" get the same correction.
  document.addEventListener("click", (e) => { if (isTodayButton(e.target)) afterJump(); }, true);

  // Once per panel opening: press Calendar's own Today button.
  let jumped = false;
  function jumpToToday() {
    if (jumped) return;
    jumped = true;
    for (const b of document.querySelectorAll("button, [role='button']")) {
      if (isTodayButton(b) === b) { b.click(); return; }
    }
    afterJump();
  }

  // ---- Header and footer: no Google blue, a small Today pill ---------------
  const isBlue = (c) => {
    const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c);
    if (!m) return false;
    const [r, g, b] = [+m[1], +m[2], +m[3]];
    return b >= 150 && b - r >= 80 && b - g >= 30;
  };
  const flag = (el, name) => { if (!el.hasAttribute(name)) el.setAttribute(name, ""); };
  // The row with "Today" and ⋮ folds away: ⋮ moves up next to the header
  // icons (open, close) when they are in this frame, otherwise the row goes.
  function foldTodayRow(today) {
    const vw = window.innerWidth;
    let row = today;
    for (let n = today.parentElement; n && n !== document.body; n = n.parentElement) {
      const r = n.getBoundingClientRect();
      if (r.height > 80) break;
      row = n;
      if (r.width >= vw * 0.8) break;
    }
    if (row === today) return;
    const rr = row.getBoundingClientRect();
    const more = [...row.querySelectorAll("button, [role='button']")].find((b) => b !== today && !today.contains(b) && b.getBoundingClientRect().width > 0);
    const icons = [...document.querySelectorAll("button, [role='button']")].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.width < 60 && r.bottom <= rr.top + 2 && r.left > vw * 0.55 && !row.contains(b);
    });
    flag(row, "data-cl-fold");
    if (more && icons.length) {
      // Moved with a transform from where it ends up after folding, so a
      // transformed ancestor cannot shift it.
      const first = icons.reduce((a, b) => (b.getBoundingClientRect().left < a.getBoundingClientRect().left ? b : a));
      flag(more, "data-cl-more");
      more.style.setProperty("--cl-more-x", "0px");
      more.style.setProperty("--cl-more-y", "0px");
      const f = first.getBoundingClientRect(), m = more.getBoundingClientRect();
      more.style.setProperty("--cl-more-x", Math.round(f.left - 8 - m.right) + "px");
      more.style.setProperty("--cl-more-y", Math.round(f.top + f.height / 2 - (m.top + m.height / 2)) + "px");
    }
  }
  // Day headings in the agenda take the font size and weight of the date
  // shown at the top (the date picker).
  function matchDayHeadings() {
    let top = null;
    for (const el of document.body.querySelectorAll("*")) {
      if (el.childElementCount !== 0 || el.closest("[role='columnheader'], [data-cl-chip], [role='tooltip']")) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 4 && r.top < 90 && parseDay(el.textContent.trim())) { top = el; break; }
    }
    if (!top) return;
    const cs = getComputedStyle(top);
    root.style.setProperty("--cl-day-fs", cs.fontSize);
    root.style.setProperty("--cl-day-fw", cs.fontWeight);
    for (const el of document.querySelectorAll("[role='columnheader'] *")) {
      if (isDayLabel(el) && parseDay(el.textContent.trim())) flag(el, "data-cl-day");
    }
  }
  function styleChrome() {
    matchDayHeadings();
    for (const b of document.querySelectorAll("button, [role='button']")) {
      if (isTodayButton(b) === b) {
        flag(b, "data-cl-today");
        if (!document.querySelector("[data-cl-fold]")) foldTodayRow(b);
      }
    }
    const vw = window.innerWidth, vh = window.innerHeight;
    for (const el of document.body.querySelectorAll("*")) {
      if (el.closest("[data-cl-chip], [role='tooltip']")) continue;
      const cs = getComputedStyle(el);
      if (isBlue(cs.color)) {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) || el.matches("svg, svg *, [role='button'], button, a");
        if (own) flag(el, "data-cl-blue");
      }
      const r = el.getBoundingClientRect();
      // Header area: the "Calendar" label goes, divider lines go.
      if (r.bottom < 230 && r.width > 0) {
        if (/^(kalender|calendar|agenda)$/i.test(el.textContent.trim()) && el.childElementCount === 0) flag(el, "data-cl-hide");
        const line = (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== "none") || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none");
        if (line && r.width >= vw * 0.6 && !el.matches("button, [role='button'], input")) flag(el, "data-cl-noline");
        if (r.height <= 2 && r.width >= vw * 0.6) flag(el, "data-cl-noline");
      }
      // A full-width band at the bottom with its own grey background.
      if (r.width >= vw * 0.9 && r.height >= 36 && r.height <= 100 && r.bottom >= vh - 4 && r.top > vh * 0.6) {
        const bg = cs.backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "rgb(255, 255, 255)") flag(el, "data-cl-foot");
      }
    }
  }

  let scheduled = false;
  let chromeAt = 0;
  function scan() {
    scheduled = false;
    const chips = document.querySelectorAll(CHIP);
    chips.forEach(mark);
    markPast();
    if (Date.now() - chromeAt > 1500) { chromeAt = Date.now(); styleChrome(); }
    if (chips.length) { watchScroller(); jumpToToday(); }
    try {
      chrome.storage.local.set({
        calendarStatus: { chips: chips.length, at: Date.now(), layout: layout(), agenda: agendaInfo() }
      });
    } catch (e) { /* extension was reloaded */ }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(scan, 300);
  }



  // ---- Past events: shown faint, never hidden ----------------------------
  // Uses the day labels and the end time shown on each event.
  function endMinutes(chip) {
    const text = chip.textContent.toLowerCase();
    const times = [...text.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=\s*(?:$|[,\s–-]|uhr|bis))/g)]
      .filter((m) => m[2] !== undefined || m[3] !== undefined);
    if (times.length < 2) return null;
    const m = times[times.length - 1];
    let h = Number(m[1]);
    const min = Number(m[2] || 0);
    if (m[3] === "pm" && h < 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    return h * 60 + min;
  }
  const setFlag = (el, on) => {
    if (on && !el.hasAttribute("data-cl-past")) el.setAttribute("data-cl-past", "");
    if (!on && el.hasAttribute("data-cl-past")) el.removeAttribute("data-cl-past");
  };
  function markPast() {
    const now = new Date();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let current = null;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.nextNode(); el; el = walker.nextNode()) {
      if (el.hasAttribute("data-cl-chip")) {
        let past = false;
        if (current && current < today) past = true;
        else if (current && current.getTime() === today.getTime()) {
          const end = endMinutes(el);
          past = end !== null && end <= nowMin;
        }
        setFlag(el, past);
        continue;
      }
      if (el.childElementCount !== 0 || el.closest("[data-cl-chip], [role='tooltip']")) continue;
      const d = parseDay(el.textContent.trim());
      if (!d) continue;
      if (el.closest("button, [role='button']")) { current = d; continue; }
      if (el.getBoundingClientRect().height <= 4) continue;
      current = d;
      setFlag(el.closest("[role='columnheader']") || el, d < today);
    }
  }

  // ---- For "Copy layout info": how the agenda is built and scrolls --------
  function agendaInfo() {
    const labels = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.nextNode(); el && labels.length < 12; el = walker.nextNode()) {
      if (el.childElementCount !== 0 || el.closest("[data-eventid]")) continue;
      const d = parseDay(el.textContent.trim());
      if (!d) continue;
      const r = el.getBoundingClientRect();
      labels.push({
        date: d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(),
        inButton: !!el.closest("button, [role='button']"),
        tag: el.tagName.toLowerCase(), cls: String(el.className || ""), role: el.getAttribute("role"),
        parent: el.parentElement ? String(el.parentElement.className || "") + " " + (el.parentElement.getAttribute("role") || "") : "",
        top: Math.round(r.top), height: Math.round(r.height)
      });
    }
    const scrollers = [];
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4) {
        scrollers.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || ""), role: el.getAttribute("role"),
          scrollTop: Math.round(el.scrollTop), scrollHeight: el.scrollHeight, clientHeight: el.clientHeight });
      }
      if (scrollers.length >= 6) break;
    }
    const todayButton = [...document.querySelectorAll("button, [role='button']")]
      .some((b) => /^(heute|today)$/i.test(b.textContent.trim()));
    return { todayButton, jumped, labels, scrollers,
      docScroll: { top: Math.round(document.scrollingElement ? document.scrollingElement.scrollTop : 0),
        height: document.scrollingElement ? document.scrollingElement.scrollHeight : 0, view: innerHeight } };
  }

  // Structure only: tag, classes, role and data attribute names. No text.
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
      node.k = [...el.children].slice(0, 8).map((c) => describe(c, depth - 1, budget)).filter(Boolean);
    }
    return node;
  }
  function layout() {
    const chip = document.querySelector(CHIP);
    const marks = { blue: document.querySelectorAll("[data-cl-blue]").length, today: document.querySelectorAll("[data-cl-today]").length, foot: document.querySelectorAll("[data-cl-foot]").length };
    const today = document.querySelector("[data-cl-today]");
    if (chip) return { marks, todayBtn: today ? describe(today, 3, { n: 20 }) : null, chip: describe(chip, 3, { n: 40 }), parent: describe(chip.parentElement, 0, { n: 1 }) };
    return { body: describe(document.body, 7, { n: 160 }) };
  }

  const start = () => {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    schedule();
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
