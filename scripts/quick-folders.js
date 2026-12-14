// Clean Light for Gmail: quick folders next to the search bar.
// Shows Inbox, Drafts and Spam with the counts Gmail already shows in its
// menu. A click only changes Gmail's own address (#inbox ...).
// Nothing is read from emails, nothing is stored or sent.
(() => {
  "use strict";
  const lang = (document.documentElement.lang || navigator.language || "en").toLowerCase();
  const de = lang.startsWith("de");
  const FOLDERS = [
    { hash: "#inbox", name: de ? "Posteingang" : "Inbox" },
    { hash: "#drafts", name: de ? "Entwürfe" : "Drafts" },
    { hash: "#spam", name: "Spam" }
  ];

  let bar = null;
  const chips = new Map();

  function build() {
    bar = document.createElement("nav");
    bar.id = "cl-quick";
    bar.setAttribute("aria-label", de ? "Schnellordner" : "Quick folders");
    // "+" opens a new email through Gmail's own Compose button.
    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "cl-plus";
    plus.setAttribute("aria-label", de ? "Neue E-Mail schreiben" : "Write a new email");
    plus.title = de ? "Neue E-Mail" : "New email";
    plus.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>';
    plus.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const compose = document.querySelector(".T-I.T-I-KE.L3, [gh='cm']");
      if (!compose) return;
      for (const type of ["mousedown", "mouseup", "click"]) {
        compose.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      }
    }, true);
    bar.append(plus);
    for (const f of FOLDERS) {
      const a = document.createElement("a");
      a.href = f.hash;
      a.className = "cl-chip";
      const name = document.createElement("span");
      name.textContent = f.name;
      const count = document.createElement("span");
      count.className = "cl-count";
      a.append(name, count);
      // Gmail listens to clicks on the whole page, so the jump is done here.
      a.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        location.hash = f.hash;
      }, true);
      bar.append(a);
      chips.set(f.hash, { a, count });
    }
    document.body.append(bar);
  }

  const NUMBER = /^\d[\d.,]*\+?$/;
  function countFor(hash) {
    const links = document.querySelectorAll(`a[href$="${hash}"]:not(.cl-chip)`);
    for (const link of links) {
      const item = link.closest(".aim, .TO, [role='listitem']") || link.parentElement;
      const badge = item && item.querySelector(".bsU");
      const text = badge ? badge.textContent.trim() : "";
      if (NUMBER.test(text)) return text;
      // Some layouts put the count only in the link's accessible name.
      const label = link.getAttribute("aria-label") || "";
      const m = label.match(/(\d[\d.,]*\+?)(?!.*\d)/);
      if (m) return m[1];
    }
    return "";
  }

  // The bar floats right of the search bar, so Gmail's header layout is never touched.
  function place(search) {
    const r = search.getBoundingClientRect();
    if (!r.width) { bar.style.visibility = "hidden"; return; }
    bar.style.visibility = "";
    bar.style.left = Math.round(r.right + 12) + "px";
    bar.style.top = Math.round(r.top + r.height / 2 - 18) + "px";
  }

  let scheduled = false;
  function update() {
    scheduled = false;
    const search = document.querySelector('form[role="search"]');
    if (!search) return;
    if (!bar) build();
    place(search);
    const current = (location.hash || "#inbox").split("/")[0];
    for (const f of FOLDERS) {
      const { a, count } = chips.get(f.hash);
      const value = countFor(f.hash);
      if (count.textContent !== value) count.textContent = value;
      count.hidden = !value;
      const active = current === f.hash;
      if (a.hasAttribute("aria-current") !== active) {
        if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      }
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  new MutationObserver((records) => {
    if (records.every((r) => bar && bar.contains(r.target))) return;
    schedule();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener("hashchange", schedule);
  window.addEventListener("resize", schedule);
  schedule();
})();
