// Read mode: mock WhatsApp work group + floating Flow bubble. Bubble on -> tap a message to read it in English.
import { apiPost, escapeHtml, langName, transcribeBlob } from "./api.js";
import { icon } from "./icons.js";
import { initSheet } from "./sheet.js";
import { introHtml } from "./intro.js";

const FALLBACK_CHAT = Object.freeze({
  group: "Kolkata Site Team",
  members: "Ranjit da, Sunil, Pooja, You",
  messages: [
    { id: "m1", sender: "Ranjit da", time: "9:02 AM", type: "text", lang: "bn", text: "আজ সাড়ে দশটায় সবাই সাইটে চলে আসবে। লিফটের কাজ তিন তলায় শুরু হবে।" },
    { id: "m2", sender: "Pooja", time: "9:11 AM", type: "text", lang: "hi", text: "kal 9 baje site pe aa jana, cement ke 40 bags ka order confirm ho gaya hai" },
    { id: "m3", sender: "Sunil", time: "9:34 AM", type: "text", lang: "hi", text: "मैं साढ़े बारह बजे हार्डवेयर की दुकान जा रहा हूँ। किसी को कुछ चाहिए तो 12 बजे तक बता देना।" },
    { id: "m4", sender: "Pooja", time: "10:02 AM", type: "text", lang: "en", text: "November salary will be credited on 5th December." },
  ],
});

const SENDER_COLORS = ["#0f8b7d", "#b5532a", "#6a4fb3", "#1f6fb2", "#a23a72"];
const colorFor = (name) => SENDER_COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % SENDER_COLORS.length];

function waveform(id) {
  let seed = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 7);
  const bars = Array.from({ length: 28 }, () => {
    seed = (seed * 9301 + 49297) % 233280;
    return 20 + Math.round((seed / 233280) * 80);
  });
  return `<span class="wave" aria-hidden="true">${bars.map((h) => `<i style="height:${h}%"></i>`).join("")}</span>`;
}

function messageHtml(msg) {
  const mine = msg.sender === "You";
  const body = msg.type === "voice"
    ? `<div class="voice">
         <button class="voice-play" type="button" data-play="${escapeHtml(msg.id)}" data-testid="play-${escapeHtml(msg.id)}" aria-label="Play voice note from ${escapeHtml(msg.sender)}">${icon("play")}</button>
         ${waveform(msg.id)}
         <span class="voice-dur">${escapeHtml(msg.duration || "")}</span>
       </div>`
    : `<p class="msg-text" lang="${escapeHtml(msg.lang || "")}">${escapeHtml(msg.text)}</p>`;
  return `<article class="msg ${mine ? "mine" : ""}" data-id="${escapeHtml(msg.id)}" data-testid="msg-${escapeHtml(msg.id)}" tabindex="0">
      ${mine ? "" : `<span class="msg-sender" style="color:${colorFor(msg.sender)}">${escapeHtml(msg.sender)}</span>`}
      ${body}
      <div class="flow-out" data-testid="translation-${escapeHtml(msg.id)}" hidden></div>
      <span class="msg-time">${escapeHtml(msg.time || "")}</span>
    </article>`;
}

function renderShell(root) {
  root.innerHTML = `${introHtml({
    id: "read",
    who: "Work groups · family chats",
    title: "Messages and voice notes",
    hint: "Tap the <strong>Flow</strong> button, then tap any Hindi, Bengali or Hinglish message to read it in English.",
  })}
    <div class="chat-header">
      <span class="group-avatar">${icon("users")}</span>
      <div class="chat-title"><strong id="chat-group">Kolkata Site Team</strong><small id="chat-members"></small></div>
    </div>
    <div class="flow-hint" id="flow-hint" data-testid="flow-hint" hidden><span>Flow is on. Tap any message to read it in English.</span></div>
    <div class="chat" id="chat" data-testid="chat"><div class="day-chip">Today</div></div>
    <div class="composer">
      <button class="pill-btn" type="button" id="open-paste" data-testid="open-paste">${icon("paste")}<span>Paste text</span></button>
      <button class="pill-btn" type="button" id="open-upload" data-testid="open-upload">${icon("upload")}<span>Voice note</span></button>
    </div>
    <button class="flow-bubble" id="flow-bubble" data-testid="flow-bubble" type="button" aria-pressed="false" aria-label="Flow: read messages in English">
      <span class="bubble-label">Flow</span><span class="bubble-sub">Read in English</span>
    </button>`;
}

async function loadChat() {
  try {
    const response = await fetch("demo-chat.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("missing");
    const chat = await response.json();
    if (!Array.isArray(chat?.messages) || chat.messages.length === 0) throw new Error("empty");
    return chat;
  } catch {
    return FALLBACK_CHAT;
  }
}

export function initRead(root, ctx) {
  renderShell(root);
  const chatEl = root.querySelector("#chat");
  const bubble = root.querySelector("#flow-bubble");
  const hint = root.querySelector("#flow-hint");
  const sheet = initSheet(root, ctx);
  const results = new Map(); // id -> resolved translation (cache: no repeat API calls)
  let messages = new Map();
  let readingMode = false;
  let player = null;

  loadChat().then((chat) => {
    root.querySelector("#chat-group").textContent = chat.group || FALLBACK_CHAT.group;
    root.querySelector("#chat-members").textContent = chat.members || "";
    messages = new Map(chat.messages.map((msg) => [msg.id, msg]));
    chatEl.insertAdjacentHTML("beforeend", chat.messages.map(messageHtml).join(""));
  });

  function setReading(on) {
    readingMode = on;
    bubble.setAttribute("aria-pressed", String(on));
    bubble.classList.toggle("on", on);
    bubble.querySelector(".bubble-sub").textContent = on ? "On · tap a message" : "Read in English";
    hint.hidden = !on;
    root.classList.toggle("reading", on);
  }

  function showOut(el, html, state = "") {
    el.hidden = false;
    el.className = `flow-out ${state}`;
    el.innerHTML = html;
  }

  async function translateMessage(msg, outEl) {
    if (results.has(msg.id)) return;
    showOut(outEl, `<span class="flow-label">Reading…</span><span class="shimmer"></span>`, "loading");
    try {
      let english;
      let original = "";
      let language = msg.lang;
      if (msg.type === "voice") {
        const audio = await fetch(msg.audio);
        if (!audio.ok) throw new Error("This voice note file is missing.");
        const data = await transcribeBlob(await audio.blob(), "audio/mpeg");
        if (!data.original) throw new Error("No speech found in this voice note.");
        ({ english, original, language } = data);
        if (!english) {
          results.set(msg.id, original);
          showOut(outEl, `<span class="flow-label">Words in ${escapeHtml(langName(language))}</span>
            <p class="flow-en">${escapeHtml(original)}</p><p class="flow-err">${escapeHtml(data.warning || "Translation unavailable.")}</p>`, "done");
          return;
        }
      } else if (msg.lang === "en") {
        english = msg.text;
      } else {
        const data = await apiPost("/api/translate", { text: msg.text });
        english = data.english;
        language = data.detected_language || msg.lang;
      }
      results.set(msg.id, english);
      showOut(outEl, `<span class="flow-label">English · from ${escapeHtml(langName(language))}</span>
        <p class="flow-en">${escapeHtml(english)}</p>
        ${original ? `<p class="flow-orig">${escapeHtml(original)}</p>` : ""}`, "done");
      outEl.closest(".msg")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (error) {
      showOut(outEl, `<span class="flow-label">${icon("alert")} Couldn't read this</span><p class="flow-err">${escapeHtml(error.message)}</p>`, "error");
    }
  }

  function togglePlay(id, button) {
    const msg = messages.get(id);
    if (!msg?.audio) return;
    if (player?.id === id && !player.audio.paused) {
      player.audio.pause();
      return;
    }
    player?.audio.pause();
    const audio = new Audio(msg.audio);
    const article = button.closest(".msg");
    const setIcon = (playing) => {
      button.innerHTML = icon(playing ? "pause" : "play");
      article.classList.toggle("playing", playing);
    };
    audio.onplay = () => setIcon(true);
    audio.onpause = audio.onended = () => setIcon(false);
    audio.onerror = () => { setIcon(false); ctx.toast("This voice note file is missing."); };
    player = { id, audio };
    audio.play().catch(() => ctx.toast("Tap again to play."));
  }

  chatEl.addEventListener("click", (event) => {
    const play = event.target.closest("[data-play]");
    if (play) {
      togglePlay(play.dataset.play, play);
      if (!readingMode) return;
    }
    const article = event.target.closest(".msg");
    if (!article) return;
    if (!readingMode) {
      bubble.classList.remove("nudge");
      void bubble.offsetWidth;
      bubble.classList.add("nudge");
      ctx.toast("First tap the Flow button, then tap the message.");
      return;
    }
    const msg = messages.get(article.dataset.id);
    if (msg) translateMessage(msg, article.querySelector(".flow-out"));
  });
  chatEl.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && event.target.classList.contains("msg")) {
      event.preventDefault();
      event.target.click();
    }
  });
  bubble.addEventListener("click", () => setReading(!readingMode));
  root.querySelector("#open-paste").addEventListener("click", () => sheet.open("paste"));
  root.querySelector("#open-upload").addEventListener("click", () => sheet.open("upload"));

  return {
    onHide() { player?.audio.pause(); },
    setReading,
    translateAll: () => [...messages.values()].forEach((msg) => {
      const el = chatEl.querySelector(`[data-id="${CSS.escape(msg.id)}"] .flow-out`);
      if (el) translateMessage(msg, el);
    }),
  };
}
