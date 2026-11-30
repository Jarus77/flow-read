// Builds 16 kHz mono WAV "mic" tracks for Chrome's --use-file-for-fake-audio-capture, one per
// mic-driven demo slot, so the app hears the sample clips at the same moments the video plays them.
// t=0 of each WAV = the moment the app opens the mic (MIC_OPEN_S into the scene, see README-recording.md).
// Usage (from video/): node scripts/make-mic-tracks.mjs   -> prints the timeline and writes recording-audio/*.wav
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import path from 'node:path';

const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const plan = JSON.parse(readFileSync(path.join(VIDEO, 'src/plan.json'), 'utf8'));
const D = JSON.parse(readFileSync(path.join(VIDEO, 'src/durations.json'), 'utf8'));
export const MIC_OPEN_S = {live: 5.8, call: 2.0};
const APP_SPOKEN = new Set(['call-reply-1']); // played by the app's own TTS, not the mic

let sceneStart = 0;
for (const scene of plan.scenes) {
  let t = 0;
  const rows = [];
  for (const it of scene.items) {
    const d = it.kind === 'pause' ? it.s : D[it.id];
    if (it.kind !== 'pause') rows.push({kind: it.kind, id: it.id, start: t, end: t + d, text: it.text});
    t += d;
  }
  const dur = t + scene.tailPad;
  console.log(`\n## ${scene.id}  video ${sceneStart.toFixed(1)}-${(sceneStart + dur).toFixed(1)} s  (scene length ${dur.toFixed(1)} s)`);
  for (const r of rows) console.log(`  ${r.start.toFixed(1).padStart(5)}-${r.end.toFixed(1).padStart(5)}  ${r.kind.padEnd(9)} ${r.id}`);
  if (scene.slot && MIC_OPEN_S[scene.slot] !== undefined) {
    const open = MIC_OPEN_S[scene.slot];
    const clips = rows.filter((r) => r.kind === 'sample' && !APP_SPOKEN.has(r.id));
    const args = ['-y', '-loglevel', 'error'];
    const parts = [];
    clips.forEach((c, i) => {
      args.push('-i', path.join(VIDEO, '../samples', `${c.id}.wav`));
      const delayMs = Math.round((c.start - open) * 1000);
      parts.push(`[${i}:a]adelay=${delayMs}|${delayMs}[d${i}]`);
    });
    const tail = Math.max(...clips.map((c) => c.end)) - open + 20; // 20 s of trailing silence
    const mix = `${clips.map((_, i) => `[d${i}]`).join('')}amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${tail.toFixed(2)}[out]`;
    const out = path.join(VIDEO, 'recording-audio', `${scene.slot}-mic.wav`);
    args.push('-filter_complex', [...parts, mix].join(';'), '-map', '[out]', '-ac', '1', '-ar', '16000', out);
    execFileSync('/usr/local/bin/ffmpeg', args);
    console.log(`  mic opens at ${open} s -> wrote recording-audio/${scene.slot}-mic.wav (clip k starts at scene_start_k - ${open} s)`);
  }
  sceneStart += dur;
}
console.log(`\nTOTAL ${sceneStart.toFixed(1)} s`);
