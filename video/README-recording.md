# Screen recordings for the demo video

The composition has three phone-frame slots. Drop the files here and re-render:

```
video/public/recordings/read.mp4
video/public/recordings/live.mp4
video/public/recordings/call.mp4
```

```
cd video
npx remotion render FlowRead out/final.mp4
```

A slot with no file renders a "Recording pending" frame with a live clock and the cue list. Root.tsx checks
for the files at render time, so you don't need to change any code.

## Format

- Viewport 390 x 844 (the phone screen in the frame is 400 x 866, so it scales by about 1.03). The video is
  cropped with `object-fit: cover`, so keep the same aspect ratio.
- MP4 (H.264, yuv420p), 30 fps, no audio. The recording is muted. The video adds narration and the sample
  clips on its own track at the offsets below, so viewers hear what the app hears.
- Recording t = 0 is scene t = 0. Make each file at least as long as its slot; anything past the slot is cut.
  If a file is too short, the phone screen goes blank at the end.
- Playwright records .webm. Convert and trim with
  `ffmpeg -ss <lead_in_s> -i in.webm -t <slot_s + 1> -an -c:v libx264 -pix_fmt yuv420p -r 30 read.mp4`.
  Use `-ss` to cut page-load time so the first frame shows the ready screen.

## Fake microphone (Live and Call)

`video/recording-audio/live-mic.wav` and `call-mic.wav` are 16 kHz mono tracks. They hold only what the mic
should hear (no narration, no app TTS). Their t = 0 is the moment the app opens the mic. Launch one Chrome per
slot, because the file is a launch flag:

```
--use-fake-ui-for-media-stream
--use-fake-device-for-media-stream
--use-file-for-fake-audio-capture=/Users/surajprasad/Downloads/flow-read/video/recording-audio/live-mic.wav
```

Chrome loops the file. Each track has 20 s of silence at the end, so the loop starts after the slot ends.
Check alignment once: if Chrome starts the file at launch, before getUserMedia, cut the lead-in with `-ss`
so that the first speech in the recording happens at the scene time listed below. Captions arrive a few
seconds after the speech (about 4 s chunk plus API time). That delay is expected and the video allows for it.

The raw clips are in `samples/*.wav` (16 kHz mono) and `public/samples/*.mp3`. Text and English for each are
in `samples/manifest.json`. Regenerate the mic tracks after any timing change with
`node scripts/make-mic-tracks.mjs`; it also prints this timeline.

## Slot 1: read.mp4 (40.6 s, video 1:20.4-2:01.0)

Read tab, "Kolkata Site Team" chat from `public/demo-chat.json`. Reading mode is off at t = 0. No mic.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-13.1 | Narration: "Yeh uska kaam wala group hai... Flow bubble dabaya, phir message pe tap kiya, aur neeche poora English aa gaya..." | Chat visible at 0. Tap the Flow bubble at 5.5. Tap m1 (Ranjit da, Bengali) at 7.0; English should show by about 9.5, when the narration says it appeared. Tap m3 (Pooja, Hinglish) at 10.0. |
| 13.7-17.5 | Narration: "Voice note bhi aise hi chalta hai. Yeh Sunil ka voice note hai, Hindi mein." | Scroll so m2 (Sunil voice note) is in view at 13.7. |
| 17.9-25.9 | Audio: `sunil-voice-note` (Hindi, 8.0 s) | Tap m2 at 17.9. English must be on screen by 28.2. |
| 28.3-31.6 | Narration: "Neeche English aa gaya. Aur yeh Ranjit da ka hai, Bengali mein." | Keep m2's English in view until 29.6, then scroll to m7 (Ranjit da voice note). |
| 32.0-38.5 | Audio: `ranjit-voice-note` (Bengali, 6.6 s) | Tap m7 at 32.0. English should appear before 40.6. |
| 38.5-40.6 | (hold) | Leave both voice-note translations on screen. |

## Slot 2: live.mp4 (33.2 s, video 0:47.3-1:20.4; plays first)

Live tab. Mic track `recording-audio/live-mic.wav`, mic opens at scene t = 5.8.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-6.4 | Narration: "Ab ghar pe. Mummy cousin ki shaadi ki baat kar rahi hain. Usne phone table pe rakha aur Start dabaya." | Live screen idle. Tap Start so the mic opens at 5.8. |
| 7.0-13.3 | Audio: `live-family-1` (Mum, Hindi: wedding on Sunday, leave at seven) | Nothing. Captions stream in. |
| 14.1-19.0 | Audio: `live-family-3` (Mum, Hindi: Nani is unwell, meet her gently) | Nothing. |
| 19.8-23.7 | Audio: `live-family-4` (Mashi, Bengali: photo after the meal, don't leave early) | Nothing. |
| 24.7-30.7 | Narration: "Har kuch seconds ki baat bade English caption mein aa jaati hai..." | Nothing. No size toggle (the first captions scroll away at the largest size). |
| 30.7-33.2 | (hold) | All captions visible by 32.4, newest at the bottom. |

In the mic WAV the clips start at 1.2, 8.3 and 14.0 s (the same offsets from mic open as before, so chunking
is unchanged). `live-family-2` (blue kurta) is generated but cut from the video to fit the runtime.

## Slot 3: call.mp4 (34.3 s, video 2:01.0-2:35.2)

Call tab ("Customer · +91 98xxx"). Mic track `recording-audio/call-mic.wav`, mic opens at scene t = 2.0.
Target language for replies: Hindi.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-9.3 | Narration: "Zomato aur Blinkit ke bahut saare delivery partners customer ka call sun nahi paate..." | Call screen visible. Start captioning at 2.0. |
| 9.8-13.1 | Audio: `call-customer-1` (third floor, B wing) | Nothing. |
| 13.8-20.3 | Audio: `call-customer-2` (left after the gate, building after the temple, lift broken) | Nothing. |
| 21.5-24.5 | Narration: "Reply pe tap kiya, toh app ne Hindi mein bol diya." | Tap the "I'm at the gate" chip at 22.0. The reply bubble shows English and "मैं गेट पर हूँ।" by 25.0, and must land before about 25.7 or the echo guard drops the 26-30 s chunk. |
| 25.0-26.1 | Audio: `call-reply-1` (Hindi TTS of "I'm at the gate") | This stands in for the app's own TTS, which the screen recording can't capture. |
| 27.1-30.2 | Audio: `call-customer-3` (tell the guard flat 302) | Nothing. Caption should appear by about 33.3. |
| 30.2-34.3 | (hold) | Keep the last caption on screen. |

In the mic WAV the customer clips start at 7.8, 11.8 and 25.1 s. The reply is not in the mic track. In the
video track the customer clips have a phone-line filter; the mic WAV uses the unfiltered clips.

If the app's reply translation comes back as different Hindi wording, that's fine. The audio the video plays
for the reply is fixed.

`scripts/record-slots.mjs` holds these cue times and the timing checks that `record.mjs` runs.
