// Generates demo audio clips with ElevenLabs TTS, makes 16 kHz mono WAV copies,
// sanity-checks each clip with OpenAI gpt-4o-transcribe, and writes manifest.json.
// Usage: node --env-file=.env samples/generate-samples.mjs   (run from repo root)
// Existing mp3s are reused (never regenerated) unless FORCE=<id> is set.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PUB = path.join(ROOT, 'public/samples');
const WAV = path.join(ROOT, 'samples');
const FFMPEG = '/usr/local/bin/ffmpeg';
const FFPROBE = '/usr/local/bin/ffprobe';

const V = {
  sunil: '2I56yvR6ubAyIbBlNfn7', // Bunty (hi, young male)
  ranjit: 'bfMUJiA14KTxVfym025s', // Tanvir (bn, male)
  mum: 'MaJjkQJkKTqVB1XVQopL', // Devika (hi, middle-aged female)
  mashi: 'ersfAjrmSe390RN4j9pI', // Malti K (bengali accent, female)
  customer: 'pzxut4zZz4GImZNlqQ3H' // Raju (indian, natural conversational)
};

export const CLIPS = [
  {id: 'sunil-voice-note', voice: V.sunil, lang: 'hi', speaker: 'Sunil (chat voice note)',
    text: 'भैया, सीमेंट के बीस बोरे आज दोपहर दो बजे तक आ जाएंगे। गेट नंबर दो पर उतरवाना, एक नंबर वाला गेट बंद है।',
    english: 'Bhaiya, twenty bags of cement will arrive by 2 pm today. Get them unloaded at gate number 2; gate number 1 is closed.'},
  {id: 'ranjit-voice-note', voice: V.ranjit, lang: 'bn', speaker: 'Ranjit da (chat voice note)',
    text: 'শোনো, কাল সকাল আটটায় প্লাম্বার আসবে। তুমি চাবিটা নিয়ে সাড়ে সাতটার মধ্যে চলে এসো, আমার আসতে একটু দেরি হবে।',
    english: "Listen, the plumber is coming tomorrow at 8 in the morning. Bring the key and come by 7:30; I'll be a little late."},
  {id: 'live-family-1', voice: V.mum, lang: 'hi', speaker: 'Mum',
    text: 'बेटा, इतवार को पिंकी दीदी की शादी है। हम सब सुबह सात बजे निकलेंगे।',
    english: "Son, Pinki didi's wedding is on Sunday. We will all leave at seven in the morning."},
  {id: 'live-family-2', voice: V.mum, lang: 'hi', speaker: 'Mum',
    text: 'तू ऊ नीला कुर्ता पहन लेना, जो मामा जी दिवाली पर दिए थे।',
    english: 'Wear that blue kurta, the one Mama ji gave you at Diwali.'},
  {id: 'live-family-3', voice: V.mum, lang: 'hi', speaker: 'Mum',
    text: 'नानी की तबीयत ठीक नहीं है, उनसे धीरे-धीरे और प्यार से मिलना।',
    english: 'Nani is not well, so meet her gently and with love.'},
  {id: 'live-family-4', voice: V.mashi, lang: 'bn', speaker: 'Mashi (aunt)',
    text: 'খাওয়ার পরে আমরা সবাই একসাথে ছবি তুলব, তুমি আগে চলে যেও না।',
    english: "After the meal we'll all take a photo together, so don't leave early."},
  {id: 'call-customer-1', voice: V.customer, lang: 'hi', speaker: 'Customer',
    text: 'हेलो भैया, हाँ मैंने ही ऑर्डर किया है। थर्ड फ्लोर, बी विंग।',
    english: 'Hello bhaiya, yes, I placed the order. Third floor, B wing.'},
  {id: 'call-customer-2', voice: V.customer, lang: 'hi', speaker: 'Customer',
    text: 'गेट से अंदर आके लेफ्ट साइड मुड़ जाना, मंदिर के बाद वाली बिल्डिंग है। लिफ्ट खराब है, सीढ़ी से आना पड़ेगा।',
    english: 'Come in through the gate and turn left; it is the building after the temple. The lift is broken, you will have to take the stairs.'},
  {id: 'call-customer-3', voice: V.customer, lang: 'hi', speaker: 'Customer (after rider replies)',
    text: 'अच्छा, गार्ड को बोलो फ्लैट तीन सौ दो, वो अंदर आने देगा।',
    english: 'Okay, tell the guard flat 302, he will let you in.'}
];

const FULL = [
  {id: 'live-family-full', parts: ['live-family-1', 'live-family-2', 'live-family-3', 'live-family-4']},
  {id: 'call-customer-full', parts: ['call-customer-1', 'call-customer-2', 'call-customer-3']}
];

const GAP_S = 1.0;

async function tts(clip) {
  const model = clip.lang === 'bn' ? 'eleven_v3' : 'eleven_multilingual_v2';
  const voice_settings = model === 'eleven_v3'
    ? {stability: 0.5, similarity_boost: 0.75}
    : {stability: 0.5, similarity_boost: 0.75, style: 0.2};
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${clip.voice}?output_format=mp3_44100_128`,
    {method: 'POST',
      headers: {'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({text: clip.text, model_id: model, voice_settings})});
  if (!res.ok) throw new Error(`TTS ${clip.id} failed: ${res.status} ${await res.text()}`);
  return {buf: Buffer.from(await res.arrayBuffer()), model};
}

async function transcribe(file) {
  const fd = new FormData();
  fd.append('model', 'gpt-4o-transcribe');
  fd.append('file', new Blob([readFileSync(file)], {type: 'audio/mpeg'}), path.basename(file));
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST', headers: {Authorization: `Bearer ${process.env.OPENAI_API_KEY}`}, body: fd});
  if (res.ok) return `[openai] ${(await res.json()).text}`;
  return scribe(file);
}

// Fallback check with ElevenLabs Scribe (used when the OpenAI account is unavailable).
async function scribe(file) {
  const fd = new FormData();
  fd.append('model_id', 'scribe_v1');
  fd.append('file', new Blob([readFileSync(file)], {type: 'audio/mpeg'}), path.basename(file));
  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST', headers: {'xi-api-key': process.env.ELEVENLABS_API_KEY}, body: fd});
  if (!res.ok) return `ERROR ${res.status}`;
  const j = await res.json();
  return `[scribe ${j.language_code}] ${j.text}`;
}

const dur = (f) => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration',
  '-of', 'csv=p=0', f]).toString().trim());

function toWav(mp3, wav) {
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', mp3, '-ac', '1', '-ar', '16000', wav]);
}

function concat(parts, outWav, outMp3) {
  const args = ['-y', '-loglevel', 'error'];
  const filters = [];
  parts.forEach((p, i) => {
    args.push('-i', path.join(WAV, `${p}.wav`));
    filters.push(`[${i}:a]apad=pad_dur=${GAP_S}[a${i}]`);
  });
  const lead = `anullsrc=r=16000:cl=mono,atrim=duration=${GAP_S}[lead]`;
  const chain = `[lead]${parts.map((_, i) => `[a${i}]`).join('')}concat=n=${parts.length + 1}:v=0:a=1[out]`;
  args.push('-filter_complex', [lead, ...filters, chain].join(';'), '-map', '[out]', '-ac', '1', '-ar', '16000', outWav);
  execFileSync(FFMPEG, args);
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', outWav, '-b:a', '128k', outMp3]);
}

async function main() {
  mkdirSync(PUB, {recursive: true});
  const force = new Set((process.env.FORCE || '').split(',').filter(Boolean));
  const prev = existsSync(path.join(WAV, 'manifest.json'))
    ? JSON.parse(readFileSync(path.join(WAV, 'manifest.json'), 'utf8')) : {clips: []};
  const prevById = Object.fromEntries(prev.clips.map((c) => [c.id, c]));
  const out = [];
  for (const clip of CLIPS) {
    const mp3 = path.join(PUB, `${clip.id}.mp3`);
    const wav = path.join(WAV, `${clip.id}.wav`);
    let model = prevById[clip.id]?.model;
    if (!existsSync(mp3) || force.has(clip.id)) {
      const r = await tts(clip);
      writeFileSync(mp3, r.buf);
      model = r.model;
      console.log(`generated ${clip.id} (${model})`);
    }
    toWav(mp3, wav);
    const pc = prevById[clip.id]?.transcription_check;
    const check = force.has(clip.id) || !pc || pc.startsWith("ERROR")
      ? await transcribe(mp3) : prevById[clip.id].transcription_check;
    out.push({id: clip.id, mp3: `public/samples/${clip.id}.mp3`, wav: `samples/${clip.id}.wav`,
      language: clip.lang, speaker: clip.speaker, model, original: clip.text, english: clip.english,
      duration_s: Number(dur(mp3).toFixed(2)), transcription_check: check});
    console.log(clip.id, out.at(-1).duration_s, '|', check);
  }
  const fulls = FULL.map((f) => {
    const wav = path.join(WAV, `${f.id}.wav`);
    const mp3 = path.join(PUB, `${f.id}.mp3`);
    concat(f.parts, wav, mp3);
    let t = GAP_S;
    const offsets = f.parts.map((p) => {
      const c = out.find((x) => x.id === p);
      const o = {id: p, start_s: Number(t.toFixed(2)), end_s: Number((t + c.duration_s).toFixed(2))};
      t += c.duration_s + GAP_S;
      return o;
    });
    return {id: f.id, wav: `samples/${f.id}.wav`, mp3: `public/samples/${f.id}.mp3`,
      duration_s: Number(dur(wav).toFixed(2)), leading_silence_s: GAP_S, gap_s: GAP_S, segments: offsets};
  });
  writeFileSync(path.join(WAV, 'manifest.json'), JSON.stringify({
    note: 'Demo clips generated with ElevenLabs TTS. WAVs are 16 kHz mono for Chrome --use-file-for-fake-audio-capture.',
    clips: out, concatenated: fulls}, null, 2) + '\n');
  console.log('full:', fulls.map((f) => `${f.id} ${f.duration_s}s`).join(', '));
}

main().catch((e) => { console.error(e.message); process.exit(1); });
