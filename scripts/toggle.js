// Paperpane: on/off switch and theme.
// Every style rule only applies while <html> carries data-cl-on; the theme
// is data-cl-theme . Both settings live in
// chrome.storage.local on this computer.
(() => {
  "use strict";
  const root = document.documentElement;
  const THEMES = new Set(["slate", "graphite", "stone", "navy", "teal", "paper"]);
  let enabled = true;
  let theme = "slate";
  let senderLine = true;
  let toolbarAuto = true;
  const setAttr = (name, value) => {
    if (value === null) { if (root.hasAttribute(name)) root.removeAttribute(name); }
    else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  };
  const apply = () => {
    setAttr("data-cl-on", enabled ? "" : null);
    setAttr("data-cl-theme", theme);
    setAttr("data-cl-nosender", senderLine ? null : "");
    setAttr("data-cl-tbauto", toolbarAuto ? "" : null);
  };
  apply();
  chrome.storage.local.get({ enabled: true, theme: "slate", senderLine: true, toolbarAuto: true }, (s) => {
    enabled = s.enabled !== false; theme = THEMES.has(s.theme) ? s.theme : "slate"; senderLine = s.senderLine !== false; toolbarAuto = s.toolbarAuto !== false; apply();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if ("enabled" in changes) enabled = changes.enabled.newValue !== false;
    if ("theme" in changes) theme = THEMES.has(changes.theme.newValue) ? changes.theme.newValue : "slate";
    if ("senderLine" in changes) senderLine = changes.senderLine.newValue !== false;
    if ("toolbarAuto" in changes) toolbarAuto = changes.toolbarAuto.newValue !== false;
    apply();
  });
  // Put the attributes back if the page ever rewrites <html>.
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["data-cl-on", "data-cl-theme", "data-cl-nosender", "data-cl-tbauto"] });
})();
