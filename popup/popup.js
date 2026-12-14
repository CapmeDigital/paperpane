"use strict";
const toggle = document.getElementById("enabled");
const state = document.getElementById("state");
const list = document.getElementById("status");
const copyBtn = document.getElementById("copy");
const copyNote = document.getElementById("copy-note");
let tabId = null;

function showState(on) {
  toggle.checked = on;
  const v = "v" + chrome.runtime.getManifest().version;
  state.textContent = (on ? "On: Gmail uses the Paperpane look." : "Off: Gmail looks like normal.") + " " + v;
}

const THEMES = new Set(["slate", "graphite", "stone", "navy", "teal", "paper"]);
function showTheme(theme) {
  if (!THEMES.has(theme)) theme = "slate";
  for (const r of document.querySelectorAll('input[name="theme"]')) r.checked = r.value === theme;
}
chrome.storage.local.get({ enabled: true, theme: "slate" }, (s) => { showState(s.enabled); showTheme(s.theme); });
document.querySelectorAll('input[name="theme"]').forEach((r) => r.addEventListener("change", () => {
  chrome.storage.local.set({ theme: r.value });
  showTheme(r.value);
}));
toggle.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: toggle.checked });
  showState(toggle.checked);
});

function addRow(label, count) {
  const li = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = label;
  const val = document.createElement("span");
  val.className = count > 0 ? "ok" : "miss";
  val.textContent = count > 0 ? String(count) : "not found";
  li.append(name, val);
  list.append(li);
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { type: "cl-status" }, (res) => {
    if (chrome.runtime.lastError || !res) return;
    tabId = tab.id;
    copyBtn.disabled = false;
    list.textContent = "";
    for (const item of res.items) addRow(item.label, item.count);
    chrome.storage.local.get({ calendarStatus: null }, (s) => {
      const fresh = s.calendarStatus && Date.now() - s.calendarStatus.at < 10 * 60 * 1000;
      addRow("Calendar events styled", fresh ? s.calendarStatus.chips : 0);
    });
  });
});

copyBtn.addEventListener("click", () => {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, { type: "cl-layout" }, (gmail) => {
    if (chrome.runtime.lastError) { copyNote.textContent = "Could not read the page. Reload Gmail and try again."; return; }
    chrome.storage.local.get({ calendarStatus: null }, async (s) => {
      const info = { gmail, calendar: s.calendarStatus ? s.calendarStatus.layout : null, agenda: s.calendarStatus ? s.calendarStatus.agenda : null };
      try {
        await navigator.clipboard.writeText(JSON.stringify(info));
        copyNote.textContent = "Copied. Paste it into a GitHub issue. It holds only class names and sizes.";
      } catch (e) {
        copyNote.textContent = "Copying failed. Click the button once more.";
      }
    });
  });
});

const composeToggle = document.getElementById("composeInCard");
chrome.storage.local.get({ composeInCard: false }, (s) => { composeToggle.checked = s.composeInCard === true; });
composeToggle.addEventListener("change", () => chrome.storage.local.set({ composeInCard: composeToggle.checked }));

const senderToggle = document.getElementById("senderLine");
chrome.storage.local.get({ senderLine: true }, (s) => { senderToggle.checked = s.senderLine !== false; });
senderToggle.addEventListener("change", () => chrome.storage.local.set({ senderLine: senderToggle.checked }));

const toolbarToggle = document.getElementById("toolbarAuto");
chrome.storage.local.get({ toolbarAuto: true }, (s) => { toolbarToggle.checked = s.toolbarAuto !== false; });
toolbarToggle.addEventListener("change", () => chrome.storage.local.set({ toolbarAuto: toolbarToggle.checked }));
