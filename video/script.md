# Flow Read demo video: script

Runtime 2:46 (166.0 s). Narrator: ElevenLabs "Aaditya" (calm Indian-English male), eleven_multilingual_v2,
sped up 7% with ffmpeg atempo (raw takes in `public/narration/raw/`). Narration totals 1,603 characters.
Demo scenes (Read, Live, Call) run 108 s, 65% of the video.

Source of truth for text and timing: `src/plan.json` (text) and `src/durations.json` (measured).
Run `node scripts/make-mic-tracks.mjs` to print the exact timeline.

| Video time | Scene | On screen | Narration |
|---|---|---|---|
| 0:00-0:14 | Hook | Phone mock: WhatsApp group, copy a message, open Translate, paste, read, go back. Counter "Messages translated today" goes up. | My brother can't hear or speak. His employers' WhatsApp group writes in Bengali, Hindi and Hinglish. Every day, he copies each message into Google Translate, one at a time, to find out what he has to do. |
| 0:14-0:28 | Problem | Speech bubbles in Bengali, Hindi and Hinglish around a person. Then two cards: Wispr Flow (helps the person speaking) and Flow Read (helps the person reading). Title card. | Around deaf people in India, a lot of life happens in voice, in Bengali, Hindi, or a mix of both. Wispr Flow helps the person speaking to type. I wanted something for the person who has to read. So I built Flow Read. |
| 0:28-1:08 | Demo: Read | Recording `read.mp4` in a phone frame. Side card "The phone hears" shows the original script while a voice note plays. | This is his work group. Ranjit da writes in Bengali, Pooja in Hinglish. He taps the Flow bubble, then taps a message, and the full English appears under it. Times, floors and numbers stay as they were. / Voice notes work the same way. Sunil sent this one in Hindi. [Sunil's Hindi voice note plays] / And this one is from Ranjit da, in Bengali. [Ranjit da's Bengali voice note plays] |
| 1:08-1:42 | Demo: Live captions | Recording `live.mp4`. Mum's Hindi and Mashi's Bengali play; captions appear in the app. | At home, not everyone knows sign language. Mum is talking about a cousin's wedding. He puts the phone on the table and taps Start. [Mum: wedding on Sunday, leave at seven] [Mum: Nani is unwell, be gentle] [Mashi, Bengali: photo after the meal, don't leave early] / Each few seconds of speech becomes a large English caption, with the original line in grey underneath. |
| 1:42-2:16 | Demo: Call captions | Recording `call.mp4`. Customer directions play; captions appear; rider taps "I'm at the gate"; app speaks Hindi; customer answers. | Many Zomato and Blinkit delivery partners are deaf, and customers call them with directions. With the phone on speaker, Flow Read captions the call. [Customer: third floor, B wing] [Customer: left after the gate, building after the temple, lift broken] / He taps a reply, and the app says it out loud in Hindi. [App: "मैं गेट पर हूँ।"] [Customer: tell the guard flat 302] |
| 2:16-2:26 | Why voice first | Mic, then a wave and an arrow, then text lines: "Voice in", "English text out". | Why voice? My mum and uncles are from Bihar, and typing is hard for them. But everyone can speak. So voice goes in, and he reads clear English. |
| 2:26-2:42 | Who it's for, what's next | Two cards (who it's for), then a three-item roadmap. | Flow Read is for deaf and hard of hearing people in India who read English, and for delivery partners who can't take a customer's call. Next, I want an Android bubble that sits on top of WhatsApp, captions for real phone calls, and models that run on the phone. |
| 2:42-2:46 | Close | "Flow Read", github.com/Jarus77/flow-read, "Wispr x Scaler HackOS · Everyday access for all". | This is Flow Read. The code is on GitHub. |

English subtitles of the narration are burned in for the whole video. While a sample clip plays, the subtitle
shows who is speaking and in which language, e.g. "[Sunil, voice note in Hindi]".

## Style check (humanizer rules)

No hype words, no "not X but Y" lines, no dramatic one-line closers, no em dashes. The narration uses only facts
from the spec: the brother, the employers' WhatsApp group, Google Translate every day, sign language at home,
Zomato and Blinkit delivery partners, mum and uncles from Bihar. It gives no statistic because none is
confirmed. Add a sourced number to the who-it's-for line if you have one.

## Things to check before upload

- GitHub URL on the close card is `github.com/Jarus77/flow-read` (`src/plan.json` -> `github`). Change it there if the repo name differs.
- The video says "Wispr Flow" as a fact about the product it builds on. The video does not use Wispr's logo.
