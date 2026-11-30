# Flow Read demo video: script

Runtime 2:51 (170.9 s). Flow Read is for deaf and hard-of-hearing people in India: the video opens on the
brother being left out at family functions, then home, work and delivery calls, then the three demos in that
order (Around me, Messages, Calls). Narration is Hinglish in the founder's voice, read by the ElevenLabs shared
voice "Raju" (young, Indian accent, conversational), eleven_multilingual_v2, stability 0.4, style 0.05, no
speed-up, loudness-normalised to -19 LUFS. Demo scenes run 107.9 s, 63% of the video.

Source of truth: `src/plan.json`. Each narration item has `text` (what the TTS reads: Hindi words in
Devanagari, English words in Latin script), `roman` (Roman script, for review) and `en` (the burned-in English
subtitle). `src/durations.json` holds measured lengths. `node scripts/make-mic-tracks.mjs` prints the timeline.

Subtitles are plain English for the whole video, translated sentence for sentence. While a sample clip plays,
the subtitle says who is speaking and in which language, e.g. "[Sunil, voice note in Hindi]".

The call customer clips use the same ElevenLabs voice as the narrator, so in the video track they go through a
phone-line filter (300-3400 Hz, +4 dB). Originals: `narration-en-backup/audio-orig/`. The fake-mic tracks use
the unfiltered `samples/*.wav`.

## Narration

### 0:00-0:13 Hook

On screen: "Flow Read · for deaf and hard-of-hearing people in India", then lines the family says (Mum in
Hindi, Mashi in Bengali) as plain text.

- Hinglish: Mera bhai deaf hai. English achhe se padh leta hai, par family functions mein sab bol ke baat karte hain, aur woh wait karta hai ki koi use samjhaaye. Aksar koi nahi hota, aur woh left out feel karta hai.
- Subtitle: My brother is deaf. He reads English well, but at family functions everyone talks out loud, and he waits for someone to explain. Often there's no one, and he feels left out.

### 0:13-0:47 Problem

On screen: the copy, Google Translate, paste, go back loop on a phone mock; then "A deaf delivery partner
can't take the customer's call."; then the title card "Flow Read / For deaf and hard-of-hearing people in
India / Hindi, Bengali and Hinglish speech around you, as English text".

- Hinglish: Ghar pe sab sign language nahi jaante, toh hum paper pe ya WhatsApp pe likh ke baat karte hain, jo slow hai. Kaam ke WhatsApp group mein Bengali, Hindi, Hinglish ke messages aur voice notes aate hain, toh woh roz Google Translate mein copy-paste karta hai. Bahut se deaf delivery partners customer ka call nahi le paate, aur kisi anjaan se sunne ko bolte hain. India mein bahut se deaf log English padh lete hain, par aas-paas sab Hindi, Bengali ya Hinglish bolte hain. Flow Read woh baatein English text mein dikhata hai.
- Subtitle: Not everyone at home knows sign language, so we write on paper or on WhatsApp, which is slow. His work WhatsApp group is in Bengali, Hindi and Hinglish, with voice notes too, so every day he copy-pastes them into Google Translate. Many deaf delivery partners can't take customer calls, and ask a stranger to listen for them. Lots of deaf people in India read English, but everyone around them speaks Hindi, Bengali or Hinglish. Flow Read shows what they say as English text.

### 0:47-1:20 Demo: Around me, live captions (`live.mp4`)

- Hinglish: Ab ghar pe. Mummy cousin ki shaadi ki baat kar rahi hain. Usne phone table pe rakha aur Start dabaya.
- Subtitle: Now at home. Mum is talking about a cousin's wedding. He puts the phone on the table and taps Start.
- [Mum, in Hindi] [Mum, in Hindi] [Mashi, in Bengali]
- Hinglish: Har kuch seconds ki baat bade English caption mein aa jaati hai, aur neeche grey mein original line.
- Subtitle: Every few seconds, what they said comes up as a big English caption, with the original line in
  grey below.

### 1:20-2:01 Demo: Messages (`read.mp4`)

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

### 2:01-2:35 Demo: Calls (`call.mp4`)

- Hinglish: Zomato aur Blinkit ke bahut saare delivery partners customer ka call sun nahi paate. Yahan phone
  speaker pe hai, aur Flow Read call ke captions dikha raha hai.
- Subtitle: A lot of Zomato and Blinkit delivery partners can't hear customer calls. Here the phone is on
  speaker, and Flow Read is captioning the call.
- [Customer, in Hindi] [Customer, in Hindi]
- Hinglish: Reply pe tap kiya, toh app ne Hindi mein bol diya.
- Subtitle: He taps a reply, and the app says it out loud in Hindi.
- [App, speaking the reply in Hindi] [Customer, in Hindi]

### 2:35-2:43 Why voice

On screen, plain text: "Mum and my uncles are from Bihar. Typing is hard for them." then "Everyone can speak."

- Hinglish: Voice se shuru isliye kiya kyunki meri mummy aur uncles Bihar se hain. Unke liye typing mushkil
  hai, par bol toh sab lete hain.
- Subtitle: I started with voice because my mum and uncles are from Bihar. Typing is hard for them, but
  everyone can speak.

### 2:43-2:51 Close

On screen: "Flow Read", "For deaf and hard-of-hearing people in India", github.com/Jarus77/flow-read.

- Hinglish: Flow Read ke saath woh khud baat follow kar sakta hai, kisi ke samjhaane ka wait kiye bina. Code GitHub pe hai.
- Subtitle: With Flow Read he can follow the conversation himself, without waiting for someone to explain. The code is on GitHub.

## Style check (humanizer rules)

"Deaf" is said in the first second and shown on screen from the first frame. No hype words, no rhetorical
questions, no "not X but Y" lines, no dramatic closers, no statistics. Wispr Flow is not mentioned anywhere in
narration, subtitles or on-screen text. Facts used: the brother is deaf and reads English well; at family
functions he waits for someone to explain, often no one does, and he feels left out; at home not everyone
knows sign language, so family writes on paper or WhatsApp; his work WhatsApp group (Bengali, Hindi,
Hinglish, voice notes) means copy-pasting into Google Translate every day; many deaf Zomato and Blinkit
delivery partners can't take customer calls and ask a stranger to listen; many deaf people in India read
English but people around them speak Hindi, Bengali and Hinglish; mum and uncles from Bihar find typing hard,
everyone can speak. The roadmap ("Next") scene was cut for length.

## Things to check before upload

- GitHub URL on the close card is `github.com/Jarus77/flow-read` (`src/plan.json` -> `github`).
- The English narration takes are kept in `narration-en-backup/` if you need to go back.
