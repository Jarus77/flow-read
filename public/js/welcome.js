// First-visit welcome: one dismissable card with three big choices that open the right tab.
// Never shown with ?demo=1 (recordings, demo links). Dismissal is remembered in localStorage.
import { icon } from "./icons.js";

export const WELCOME_KEY = "flow-welcome-seen";

export function shouldShowWelcome(search, storage) {
  try {
    if (new URLSearchParams(search || "").get("demo") === "1") return false;
  } catch { /* malformed query: fall through */ }
  try {
    return storage?.getItem(WELCOME_KEY) !== "1";
  } catch {
    return true; // storage blocked: show it, dismissal just won't stick
  }
}

const CHOICES = Object.freeze([
  { view: "read", icon: "chat", label: "Someone sent me a message or voice note", tab: "Messages" },
  { view: "live", icon: "users", label: "People are talking around me", tab: "Around me" },
  { view: "call", icon: "phone", label: "I'm on a phone call", tab: "Calls" },
]);

export function initWelcome(host, { onChoose }) {
  if (!shouldShowWelcome(location.search, (() => { try { return localStorage; } catch { return null; } })())) return;

  const wrap = document.createElement("div");
  wrap.className = "welcome-backdrop";
  wrap.setAttribute("data-testid", "welcome");
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-labelledby", "welcome-title");
  wrap.innerHTML = `
    <div class="welcome">
      <button class="icon-btn small welcome-close" type="button" data-testid="welcome-close" aria-label="Close and look around">${icon("close")}</button>
      <h2 id="welcome-title">Flow Read</h2>
      <p class="welcome-lead">For deaf and hard-of-hearing people. When people around you talk in Hindi, Bengali or Hinglish, Flow Read shows what they say in English, so you can follow along yourself.</p>
      <p class="welcome-ask">What is happening right now?</p>
      ${CHOICES.map((c) => `
        <button class="welcome-choice" type="button" data-view="${c.view}" data-testid="welcome-${c.view}">
          <span class="welcome-ico">${icon(c.icon)}</span>
          <span class="welcome-text"><strong>${c.label}</strong><small>Opens the ${c.tab} tab</small></span>
        </button>`).join("")}
    </div>`;

  const close = (view) => {
    try { localStorage.setItem(WELCOME_KEY, "1"); } catch { /* private mode */ }
    document.removeEventListener("keydown", onKey);
    wrap.remove();
    if (view) onChoose(view);
  };
  const onKey = (event) => { if (event.key === "Escape") close(null); };

  wrap.querySelector(".welcome-close").addEventListener("click", () => close(null));
  wrap.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => close(button.dataset.view)));
  document.addEventListener("keydown", onKey);
  host.appendChild(wrap);
  wrap.querySelector(".welcome-choice")?.focus();
}
