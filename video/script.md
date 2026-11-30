# Flow Read demo video: script

Runtime 2:41 (160.6 s). Narration is Hinglish in the founder's voice, read by the ElevenLabs shared voice
"Raju" (young, Indian accent, conversational), eleven_multilingual_v2, stability 0.4, style 0.05, no speed-up.
Each take is loudness-normalised to -19 LUFS. Narration totals 1,405 characters. Demo scenes (Read, Live,
Call) run 107.9 s, 67% of the video.

Source of truth: `src/plan.json`. Each narration item has `text` (what the TTS reads: Hindi words in
Devanagari, English words in Latin script), `roman` (the same line in Roman script, for review) and `en`
(the burned-in English subtitle). `src/durations.json` holds the measured lengths. Run
`node scripts/make-mic-tracks.mjs` to print the exact timeline.

Subtitles are plain English for the whole video, translated sentence for sentence from the Hinglish. While a
sample clip plays, the subtitle says who is speaking and in which language, e.g. "[Sunil, voice note in Hindi]".

The call customer clips use the same ElevenLabs voice as the narrator, so in the video track they go through
a phone-line filter (300-3400 Hz, +4 dB). The originals are in `narration-en-backup/audio-orig/`; the fake-mic
tracks still use the unfiltered `samples/*.wav`.

## Narration

### 0:00-0:15 Hook

On screen: phone mock of the WhatsApp group, copy a message, open Translate, paste, read, go back. Counter
"Messages today" goes up.

- Hinglish: Mera bhai sun aur bol nahi sakta, par English achhe se padh leta hai. Woh jahan kaam karta hai,
  unka WhatsApp group Bengali, Hindi aur Hinglish mein chalta hai. Toh roz woh har message copy karke Google
  Translate mein daalta hai, ek-ek karke.
- Subtitle: My brother can't hear or speak, but he reads English well. The people he works for run a WhatsApp
  group in Bengali, Hindi and Hinglish. So every day he copies each message into Google Translate, one by one.

### 0:15-0:35 Problem

On screen: spoken lines in Bengali, Hindi and Hinglish as plain text, then "Wispr Flow / Flow Read" in two
plain columns, then the title card.

- Hinglish: Ghar pe bhi sab sign language nahi jaante, toh main use paper pe ya WhatsApp pe likh ke batata
  hoon. Family functions mein aksar koi samjhaane wala nahi hota, aur woh akela pad jaata hai. Wispr Flow
  likhne wale ki madad karta hai. Mujhe padhne wale ke liye kuch chahiye tha, toh Flow Read banaya.
- Subtitle: Not everyone at home knows sign language either, so I write things down for him, on paper or on
  WhatsApp. At family functions there's often no one to explain, and he gets left out. Wispr Flow helps the
  person who writes. I wanted something for the person who reads, so I made Flow Read.

### 0:35-1:16 Demo: Read (`read.mp4`)

- Hinglish: Yeh uska kaam wala group hai. Ranjit da Bengali mein likhte hain, Pooja Hinglish mein. Flow bubble
  dabaya, phir message pe tap kiya, aur neeche poora English aa gaya. Time aur numbers jaise the waise hi
  rehte hain.
- Subtitle: This is his work group. Ranjit da writes in Bengali, Pooja in Hinglish. He taps the Flow bubble,
  then a message, and the full English shows up below it. Times and numbers stay exactly as they were.
- Hinglish: Voice note bhi aise hi chalta hai. Yeh Sunil ka voice note hai, Hindi mein.
- Subtitle: Voice notes work the same way. This is Sunil's voice note, in Hindi.
- [Sunil, voice note in Hindi]
- Hinglish: Neeche English aa gaya. Aur yeh Ranjit da ka hai, Bengali mein.
- Subtitle: The English is underneath. And this one is from Ranjit da, in Bengali.
- [Ranjit da, voice note in Bengali]

### 1:16-1:49 Demo: Live captions (`live.mp4`)

- Hinglish: Ab ghar pe. Mummy cousin ki shaadi ki baat kar rahi hain. Usne phone table pe rakha aur Start dabaya.
- Subtitle: Now at home. Mum is talking about a cousin's wedding. He puts the phone on the table and taps Start.
- [Mum, in Hindi] [Mum, in Hindi] [Mashi, in Bengali]
- Hinglish: Har kuch seconds ki baat bade English caption mein aa jaati hai, aur neeche grey mein original line.
- Subtitle: Every few seconds, what they said comes up as a big English caption, with the original line in
  grey below.

### 1:49-2:23 Demo: Call captions (`call.mp4`)

- Hinglish: Zomato aur Blinkit ke bahut saare delivery partners customer ka call sun nahi paate. Yahan phone
  speaker pe hai, aur Flow Read call ke captions dikha raha hai.
- Subtitle: A lot of Zomato and Blinkit delivery partners can't hear customer calls. Here the phone is on
  speaker, and Flow Read is captioning the call.
- [Customer, in Hindi] [Customer, in Hindi]
- Hinglish: Reply pe tap kiya, toh app ne Hindi mein bol diya.
- Subtitle: He taps a reply, and the app says it out loud in Hindi.
- [App, speaking the reply in Hindi] [Customer, in Hindi]

### 2:23-2:31 Why voice

On screen, plain text: "Mum and my uncles are from Bihar. Typing is hard for them." then "Everyone can speak."

- Hinglish: Voice se shuru isliye kiya kyunki meri mummy aur uncles Bihar se hain. Unke liye typing mushkil
  hai, par bol toh sab lete hain.
- Subtitle: I started with voice because my mum and uncles are from Bihar. Typing is hard for them, but
  everyone can speak.

### 2:31-2:36 Next

On screen, plain text: "Next", "An Android bubble on top of WhatsApp", "Captions on real phone calls".

- Hinglish: Aage ka plan hai WhatsApp ke upar Android bubble, aur asli phone calls pe captions.
- Subtitle: Next, I want an Android bubble on top of WhatsApp, and captions on real phone calls.

### 2:36-2:41 Close

On screen: "Flow Read", github.com/Jarus77/flow-read, "Wispr x Scaler HackOS · Everyday access for all".

- Hinglish: Yeh hai Flow Read. Code GitHub pe hai.
- Subtitle: That's Flow Read. The code is on GitHub.

## Style check (humanizer rules)

No hype words, no "imagine", no rhetorical question openers, no "not X but Y" lines, no dramatic one-line
closers. The demo lines say what is on screen. The story uses only these facts: the brother can't hear or
speak and reads English well; the employers' WhatsApp group is in Bengali, Hindi and Hinglish and he
copy-pastes into Google Translate every day; at home not everyone knows sign language, so the founder writes
on paper or WhatsApp; at family functions there's often no one to explain; many Zomato and Blinkit delivery
partners can't hear customer calls; mum and uncles from Bihar find typing hard, everyone can speak. The old
"who it's for" line and the on-device-models roadmap item were cut for length.

## Things to check before upload

- GitHub URL on the close card is `github.com/Jarus77/flow-read` (`src/plan.json` -> `github`).
- The video says "Wispr Flow" as a fact about the product it builds on. It does not use Wispr's logo.
- The English narration takes are kept in `narration-en-backup/` if you need to go back.
