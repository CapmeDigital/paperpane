// Clean Light for Gmail: new email in the centre card.
// When "Write in the centre card" is on (popup), Gmail's new-message window
// is placed over the open-mail card instead of floating at the bottom right.
// Replies already open inside the mail in Gmail and are left alone.
//
// Layout inside the window, without fighting Gmail:
// - the compose area (addresses, subject, text) scrolls as one block,
// - the formatting bar and the send row stick to the bottom of the card,
// - the text area is tall enough that the bars always sit at the bottom.
// When Gmail folds the address lines together after a click, the bars do not
// move, because they are pinned, not placed after the text.
(() => {
  "use strict";
  let inCard = false;
  chrome.storage.local.get({ composeInCard: false }, (s) => { inCard = s.composeInCard === true; schedule(); });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === "local" && "composeInCard" in c) { inCard = c.composeInCard.newValue === true; reset(); schedule(); }
  });

  const PROPS = ["position", "left", "top", "width", "height", "right", "bottom", "z-index", "max-height", "transform"];
  const clearStyles = (el, props) => { for (const p of props) el.style.removeProperty(p); };

  function release(d) {
    clearStyles(d, PROPS);
    d.removeAttribute("data-cl-compose");
    for (const el of d.querySelectorAll("[data-cl-compose-region]")) { clearStyles(el, ["height", "overflow-y", "overflow-x"]); el.removeAttribute("data-cl-compose-region"); }
    for (const el of d.querySelectorAll("[data-cl-compose-scroll]")) { clearStyles(el, ["height", "max-height", "overflow", "overflow-y"]); el.removeAttribute("data-cl-compose-scroll"); }
    for (const el of d.querySelectorAll("[data-cl-compose-text]")) { clearStyles(el, ["min-height"]); el.removeAttribute("data-cl-compose-text"); }
    for (const el of d.querySelectorAll("[data-cl-compose-bar]")) el.removeAttribute("data-cl-compose-bar");
    layoutKey.delete(d);
  }
  function reset() {
    for (const d of document.querySelectorAll("[data-cl-compose]")) release(d);
  }

  const setImp = (el, p, v) => { if (el.style.getPropertyValue(p) !== v) el.style.setProperty(p, v, "important"); };
  const layoutKey = new WeakMap();

  function pinScroller(sc) {
    setImp(sc, "height", "auto");
    setImp(sc, "max-height", "none");
    setImp(sc, "overflow-y", "visible");
  }
  // If Gmail sets its own height on the text area again (it does after a
  // click), put ours back at once. Writing the same values again does not
  // trigger another change, so this settles immediately.
  const guarded = new WeakSet();
  const guardObserver = new MutationObserver((records) => {
    for (const r of records) if (r.target.hasAttribute("data-cl-compose-scroll")) pinScroller(r.target);
  });
  function guard(sc) {
    if (guarded.has(sc)) return;
    guarded.add(sc);
    guardObserver.observe(sc, { attributes: true, attributeFilter: ["style"] });
  }

  // Runs only when the window's size or the bars' height changes, never in
  // reaction to its own changes, so it cannot loop.
  function layoutInside(d) {
    const region = d.querySelector('.aoI, [role="region"][data-compose-id]');
    const editor = d.querySelector('.Am.Al.editable, [contenteditable="true"][role="textbox"]');
    if (!region || !editor) return;
    let scroller = null;
    for (let n = editor.parentElement; n && n !== region; n = n.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(n).overflowY) || n.hasAttribute("data-cl-compose-scroll")) scroller = n;
    }
    const send = d.querySelector('.aoO, [role="button"][data-tooltip^="Senden"], [role="button"][data-tooltip^="Send"]');
    let bar = null;
    if (send) {
      bar = send;
      const stop = scroller || editor;
      while (bar.parentElement && bar.parentElement !== region && !bar.parentElement.contains(stop)) bar = bar.parentElement;
    }
    const dr = d.getBoundingClientRect();
    const rr = region.getBoundingClientRect();
    const regionH = Math.round(dr.bottom - rr.top - 6);
    const barH = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
    const key = regionH + "|" + barH;
    if (layoutKey.get(d) === key) return;
    layoutKey.set(d, key);

    setImp(region, "height", regionH + "px");
    setImp(region, "overflow-y", "auto");
    setImp(region, "overflow-x", "hidden");
    region.setAttribute("data-cl-compose-region", "");
    if (scroller) {
      pinScroller(scroller);
      scroller.setAttribute("data-cl-compose-scroll", "");
      guard(scroller);
    }
    if (bar) bar.setAttribute("data-cl-compose-bar", "");
    // Text area tall enough that the content is always taller than the card,
    // however far the address lines fold together. The bars are pinned to
    // the bottom, so the extra length only adds a little scroll room.
    setImp(editor, "min-height", Math.max(160, regionH - barH - 20) + "px");
    editor.setAttribute("data-cl-compose-text", "");
  }

  // A new-message window: a dialog with a subject field. Minimised windows
  // (no visible subject field) stay where Gmail puts them.
  function composeWindows() {
    const out = [];
    for (const subject of document.querySelectorAll('input[name="subjectbox"]')) {
      const dlg = subject.closest('[role="dialog"]');
      if (dlg && !out.includes(dlg)) out.push(dlg);
    }
    return out;
  }

  let scheduled = false;
  function place() {
    scheduled = false;
    const on = inCard && document.documentElement.hasAttribute("data-cl-on");
    const target = document.querySelector('[data-cl-pane="read"]') || document.querySelector('[data-cl-pane="list"]');
    const windows = composeWindows();
    for (const d of document.querySelectorAll("[data-cl-compose]")) {
      if (!on || !windows.includes(d)) release(d);
    }
    if (!on || !target || !windows.length) return;
    const r = target.getBoundingClientRect();
    const tb = document.querySelector("[data-cl-toolbar]");
    const up = tb ? parseFloat(tb.style.getPropertyValue("--cl-up")) || 0 : 0;
    const top = tb ? Math.min(r.top, tb.getBoundingClientRect().top - up) : r.top;
    const box = { left: r.left + 5, top: top, width: r.width - 10, height: r.bottom - top - 6 };
    const d = windows[windows.length - 1];
    const subject = d.querySelector('input[name="subjectbox"]');
    if (!subject || subject.getBoundingClientRect().height === 0) return;
    setImp(d, "position", "fixed");
    setImp(d, "left", Math.round(box.left) + "px");
    setImp(d, "top", Math.round(box.top) + "px");
    setImp(d, "width", Math.round(box.width) + "px");
    setImp(d, "height", Math.round(box.height) + "px");
    setImp(d, "max-height", "none");
    setImp(d, "right", "auto");
    setImp(d, "bottom", "auto");
    setImp(d, "transform", "none");
    setImp(d, "z-index", "5");
    if (!d.hasAttribute("data-cl-compose")) d.setAttribute("data-cl-compose", "");
    layoutInside(d);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(place);
  }
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", schedule);
  setInterval(schedule, 1500);
})();
