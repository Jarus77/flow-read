// Shared speech pipeline for Live and Call: mic chunks (or demo sample clips) -> /api/transcribe -> caption.
import { createQueue, transcribeBlob } from "./api.js";
import { SILENCE_PEAK, startChunkRecorder } from "./recorder.js";

export function createCapture({ onCaption, onError, onLevel = () => {}, onBusy = () => {}, shouldDrop = () => false }) {
  let recorder = null;
  let sampleRun = 0;

  const queue = createQueue(async ({ blob, mime }) => {
    onBusy(true);
    try {
      const data = await transcribeBlob(blob, mime);
      if (data.original) onCaption(data);
    } catch (error) {
      onError(error);
    } finally {
      onBusy(queue.pending > 1);
    }
  });

  async function startMic(chunkMs = 4000) {
    recorder = await startChunkRecorder({
      chunkMs,
      onLevel,
      onChunk: (blob, meta) => {
        if (meta.peak < SILENCE_PEAK || blob.size < 1200 || shouldDrop(meta)) return; // skip silence/self-echo
        if (!queue.push({ blob })) onError(new Error("Falling behind: skipped a few seconds of audio."));
      },
    });
  }

  function stopMic() {
    recorder?.stop();
    recorder = null;
  }

  // Demo helper: play sample clips out loud and caption each one, in order.
  let currentSample = null;

  async function playSamples(urls, { onStart = () => {} } = {}) {
    const run = ++sampleRun;
    for (const url of urls) {
      if (run !== sampleRun) return;
      let blob;
      try {
        const response = await fetch(url);
        if (!response.ok) continue;
        blob = await response.blob();
      } catch {
        continue;
      }
      onStart(url);
      const audio = new Audio(URL.createObjectURL(blob));
      currentSample = audio;
      const ended = new Promise((resolve) => { audio.onended = resolve; audio.onerror = resolve; audio.onpause = resolve; });
      audio.play().catch(() => {});
      const captioned = (async () => {
        onBusy(true);
        try {
          const data = await transcribeBlob(blob, "audio/mpeg");
          if (data.original && run === sampleRun) onCaption(data);
        } catch (error) {
          onError(error);
        } finally {
          onBusy(false);
        }
      })();
      await Promise.all([ended, captioned]);
    }
  }

  function stopSamples() {
    sampleRun += 1;
    currentSample?.pause();
    currentSample = null;
  }

  return { startMic, stopMic, playSamples, stopSamples, get listening() { return Boolean(recorder); } };
}
