// Bottom sheet: paste any text, or upload any voice-note file, and read it in English.
import { apiPost, escapeHtml, langName, MAX_AUDIO_BYTES, transcribeBlob } from "./api.js";
import { icon } from "./icons.js";

const EXT_MIME = { opus: "audio/ogg", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", webm: "audio/webm", aac: "audio/aac", flac: "audio/flac" };

function mimeForFile(file) {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const type = (file.type || "").split(";")[0];
  return type && type.startsWith("audio/") && type !== "audio/opus" ? type : EXT_MIME[ext] || type || "audio/mpeg";
}

export function initSheet(root, ctx) {
  root.insertAdjacentHTML("beforeend", `
    <div class="sheet-backdrop" id="sheet" data-testid="sheet" hidden>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="sheet-head">
          <h2 id="sheet-title">Read anything in English</h2>
          <button class="icon-btn" type="button" id="sheet-close" data-testid="sheet-close" aria-label="Close">${icon("close")}</button>
        </div>
        <div class="seg" role="tablist">
          <button type="button" class="seg-btn" data-pane="paste" data-testid="sheet-tab-paste">Paste text</button>
          <button type="button" class="seg-btn" data-pane="upload" data-testid="sheet-tab-upload">Voice note</button>
        </div>
        <div class="pane" data-pane-body="paste">
          <label class="field-label" for="paste-input">Bengali, Hindi or Hinglish text</label>
          <textarea id="paste-input" data-testid="paste-input" rows="4" maxlength="4000" placeholder="e.g. bhaiya kal 10 baje site pe aa jana"></textarea>
          <button class="primary-btn" type="button" id="paste-submit" data-testid="paste-submit">${icon("wave")}<span>Read in English</span></button>
        </div>
        <div class="pane" data-pane-body="upload" hidden>
          <label class="drop" for="upload-input">
            ${icon("upload")}
            <strong>Choose a voice note</strong>
            <small>WhatsApp .opus / .ogg, .m4a, .mp3, .wav, .webm · max 3 MB</small>
          </label>
          <input id="upload-input" data-testid="upload-input" type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav,.webm,.aac" class="visually-hidden">
        </div>
        <div class="sheet-result" id="sheet-result" data-testid="sheet-result" aria-live="polite" hidden></div>
      </div>
    </div>`);

  const backdrop = root.querySelector("#sheet");
  const result = root.querySelector("#sheet-result");
  const pasteInput = root.querySelector("#paste-input");
  const submit = root.querySelector("#paste-submit");

  function showPane(name) {
    root.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.pane === name));
    root.querySelectorAll("[data-pane-body]").forEach((p) => { p.hidden = p.dataset.paneBody !== name; });
    result.hidden = true;
  }

  function show(html, state = "") {
    result.hidden = false;
    result.className = `sheet-result ${state}`;
    result.innerHTML = html;
  }

  const showError = (error) => show(`<p class="flow-err">${icon("alert")} ${escapeHtml(error.message)}</p>`, "error");
  const loading = (label) => show(`<span class="flow-label">${icon("wave")} ${escapeHtml(label)}</span><span class="shimmer"></span>`, "loading");

  submit.addEventListener("click", async () => {
    const text = pasteInput.value.trim();
    if (!text) return showError(new Error("Paste or type a message first."));
    submit.disabled = true;
    loading("Reading…");
    try {
      const data = await apiPost("/api/translate", { text });
      show(`<span class="flow-label">${icon("wave")} English · from ${escapeHtml(langName(data.detected_language))}</span>
        <p class="flow-en">${escapeHtml(data.english)}</p>`, "done");
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
    }
  });

  root.querySelector("#upload-input").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) return showError(new Error("That file is over 3 MB. Please send a shorter voice note."));
    loading(`Listening to ${file.name}…`);
    try {
      const data = await transcribeBlob(file, mimeForFile(file));
      if (!data.original) return showError(new Error("No speech found in that file."));
      show(`<span class="flow-label">${icon("wave")} English · from ${escapeHtml(langName(data.language))}</span>
        <p class="flow-en">${escapeHtml(data.english || data.warning || "Translation unavailable.")}</p>
        <p class="flow-orig">${escapeHtml(data.original)}</p>`, "done");
    } catch (error) {
      showError(error);
    }
  });

  root.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => showPane(b.dataset.pane)));
  const close = () => { backdrop.hidden = true; };
  root.querySelector("#sheet-close").addEventListener("click", close);
  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });

  return {
    open(pane = "paste") {
      backdrop.hidden = false;
      showPane(pane);
      if (pane === "paste") setTimeout(() => pasteInput.focus(), 50);
    },
    close,
  };
}
