// Chunked mic capture: a fresh MediaRecorder every ~4 s so each chunk is a standalone,
// decodable file (timeslice chunks lack container headers). Also reports input level.

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
export const SILENCE_PEAK = 0.012;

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

  const meter = () => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const value of samples) sum += value * value;
    const rms = Math.sqrt(sum / samples.length);
    peak = Math.max(peak, rms);
    onLevel(rms);
    frame = requestAnimationFrame(meter);
  };
  meter();

  const recordOne = () => {
    if (!running) return;
    const parts = [];
    const startedAt = Date.now();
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
    timer = setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, chunkMs);
  };
  recordOne();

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
