// Chunked mic capture: a fresh MediaRecorder per chunk so each chunk is a standalone,
// decodable file (timeslice chunks lack container headers). A chunk ends at a pause in speech
// (so sentences aren't cut mid-word), or at MAX_CHUNK_MS. Also reports input level.

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
export const SILENCE_PEAK = 0.012;
const SPEECH_RMS = 0.02; // above this (or 3x the room's noise floor) counts as speech
const PAUSE_MS = 650; // this much quiet after speech ends a chunk
const MIN_CHUNK_MS = 1200;
const MAX_CHUNK_MS = 9000;

export function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export function micSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
}

export async function startChunkRecorder({ chunkMs = 4000, onChunk, onLevel = () => {} }) {
  if (!micSupported()) throw new Error("This browser can't record audio. Try Chrome or Safari.");
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new Error("Microphone permission was blocked. Allow the mic and try again.");
  }
  const mime = pickMime();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  audioCtx.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let peak = 0;
  let running = true;
  let recorder;
  let timer;
  let frame;
  let chunkStart = 0;
  let heardSpeech = false;
  let lastSpeechAt = 0;
  let noiseFloor = 0.005;

  const cut = () => { if (recorder && recorder.state === "recording") recorder.stop(); };

  const meter = () => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const value of samples) sum += value * value;
    const rms = Math.sqrt(sum / samples.length);
    peak = Math.max(peak, rms);
    onLevel(rms);
    const now = Date.now();
    const isSpeech = rms > Math.max(SPEECH_RMS, noiseFloor * 3);
    if (isSpeech) { heardSpeech = true; lastSpeechAt = now; } else noiseFloor = noiseFloor * 0.98 + rms * 0.02;
    const elapsed = now - chunkStart;
    if (heardSpeech && elapsed > MIN_CHUNK_MS && now - lastSpeechAt > PAUSE_MS) cut(); // end of a sentence
    else if (!heardSpeech && elapsed > chunkMs) cut(); // nothing said: recycle the chunk
    frame = requestAnimationFrame(meter);
  };

  const recordOne = () => {
    if (!running) return;
    const parts = [];
    const startedAt = Date.now();
    chunkStart = startedAt;
    heardSpeech = false;
    peak = 0;
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    recorder.ondataavailable = (event) => { if (event.data?.size) parts.push(event.data); };
    recorder.onstop = () => {
      const chunkPeak = peak;
      const type = (recorder.mimeType || mime || "audio/webm").split(";")[0];
      recordOne();
      if (parts.length) onChunk(new Blob(parts, { type }), { peak: chunkPeak, startedAt, endedAt: Date.now() });
    };
    recorder.start();
    clearTimeout(timer);
    timer = setTimeout(cut, MAX_CHUNK_MS);
  };
  recordOne();
  meter();

  return {
    stop() {
      running = false;
      clearTimeout(timer);
      if (recorder && recorder.state !== "inactive") recorder.stop();
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
      audioCtx.close().catch(() => {});
    },
  };
}
