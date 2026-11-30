# Flow Read: build spec (Wispr x Scaler HackOS, Round 2)

Deadline: **30 Nov 2026, 11:59 PM IST**. Ship over polish.

## Product, in one line
Flow Read is the *reading side* of Wispr Flow. For deaf and hard-of-hearing people in India who read English
well, it turns the Bengali, Hindi and Hinglish speech around them (voice notes, family talk, customer calls)
into clean, complete English text. Theme: **Everyday access for all**.

Founder story (use verbatim facts, don't embellish): the founder's brother is speech- and hearing-impaired.
His employers' WhatsApp group writes in Bengali, Hindi and Hinglish; he copies each message into Google
Translate every day. At home not everyone knows sign language; at family events he often has no one to
explain and feels left out. Many Zomato/Blinkit delivery partners are deaf and can't take customer calls
("3rd floor, left after the temple"). Mum and uncles from Bihar find typing hard, but everyone can speak.
**Voice is the input; English text is the output.**

## Three modes (all in one mobile-first web app)
1. **Read** – a mock WhatsApp-style work group ("Kolkata Site Team") with Bengali / Hindi / Hinglish text
   messages and voice notes. A floating round **Flow bubble** sits on top. Tap the bubble to turn on
   reading mode, then tap any message or voice note: clean English appears under it. Also: paste any
   text, or upload any voice-note file (WhatsApp .opus/.ogg, .m4a, .mp3, .wav, .webm).
2. **Live captions** – phone on the table, tap Start. Mic audio is cut into ~4 s chunks; each chunk is
   transcribed + translated; English captions stream in as big readable text, newest at bottom, with the
   original-language line small and grey under each. Font-size toggle (A / A+ / A++).
3. **Call captions** – delivery-partner scenario. A call screen ("Customer · +91 98xxx") with the phone on
   speaker. Customer speech becomes English captions. Quick-reply chips (e.g. "I'm at the gate",
   "Coming in 2 minutes", "Which floor?", "Please share location on WhatsApp", "I am deaf, I read your
   words as text. Please speak slowly.") plus a type-your-own box. Tapping a reply translates it into the
   customer's detected language (Hindi or Bengali, default Hindi) and **speaks it aloud** via TTS; the
   bubble shows both the English and the translated line.

Real telephony, a true Android overlay, and on-device models are **out of scope** (deck "Roadmap").

## Providers (env-driven, provider chain)
- Speech-to-text: **ElevenLabs Scribe** (`POST https://api.elevenlabs.io/v1/speech-to-text`, multipart,
  `model_id` scribe_v1 or newer, auto language detect) → fallback **OpenAI** transcription
  (`gpt-4o-transcribe` / `whisper-1`).
- Translation to English: **OpenAI** chat model (`OPENAI_MODEL`, default a fast current model such as
  `gpt-4.1-mini`; check `/v1/models`). Prompt: full, faithful, natural English; never summarise; keep
  names, numbers, floors, landmarks, times; handle code-mixed Hinglish/Banglish and romanised text.
- Reply translation (English → hi/bn): same OpenAI model.
- Text-to-speech for replies: **ElevenLabs** (`eleven_multilingual_v2` for Hindi; use a model that
  supports Bengali, e.g. `eleven_v3`, for Bengali; check docs) → fallback OpenAI TTS.
- Sarvam is NOT used (account has no credits).

Env vars (all optional; app must boot and show its main screen without any of them):
```
ELEVENLABS_API_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
ELEVENLABS_VOICE_ID_HI=          # optional, sensible default
ELEVENLABS_VOICE_ID_BN=          # optional
PORT=3000
RATE_LIMIT_PER_MIN=20            # per IP
DAILY_REQUEST_CAP=1500           # global, per server instance
MAX_AUDIO_SECONDS=120
```
Missing key → API returns `{ ok:false, error:"key not set", code:"KEY_NOT_SET" }` with 503 and the UI shows a
clear "Key not set: add ELEVENLABS_API_KEY or OPENAI_API_KEY to .env" banner. `/api/health` reports which
providers are configured (booleans only, never the key).

## API contract (JSON in, JSON out, envelope `{ ok, data, error }`)
- `GET  /api/health` → `{ ok:true, data:{ stt:"elevenlabs"|"openai"|null, translate:"openai"|null, tts:"elevenlabs"|"openai"|null } }`
- `POST /api/translate` `{ text }` → `{ data:{ english, detected_language } }`
- `POST /api/transcribe` `{ audio_base64, mime }` → `{ data:{ original, language, english } }`
  (transcribe then translate in one call; empty/silent audio returns `original:""` and the UI skips it)
- `POST /api/reply` `{ text, target_language:"hi"|"bn" }` → `{ data:{ translated, audio_base64, mime:"audio/mpeg" } }`

Audio goes as base64 JSON so the same handlers run on Vercel (4.5 MB body limit → reject > 3 MB audio with
a friendly error). Validate every input. Rate-limit per IP + daily cap (in-memory is fine).

## Code layout (one codebase, two runtimes)
```
server.mjs            node:http (or express) server: serves public/ and mounts api handlers (Docker/local)
api/[...path].mjs     Vercel catch-all function delegating to the same router (see ~/Downloads/super-meme)
lib/router.mjs        route table → handlers
lib/providers/*.mjs   elevenlabs.mjs, openai.mjs
lib/validate.mjs, lib/ratelimit.mjs, lib/config.mjs
public/               index.html, styles.css, app.js (+ small modules), demo-chat.json, samples/*.mp3
tests/                node --test unit tests (validation, router, provider chain with mocked fetch)
Dockerfile, docker-compose.yml (service on 3000, env_file optional: `required: false`), .env.example
vercel.json, README.md
samples/              demo audio clips (also copied to public/samples)
deck/                 deck.html → Flow-Read-Deck.pdf
video/                Remotion project for the YouTube demo
```
Vanilla JS, no build step for the app. Node 22, ES modules. Keep files < 400 lines.

## Design
Calm, high-contrast, large type (accessibility product: min 18px body, captions 28px+). Light theme
default with dark mode. Accent: a warm teal. Phone-frame layout centred on desktop (max-width ~430px),
full-bleed on phones. Bottom tab bar: Read · Live · Call. Clear icons (inline SVG, no icon fonts).
Not affiliated with Wispr; say "inspired by Wispr Flow" only in README/deck, never use Wispr's logo.
