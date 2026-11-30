// App shell: tabs, theme, health status pill/banner, toast. Each mode lives in its own module.
import { hydrateIcons, ICONS } from "./icons.js";
import { apiGet, KEY_HINT } from "./api.js";
import { initRead } from "./read.js";
import { initLive } from "./live.js";
import { initCall } from "./call.js";
import { initWelcome } from "./welcome.js";

const $ = (selector) => document.querySelector(selector);
let toastTimer;

function toast(message, ms = 3200) {
  const node = $("#toast");
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, ms);
}

function showBanner(text) {
  $("#banner-text").textContent = text;
  $("#banner").hidden = !text;
}

function setPill(state, text, title = "") {
  const pill = $("#status-pill");
  pill.dataset.state = state;
  pill.querySelector(".status-text").textContent = text;
  pill.title = title;
}

const LABEL = { elevenlabs: "ElevenLabs", openai: "OpenAI", gemini: "Gemini", anthropic: "Anthropic" };

async function refreshHealth() {
  try {
    const health = await apiGet("/api/health");
    const parts = ["stt", "translate", "tts"].map((key) => `${key}: ${LABEL[health[key]] || "not set"}`).join(" · ");
    const broken = (health.unavailable?.translate || []).map((name) => LABEL[name] || name);
    if (!health.stt && !health.translate) {
      setPill("off", "Key not set", parts);
      showBanner(KEY_HINT);
    } else if (!health.translate && broken.length) {
      setPill("partial", "Translation off", parts);
      showBanner(`${broken.join(", ")} translation key isn't working (billing or auth). Add GEMINI_API_KEY or ANTHROPIC_API_KEY to .env.`);
    } else if (!health.stt || !health.translate) {
      setPill("partial", "Partly set up", parts);
      showBanner(!health.translate
        ? "Translation key not set: add OPENAI_API_KEY, GEMINI_API_KEY or ANTHROPIC_API_KEY to .env."
        : "Speech key not set: add ELEVENLABS_API_KEY to .env to read voice notes and live speech.");
    } else {
      setPill("ok", "Ready", parts);
      showBanner("");
    }
    return health;
  } catch (error) {
    setPill("off", "Offline", error.message);
    return null;
  }
}

function initTheme() {
  const button = $("#theme-toggle");
  const stored = (() => { try { return localStorage.getItem("flow-theme"); } catch { return null; } })();
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    button.querySelector("[data-icon]").innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
  };
  apply(stored || (prefersDark ? "dark" : "light"));
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    apply(next);
    try { localStorage.setItem("flow-theme", next); } catch { /* private mode */ }
  });
}

function initTabs(modes) {
  const tabs = [...document.querySelectorAll(".tab")];
  const select = (view) => {
    tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.view === view)));
    document.querySelectorAll(".view").forEach((section) => { section.hidden = section.id !== `view-${view}`; });
    Object.entries(modes).forEach(([name, mode]) => (name === view ? mode.onShow?.() : mode.onHide?.()));
    try { history.replaceState(null, "", `#${view}`); } catch { /* sandboxed */ }
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => select(tab.dataset.view)));
  const initial = location.hash.replace("#", "");
  select(["read", "live", "call"].includes(initial) ? initial : "read");
  return select;
}

function main() {
  initTheme();
  const ctx = { toast, refreshHealth };
  const modes = {
    read: initRead($("#view-read"), ctx),
    live: initLive($("#view-live"), ctx),
    call: initCall($("#view-call"), ctx),
  };
  hydrateIcons();
  const selectTab = initTabs(modes);
  initWelcome($("#app"), {
    onChoose: (view) => {
      selectTab(view);
      document.querySelector(`#tab-${view}`)?.focus();
    },
  });
  $("#banner-close").addEventListener("click", () => { $("#banner").hidden = true; });
  $("#status-pill").addEventListener("click", () => refreshHealth().then((h) => h && toast($("#status-pill").title, 4000)));
  refreshHealth();
  let pending;
  window.addEventListener("flow:provider-issue", () => { clearTimeout(pending); pending = setTimeout(refreshHealth, 300); });
  window.FlowRead = { modes, refreshHealth, toast }; // hook for the demo recording driver
}

main();
