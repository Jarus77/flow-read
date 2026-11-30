# Flow Read

**For deaf and hard-of-hearing people in India.**

Most of everyday life in India happens in speech: family functions, work groups full of voice notes, phone calls. For a deaf person who reads English well, the people around them still talk in Hindi, Bengali and Hinglish, so they get left out. Flow Read listens to that speech and shows it as clean, complete English text, so a deaf person can follow the conversation themselves instead of waiting for someone to explain. Theme: *Everyday access for all*.

I'm building it for my brother, who is speech- and hearing-impaired. At family events he relies on someone to explain what is being said, and often there is no one, so he feels left out. At home not everyone knows sign language, so we write things on paper or on WhatsApp. At work, his employers' WhatsApp group is in Bengali, Hindi and Hinglish, and every day he copies each message into Google Translate. Many deaf delivery partners have the same problem with customer calls and ask strangers to listen for them.

Voice is the input because the people around him can all speak, even those who find typing hard. English text is the output.

- Demo video: <!-- VIDEO_LINK -->
- Live app: https://flow-read-kappa.vercel.app
- Deck: [deck/Flow-Read-Deck.pdf](deck/Flow-Read-Deck.pdf)

## The three modes

| Mode | What it does |
|---|---|
| **Read** | A WhatsApp-style work group ("Kolkata Site Team") with Bengali, Hindi and Hinglish texts and voice notes. Tap the floating **Flow bubble** to turn on reading mode, then tap any message or voice note to see clean English under it. You can also paste any text or upload any voice-note file (.opus/.ogg, .m4a, .mp3, .wav, .webm, max 3 MB). |
| **Live** | Put the phone on the table and tap **Start**. The mic audio is cut into ~4 s chunks, and each chunk is transcribed and translated. English captions appear in large type, with the original line small and grey under each one. Text size is adjustable (A / A+ / A++). |
| **Call** | For deaf delivery partners. Put the call on speaker and the customer's speech becomes English captions ("3rd floor, B wing, left after the temple"). Tap a quick reply or type your own: it is translated into the customer's language (Hindi or Bengali, detected from what they said) and **spoken aloud**. |

## Quick start

```bash
cp .env.example .env      # optional: add your keys
docker compose up         # then open http://localhost:3000
```

The app boots without any keys. The status pill then shows **Key not set**, and the API returns `503 KEY_NOT_SET` instead of failing silently.

To run without Docker (Node 22+, no dependencies to install):

```bash
npm start                 # node --env-file-if-exists=.env server.mjs
npm test                  # node --test unit tests
```

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `ELEVENLABS_API_KEY` | (none) | Speech-to-text (Scribe) and text-to-speech for spoken replies |
| `ELEVENLABS_VOICE_ID_HI` | `gHu9GtaHOXcSqFTK06ux` | Hindi reply voice (`eleven_multilingual_v2`) |
| `ELEVENLABS_VOICE_ID_BN` | same voice | Bengali reply voice (`eleven_v3`, which supports Bengali) |
| `OPENAI_API_KEY` | (none) | Translation (1st choice), plus fallback STT and TTS |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Chat model used for translation |
| `GEMINI_API_KEY` | (none) | Translation (2nd choice), plus fallback STT using inline audio |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` | Falls back to `gemini-3-flash-preview`, then `gemini-flash-latest`, on errors or overload; thinking is turned off |
| `ANTHROPIC_API_KEY` | (none) | Translation (3rd choice) |
| `ANTHROPIC_MODEL` | `claude-haiku-4-5-20251001` | Claude model used for translation |
| `PORT` | `3000` | HTTP port |
| `RATE_LIMIT_PER_MIN` | `60` | Requests per minute per IP |
| `DAILY_REQUEST_CAP` | `1500` | Total API requests per day for each server instance |
| `MAX_AUDIO_SECONDS` | `120` | Advertised clip limit (uploads are also capped at 3 MB) |

## Providers

Each capability uses a **provider chain**. The server tries each configured provider in order and falls through when one fails. A provider that fails on auth or billing is benched for 10 minutes, so the next one takes over without an extra round trip each time. `/api/health` reports which provider is active for each capability. It returns names only, never keys.

| Capability | Chain |
|---|---|
| Speech-to-text | ElevenLabs Scribe (`scribe_v2`, auto language detection) → OpenAI `gpt-4o-transcribe` → Gemini |
| Translation to English | OpenAI → Gemini → Anthropic |
| Reply translation (English → hi/bn) | OpenAI → Gemini → Anthropic |
| Text-to-speech | ElevenLabs → OpenAI `gpt-4o-mini-tts` |

The translation prompt asks for a full, faithful English translation. It must never summarise. It keeps names, honorifics, numbers, floors, landmarks and times, and it handles code-mixed Hinglish and Banglish in Devanagari, Bengali or romanised script. The model returns JSON: `{english, detected_language}`.

## API

All routes return the envelope `{ ok, data, error }`.

- `GET /api/health` returns `{ stt, translate, tts }` (provider names or `null`)
- `POST /api/translate` with `{ text }` returns `{ english, detected_language }`
- `POST /api/transcribe` with `{ audio_base64, mime }` returns `{ original, language, english }`. Silent audio gives `original: ""`.
- `POST /api/reply` with `{ text, target_language: "hi"|"bn" }` returns `{ translated, audio_base64, mime }`

Audio is sent as base64 JSON, so the same handlers run on Vercel (4.5 MB body limit). Clips over 3 MB are rejected with a friendly message. Every input is validated. Limits are a per-IP rate limit plus a daily cap, both in memory.

## Architecture

```
 Browser (vanilla JS, no build)                 Server (Node 22, zero deps)
 ┌──────────────────────────────┐   JSON       ┌───────────────────────────────┐
 │ Read  · chat + Flow bubble   │──/api/*────▶ │ server.mjs  (Docker / local)  │
 │ Live  · MediaRecorder, new   │              │ api/[...path].mjs  (Vercel)   │
 │         recorder every 4 s   │              │        │ same router           │
 │ Call  · captions + replies   │◀─captions──  │ lib/router → validate →       │
 │         + Audio playback     │   + mp3      │ ratelimit → service → chains  │
 └──────────────────────────────┘              │   ElevenLabs │ OpenAI │       │
                                               │   Gemini │ Anthropic          │
                                               └───────────────────────────────┘
```

Each Live/Call chunk is a standalone webm/ogg file: the recorder restarts every ~4 s, because timeslice chunks lack container headers. Silent chunks are skipped on the device to save credits. In Call mode, chunks recorded while the spoken reply is playing are dropped, so the app doesn't caption its own voice.

## Limitations and roadmap

- No real telephony. Call mode assumes the call is on speaker next to the phone. Roadmap: Android call-screening / accessibility-service overlay.
- No system-wide floating bubble yet (web app). Roadmap: Android overlay bubble over WhatsApp.
- Cloud models only. Roadmap: on-device STT and translation for privacy and offline use.
- ~4 s chunking means captions arrive in bursts; streaming STT would cut latency.
- No speaker labels in Live mode yet (diarisation is on the roadmap).
- Rate limits are in memory per instance; a shared store would be needed at scale.

Not affiliated with Wispr. "Inspired by Wispr Flow" only.
