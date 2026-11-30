import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FPS, font, theme} from './theme';
import {TIMELINE} from './timeline';

type Cue = {startS: number; endS: number; text: string; sound: boolean};

const MAX_CHARS = 60;

const SENTENCE = /[^.?!।]+[.?!।]+|[^.?!।]+$/g;
const sentences = (text: string): string[] => (text.match(SENTENCE) ?? [text]).map((x) => x.trim()).filter(Boolean);

// Break a long English sentence at commas into cues of at most MAX_CHARS.
const chunk = (s: string): string[] => {
  if (s.length <= MAX_CHARS) return [s];
  const out: string[] = [];
  let cur = '';
  for (const p of s.split(/(?<=,)\s+/)) {
    if (cur && (cur + ' ' + p).length > MAX_CHARS) {
      out.push(cur);
      cur = p;
    } else cur = cur ? `${cur} ${p}` : p;
  }
  if (cur) out.push(cur);
  return out;
};

// The audio is Hinglish and the subtitle is its English translation, written sentence for sentence.
// Each English sentence gets the share of the clip that its Hinglish sentence takes (by length),
// then splits that share across its comma chunks by English length.
const narrationCues = (text: string, en: string, base: number, durS: number): Cue[] => {
  const spoken = sentences(text);
  const english = sentences(en);
  const weights = spoken.length === english.length ? spoken.map((x) => x.length) : english.map((x) => x.length);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = base;
  return english.flatMap((sentence, i) => {
    const share = (weights[i] / total) * durS;
    const parts = chunk(sentence);
    const len = parts.reduce((n, p) => n + p.length, 0);
    return parts.map((p) => {
      const d = (p.length / len) * share;
      const cue = {startS: t, endS: t + d, text: p, sound: false};
      t += d;
      return cue;
    });
  });
};

const buildCues = (): Cue[] =>
  TIMELINE.scenes.flatMap((scene) =>
    scene.items.flatMap((it): Cue[] => {
      const base = scene.startS + it.startS;
      if (it.kind === 'sample') {
        return [{startS: base, endS: base + it.durS, text: `[${it.who}]`, sound: true}];
      }
      if (it.kind !== 'narration') return [];
      return narrationCues(it.text, it.en, base, it.durS);
    })
  );

const CUES = buildCues();

export const Subtitles: React.FC = () => {
  const nowS = useCurrentFrame() / FPS;
  const cue = CUES.find((c) => nowS >= c.startS && nowS < c.endS);
  if (!cue) return null;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none'}}>
      <div style={{
        marginBottom: 44, maxWidth: 1500, padding: '12px 32px', borderRadius: 6,
        background: 'rgba(12, 20, 20, 0.86)', color: cue.sound ? '#9BE3DE' : '#FFFFFF',
        fontFamily: font, fontSize: 44, fontWeight: 600, lineHeight: 1.3, textAlign: 'center',
        fontStyle: cue.sound ? 'italic' : 'normal'
      }}>
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};
