// Clean Light for Gmail: date group headers.
// Reads only the date shown on each row of the list and marks the first row
// of each day with data attributes. The headers themselves are drawn by CSS.
// No network requests, no mail content, no storage.
(() => {
  "use strict";

  const MONTHS = {
    jan: 0, feb: 1, mar: 2, "mär": 2, maer: 2, apr: 3, may: 4, mai: 4,
    jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dez: 11
  };

  const lang = (document.documentElement.lang || navigator.language || "en").toLowerCase();
  const isGerman = lang.startsWith("de");
  const TODAY = isGerman ? "Heute" : "Today";
  const YESTERDAY = isGerman ? "Gestern" : "Yesterday";
  const dayFormat = new Intl.DateTimeFormat(isGerman ? "de-DE" : undefined, {
    weekday: "short", day: "numeric", month: "short"
  });
  const dayFormatWithYear = new Intl.DateTimeFormat(isGerman ? "de-DE" : undefined, {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  });

  // Gmail puts the full date in the title of the date cell, for example
  // "Mon, Dec 14, 2026, 10:42 AM" or "Mo., 14. Dez. 2026, 10:42".
  function parseTitle(title) {
    const text = title.toLowerCase().replace(/\./g, " ");
    const yearMatch = text.match(/\b(20\d{2}|19\d{2})\b/);
    if (!yearMatch) return null;
    let month = -1;
    for (const word of text.split(/[\s,]+/)) {
      const key = word.slice(0, 3);
      if (key in MONTHS) { month = MONTHS[key]; break; }
      if (word.startsWith("mär")) { month = 2; break; }
    }
    if (month < 0) return null;
    const withoutTime = text.replace(/\d{1,2}:\d{2}/g, " ").replace(yearMatch[0], " ");
    const dayMatch = withoutTime.match(/\b([1-9]|[12]\d|3[01])\b/);
    if (!dayMatch) return null;
    return new Date(Number(yearMatch[0]), month, Number(dayMatch[0]));
  }

  function rowDate(row) {
    for (const span of row.querySelectorAll("span[title]")) {
      const date = parseTitle(span.getAttribute("title") || "");
      if (date) return date;
    }
    return null;
  }

  function label(date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((today - date) / 86400000);
    if (diff === 0) return TODAY;
    if (diff === 1) return YESTERDAY;
    return date.getFullYear() === today.getFullYear()
      ? dayFormat.format(date)
      : dayFormatWithYear.format(date);
  }

  function clear(row) {
    if (row.hasAttribute("data-cl-first")) {
      row.removeAttribute("data-cl-first");
      row.removeAttribute("data-cl-day");
      row.removeAttribute("data-cl-count");
    }
  }

  function markTable(tbody) {
    let previous = null;
    let first = null;
    let count = 0;
    const close = () => {
      if (first && first.getAttribute("data-cl-count") !== String(count)) first.setAttribute("data-cl-count", String(count));
    };
    for (const row of tbody.querySelectorAll(":scope > tr.zA")) {
      const date = rowDate(row);
      if (!date) { clear(row); continue; }
      const key = date.toDateString();
      if (key !== previous) {
        close();
        const text = label(date);
        if (row.getAttribute("data-cl-day") !== text) row.setAttribute("data-cl-day", text);
        if (!row.hasAttribute("data-cl-first")) row.setAttribute("data-cl-first", "");
        previous = key;
        first = row;
        count = 1;
      } else {
        clear(row);
        count++;
      }
    }
    close();
  }

  let scheduled = false;
  function scan() {
    scheduled = false;
    const bodies = new Set();
    for (const row of document.querySelectorAll("tr.zA")) {
      if (row.parentElement) bodies.add(row.parentElement);
    }
    bodies.forEach(markTable);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(scan);
  }

  // Only child changes are watched, so our own attribute changes never
  // trigger another scan.
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  // Refresh "Today" and "Yesterday" after midnight.
  setInterval(schedule, 10 * 60 * 1000);
  schedule();
})();
