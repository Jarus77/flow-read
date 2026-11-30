// Generates missing narration clips (ElevenLabs) and measures every audio file the plan uses.
// Usage (from video/): node --env-file=../.env scripts/gen-audio.mjs
// Never regenerates an existing file unless FORCE=<id,...> is set. Writes src/durations.json.
// Narration: the TTS text is plan.json `text` (Hindi words in Devanagari, English words in Latin script).
// The raw take goes to public/narration/raw/, then ffmpeg loudness-normalises it to -19 LUFS into
// public/narration/. Set TEMPO=1.03 etc. to speed up (keep it at or under 1.05).
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const plan = JSON.parse(readFileSync(path.join(VIDEO, 'src/plan.json'), 'utf8'));
const NARRATOR = 'pzxut4zZz4GImZNlqQ3H'; // Raju: young, Indian accent, conversational (shared voice)
const TEMPO = Number(process.env.TEMPO || '1');
if (TEMPO > 1.05) throw new Error('TEMPO above 1.05 sounds rushed');
const APP_VOICE_HI = 'gHu9GtaHOXcSqFTK06ux'; // Anjali, stands in for the app's Hindi reply voice
const EXTRA = {
  'call-reply-1': {voice: APP_VOICE_HI, text: 'मैं गेट पर हूँ।', english: "I'm at the gate."}
};
const force = new Set((process.env.FORCE || '').split(',').filter(Boolean));
let charsUsed = 0;

async function tts(voice, text, out, settings) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`,
    {method: 'POST',
      headers: {'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({text, model_id: 'eleven_multilingual_v2',
        voice_settings: settings ?? {stability: 0.6, similarity_boost: 0.75, style: 0.1, speed: 1.0}})});
  if (!res.ok) throw new Error(`TTS failed for ${path.basename(out)}: ${res.status} ${await res.text()}`);
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  charsUsed += text.length;
  console.log(`generated ${path.basename(out)} (${text.length} chars)`);
}

const dur = (f) => Number(Number(execFileSync('/usr/local/bin/ffprobe', ['-v', 'error',
  '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim()).toFixed(3));

async function main() {
  const durations = {};
  const missing = [];
  for (const scene of plan.scenes) {
    for (const item of scene.items) {
      if (item.kind === 'pause') continue;
      const rel = item.kind === 'narration' ? `narration/${item.id}.mp3` : `audio/${item.id}.mp3`;
      const file = path.join(VIDEO, 'public', rel);
      try {
        if (!existsSync(file) || force.has(item.id)) {
          if (item.kind === 'narration') {
            const raw = path.join(VIDEO, 'public/narration/raw', `${item.id}.mp3`);
            // Lower stability and no style boost read less like an announcer.
            await tts(NARRATOR, item.text, raw, {stability: 0.4, similarity_boost: 0.75, style: 0.05, use_speaker_boost: true, speed: 1.0});
            execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af',
              `${TEMPO !== 1 ? `atempo=${TEMPO},` : ''}loudnorm=I=-19:TP=-1.5:LRA=11`, '-ar', '44100', '-b:a', '128k', file]);
          }
          else if (EXTRA[item.id]) await tts(EXTRA[item.id].voice, EXTRA[item.id].text, file);
        }
      } catch (e) {
        console.error(e.message);
        missing.push(item.id);
        continue;
      }
      if (existsSync(file)) durations[item.id] = dur(file);
      else missing.push(item.id);
    }
  }
  writeFileSync(path.join(VIDEO, 'src/durations.json'), JSON.stringify(durations, null, 2) + '\n');
  const manifest = JSON.parse(readFileSync(path.join(VIDEO, '../samples/manifest.json'), 'utf8'));
  const samples = Object.fromEntries(manifest.clips.map((c) =>
    [c.id, {language: c.language, original: c.original, english: c.english}]));
  for (const [id, x] of Object.entries(EXTRA)) samples[id] = {language: 'hi', original: x.text, english: x.english};
  writeFileSync(path.join(VIDEO, 'src/samples.json'), JSON.stringify(samples, null, 2) + '\n');
  console.log(`chars used this run: ${charsUsed}`);
  if (missing.length) console.log(`MISSING audio: ${missing.join(', ')}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
