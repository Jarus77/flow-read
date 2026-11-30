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

## Slot 1: read.mp4 (39.5 s, video 0:28.1-1:07.6)

Read tab, "Kolkata Site Team" chat from `public/demo-chat.json`. Reading mode is off at t = 0. No mic.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-13.9 | Narration: "This is his work group... He taps the Flow bubble, then taps a message..." | Chat visible at 0. Tap the Flow bubble at 5.0. Tap m1 (Ranjit da, Bengali) at 7.0. Tap m3 (Pooja, Hinglish) at about 10.5. English shows under each. |
| 14.5-17.9 | Narration: "Voice notes work the same way..." | Scroll so m2 (Sunil voice note) is in view. |
| 18.3-26.4 | Audio: `sunil-voice-note` (Hindi, 8.0 s) | Tap m2 at 18.3. English should appear before 28. |
| 28.4-30.9 | Narration: "And this one is from Ranjit da, in Bengali." | Scroll to m7 (Ranjit da voice note). |
| 31.3-37.9 | Audio: `ranjit-voice-note` (Bengali, 6.6 s) | Tap m7 at 31.3. English should appear before 39.5. |
| 37.9-39.5 | (hold) | Leave both voice-note translations on screen. |

## Slot 2: live.mp4 (34.4 s, video 1:07.6-1:42.0)

Live tab. Mic track `recording-audio/live-mic.wav`, mic opens at scene t = 8.5.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-9.1 | Narration: "At home, not everyone knows sign language... taps Start." | Live screen idle. Tap Start at 8.5. |
| 9.7-16.0 | Audio: `live-family-1` (Mum, Hindi: wedding on Sunday, leave at seven) | Nothing. Captions stream in. |
| 16.8-21.7 | Audio: `live-family-3` (Mum, Hindi: Nani is unwell, meet her gently) | Nothing. |
| 22.5-26.4 | Audio: `live-family-4` (Mashi, Bengali: photo after the meal, don't leave early) | Nothing. |
| 27.4-33.6 | Narration: "Each few seconds of speech becomes a large English caption..." | Optional: tap A+ at about 29 to show the size toggle. |
| 33.6-34.4 | (hold) | All three captions visible, newest at the bottom. |

In the mic WAV the clips start at 1.2, 8.3 and 14.0 s. `live-family-2` (blue kurta) is generated but cut
from the video to fit the runtime.

## Slot 3: call.mp4 (34.4 s, video 1:42.0-2:16.4)

Call tab ("Customer · +91 98xxx"). Mic track `recording-audio/call-mic.wav`, mic opens at scene t = 2.0.
Target language for replies: Hindi.

| Scene t (s) | Video plays | Do in the app |
|---|---|---|
| 0.0-9.6 | Narration: "Many Zomato and Blinkit delivery partners are deaf..." | Call screen visible. Start captioning at 2.0. |
| 10.1-13.4 | Audio: `call-customer-1` (third floor, B wing) | Nothing. |
| 14.1-20.6 | Audio: `call-customer-2` (left after the gate, building after the temple, lift broken) | Nothing. |
| 21.8-24.6 | Narration: "He taps a reply, and the app says it out loud in Hindi." | Tap the "I'm at the gate" chip at 23.0. The reply bubble shows English and "मैं गेट पर हूँ।". |
| 25.1-26.3 | Audio: `call-reply-1` (Hindi TTS of "I'm at the gate") | This stands in for the app's own TTS, which the screen recording can't capture. |
| 27.3-30.4 | Audio: `call-customer-3` (tell the guard flat 302) | Nothing. Caption should appear by about 33. |
| 30.4-34.4 | (hold) | Keep the last caption on screen. |

In the mic WAV the customer clips start at 8.1, 12.1 and 25.3 s. The reply is not in the mic track.

If the app's reply translation comes back as different Hindi wording, that's fine. The audio the video plays
for the reply is fixed.
