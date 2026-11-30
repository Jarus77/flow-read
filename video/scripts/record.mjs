// Records the three phone-screen slots of the demo video with Playwright and converts them to
// video/public/recordings/{read,live,call}.mp4 (H.264, 30 fps, muted, trimmed to slot length + 1 s).
// Timing follows video/README-recording.md; every action, API call and on-screen result is logged
// (seconds from scene t = 0) to video/recordings-log.json.
//
// Usage (from the repo root):  node video/scripts/record.mjs [--slot read|live|call ...] [--headed]
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { pageInstrumentation } from "./record-page.mjs";
import { SLOTS } from "./record-slots.mjs";

const VIDEO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = path.resolve(VIDEO_DIR, "..");
const OUT_DIR = path.join(VIDEO_DIR, "public/recordings");
const RAW_DIR = path.join(VIDEO_DIR, "out/recordings-raw");
const LOG_FILE = path.join(VIDEO_DIR, "recordings-log.json");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const VIEWPORT = { width: 390, height: 844 };
// Chrome screencast frames are capped at CSS pixels (a larger recordVideo size only pads the frame),
// so the video is 390 x 844. Rendering at scale 2 still gives smoother text after downsampling.
const SCALE = 2;
const SYNC_FLASH_BEFORE_S = 1.2; // magenta frame shown this long before scene t = 0 (cut by -ss)
const SYNC_FLASH_MS = 400;
const TAIL_S = 1.0; // README: keep slot + 1 s
const SETTLE_MS = 1200;

function parseArgs(argv) {
  const slots = [];
  let headed = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--slot") slots.push(...String(argv[++i] || "").split(","));
    else if (argv[i].startsWith("--slot=")) slots.push(...argv[i].slice(7).split(","));
    else if (argv[i] === "--headed") headed = true;
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  const chosen = slots.length ? slots.filter(Boolean) : Object.keys(SLOTS);
  const bad = chosen.filter((s) => !SLOTS[s]);
  if (bad.length) throw new Error(`Unknown slot(s): ${bad.join(", ")}. Use read, live or call.`);
  return { slots: chosen, headed };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startAppServer() {
  const port = await freePort();
  const child = spawn("env", ["-u", "ANTHROPIC_API_KEY", "node", "--env-file-if-exists=.env", "server.mjs"], {
    cwd: REPO,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", RATE_LIMIT_PER_MIN: "200" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const serverLog = [];
  child.stderr.on("data", (d) => serverLog.push(String(d).trim()));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("App server did not start within 15 s.")), 15_000);
    child.stdout.on("data", (d) => {
      serverLog.push(String(d).trim());
      if (String(d).includes("ready at")) { clearTimeout(timer); resolve(); }
    });
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error(`App server exited (${code}): ${serverLog.join(" | ")}`)); });
  });
  return { base: `http://127.0.0.1:${port}`, stop: () => child.kill("SIGTERM"), serverLog };
}

const round = (n) => Math.round(n * 100) / 100;

function trackApi(page, api) {
  const started = new Map();
  page.on("request", (req) => {
    if (new URL(req.url()).pathname.startsWith("/api/")) started.set(req, Date.now());
  });
  const finish = async (req, failed) => {
    if (!started.has(req)) return;
    const end = Date.now();
    const entry = { path: new URL(req.url()).pathname, startWall: started.get(req), endWall: end, latency: round((end - started.get(req)) / 1000) };
    started.delete(req);
    if (failed) entry.failed = req.failure()?.errorText || "failed";
    try {
      const res = await req.response();
      entry.status = res?.status();
      const body = res ? await res.json() : null;
      if (body) {
        entry.ok = body.ok;
        if (body.code) entry.code = body.code;
        if (body.error) entry.error = String(body.error).slice(0, 200);
        const d = body.data || {};
        if (d.warning) entry.warning = String(d.warning).slice(0, 200);
        if (d.audio_base64) entry.audioBase64Chars = d.audio_base64.length;
        for (const k of ["original", "english", "translated", "language", "stt", "translate", "tts"]) {
          if (d[k] !== undefined) entry[k] = typeof d[k] === "string" ? d[k].slice(0, 200) : d[k];
        }
      }
    } catch { /* body gone (page closed) */ }
    api.push(entry);
  };
  page.on("requestfinished", (req) => finish(req, false));
  page.on("requestfailed", (req) => finish(req, true));
  // Requests still in flight (call before closing the page): logged as unfinished.
  return () => [...started].forEach(([req, startWall]) => {
    api.push({ path: new URL(req.url()).pathname, startWall, endWall: Date.now(), latency: null, unfinished: true });
    started.delete(req);
  });
}

// Find the magenta sync flash in the raw webm; returns its start time in seconds (or null).
function findSyncFlash(webm) {
  const fps = 100;
  const raw = execFileSync(FFMPEG, ["-v", "error", "-i", webm, "-vf", `fps=${fps},scale=4:4`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    { maxBuffer: 1 << 28 });
  const frame = 4 * 4 * 3;
  for (let i = 0; i * frame < raw.length; i += 1) {
    const o = i * frame + (5 * 3); // pixel (1,1)
    if (raw[o] > 200 && raw[o + 1] < 60 && raw[o + 2] > 200) return i / fps;
  }
  return null;
}

function probeDuration(file) {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());
}

function convert(webm, mp4, leadIn, slotLength) {
  execFileSync(FFMPEG, ["-y", "-v", "error", "-ss", leadIn.toFixed(3), "-i", webm, "-t", (slotLength + TAIL_S).toFixed(2),
    "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart", mp4]);
}

async function recordSlot(name, base, { headed, serverLog }) {
  const serverLogFrom = serverLog.length;
  const slot = SLOTS[name];
  const args = ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
  if (slot.mic) args.push(`--use-file-for-fake-audio-capture=${path.join(VIDEO_DIR, "recording-audio", slot.mic)}`);
  const browser = await chromium.launch({ headless: !headed, args });
  const context = await browser.newContext({
    viewport: VIEWPORT, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, colorScheme: "light",
    recordVideo: { dir: RAW_DIR, size: VIEWPORT },
  });
  await context.grantPermissions(["microphone"], { origin: base });
  let sceneStart = Infinity;
  const rel = (wall) => round((wall - sceneStart) / 1000);
  const events = [];
  const api = [];
  const warnings = [];
  await context.exposeBinding("__recLog", (_src, ev) => events.push(ev));
  await context.addInitScript(pageInstrumentation, { stubReplyAudio: Boolean(slot.stubReplyAudio) });

  const page = await context.newPage();
  const videoStartWall = Date.now();
  const flushPendingApi = trackApi(page, api);
  page.on("pageerror", (err) => warnings.push(`pageerror: ${err.message}`));
  await page.goto(`${base}/?demo=1#${slot.hash}`); // ?demo=1: no first-visit welcome card
  await page.getByTestId(slot.readyTestId).waitFor({ state: "visible", timeout: 15_000 });
  await page.waitForFunction(() => document.querySelector("#status-pill")?.dataset.state !== "loading", null, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(SETTLE_MS);

  // Sync flash, then scene t = 0.
  await page.evaluate((ms) => {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#ff00ff";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }, SYNC_FLASH_MS);
  const flashWall = Date.now();
  sceneStart = flashWall + SYNC_FLASH_BEFORE_S * 1000;
  const waitUntil = async (t) => {
    const ms = sceneStart + t * 1000 - Date.now();
    if (ms > 0) await page.waitForTimeout(ms);
  };
  // getUserMedia latency in headless Chromium varies (0.3-1.1 s seen) and the fake-mic file starts when
  // it resolves. A cue with micOpenAt re-anchors scene t = 0 so the mic opens exactly at that scene time;
  // earlier actions just land a little earlier in the cut. Later cues follow the new anchor.
  const waitForMicOpen = async (after) => {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const ev = events.find((e) => e.type === "gum-open" && e.at >= after);
      if (ev) return ev.at;
      await page.waitForTimeout(10);
    }
    return null;
  };

  const rawActions = [];
  for (const cue of slot.cues) {
    await waitUntil(cue.t);
    const begin = Date.now();
    const entry = { t: cue.t, beginWall: begin, action: cue.label };
    try {
      await cue.run(page);
      entry.doneWall = Date.now();
    } catch (error) {
      entry.error = error.message.split("\n")[0];
      warnings.push(`cue "${cue.label}" failed: ${entry.error}`);
    }
    if ((begin - sceneStart) / 1000 - cue.t > 0.25) warnings.push(`cue "${cue.label}" started ${round((begin - sceneStart) / 1000 - cue.t)} s late`);
    if (cue.micOpenAt !== undefined && !entry.error) {
      const openWall = await waitForMicOpen(begin);
      if (openWall === null) warnings.push(`mic did not open within 5 s of "${cue.label}"`);
      else {
        entry.micLatency = round((openWall - begin) / 1000);
        const newStart = openWall - cue.micOpenAt * 1000;
        entry.reanchor = round((newStart - sceneStart) / 1000);
        sceneStart = newStart;
      }
    }
    rawActions.push(entry);
  }
  await waitUntil(slot.length + TAIL_S + 0.5);
  const closeWall = Date.now();
  flushPendingApi();
  const video = page.video();
  await context.close();
  await browser.close();

  const webm = path.join(RAW_DIR, `${name}.webm`);
  renameSync(await video.path(), webm);
  const flashAt = findSyncFlash(webm);
  const duration = probeDuration(webm);
  const leadInFromClock = (sceneStart - videoStartWall) / 1000;
  const leadInFromEnd = duration - (closeWall - sceneStart) / 1000;
  const leadIn = flashAt !== null ? flashAt + (sceneStart - flashWall) / 1000 : leadInFromEnd;
  if (flashAt === null) warnings.push("sync flash not found in the webm; used end-aligned lead-in");
  const mp4 = path.join(OUT_DIR, `${name}.mp4`);
  convert(webm, mp4, leadIn, slot.length);

  const result = {
    slot: name, recordedAt: new Date().toISOString(), slotLength: slot.length, mp4: path.relative(REPO, mp4),
    mp4Duration: round(probeDuration(mp4)), rawWebm: path.relative(REPO, webm), rawDuration: round(duration),
    leadIn: { used: round(leadIn), syncFlash: flashAt === null ? null : round(flashAt + (sceneStart - flashWall) / 1000), clock: round(leadInFromClock), endAligned: round(leadInFromEnd) },
    actions: rawActions.map(({ beginWall, doneWall, ...a }) => ({ ...a, actual: rel(beginWall), ...(doneWall ? { done: rel(doneWall) } : {}) })),
    api: api.sort((a, b) => a.startWall - b.startWall).map(({ startWall, endWall, ...a }) => ({ start: rel(startWall), end: rel(endWall), ...a })), events: events.map(({ at, t, ...e }) => ({ t: rel(at), ...e })).sort((a, b) => a.t - b.t),
  };
  result.serverLog = serverLog.slice(serverLogFrom);
  result.checks = slot.checks(result);
  for (const c of result.checks) if (!c.ok) warnings.push(`check failed: ${c.name} (${c.detail})`);
  result.warnings = warnings;
  return result;
}

function printSummary(r) {
  console.log(`\n== ${r.slot}: ${r.mp4} (${r.mp4Duration} s, slot ${r.slotLength} s, lead-in ${r.leadIn.used} s)`);
  for (const a of r.actions) console.log(`  action  ${String(a.actual).padStart(6)}  (cue ${a.t})  ${a.action}${a.micLatency !== undefined ? `  [mic opened +${a.micLatency}s, re-anchored ${a.reanchor}s]` : ""}${a.error ? `  ERROR ${a.error}` : ""}`);
  for (const a of r.api) {
    const tag = a.unfinished ? "STILL PENDING at end of slot" : a.ok ? "ok" : `${a.code || a.failed || a.status}`;
    console.log(`  api     ${String(a.start).padStart(6)} -> ${String(a.end).padStart(6)}  ${a.latency}s  ${a.path} ${tag}${a.warning ? " (warning)" : ""}`);
  }
  for (const c of r.checks) console.log(`  check   ${c.ok ? "PASS" : "FAIL"}  ${c.name}: ${c.detail}`);
  for (const w of r.warnings) console.log(`  WARN    ${w}`);
}

async function main() {
  const { slots, headed } = parseArgs(process.argv.slice(2));
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(RAW_DIR, { recursive: true });
  const server = await startAppServer();
  console.log(`App server at ${server.base}`);
  const log = existsSync(LOG_FILE) ? JSON.parse(readFileSync(LOG_FILE, "utf8")) : { slots: {} };
  try {
    for (const name of slots) {
      console.log(`Recording ${name} (${SLOTS[name].length} s)...`);
      const result = await recordSlot(name, server.base, { headed, serverLog: server.serverLog });
      log.slots[name] = result;
      log.updatedAt = new Date().toISOString();
      writeFileSync(LOG_FILE, `${JSON.stringify(log, null, 2)}\n`);
      printSummary(result);
    }
  } finally {
    server.stop();
  }
  console.log(`\nLog: ${path.relative(REPO, LOG_FILE)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
