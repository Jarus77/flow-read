import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FPS, font, theme} from './theme';
import {TIMELINE} from './timeline';

type Cue = {startS: number; endS: number; text: string; sound: boolean};

const MAX_CHARS = 60;

// Split narration into sentence-sized cues, then break long sentences at commas.
const chunk = (text: string): string[] => {
  const sentences = text.match(/[^.?!]+[.?!]+/g) ?? [text];
  return sentences.flatMap((raw) => {
    const s = raw.trim();
    if (s.length <= MAX_CHARS) return [s];
    const parts = s.split(/(?<=,)\s+/);
    const out: string[] = [];
    let cur = '';
    for (const p of parts) {
      if (cur && (cur + ' ' + p).length > MAX_CHARS) {
        out.push(cur);
        cur = p;
      } else cur = cur ? `${cur} ${p}` : p;
    }
    if (cur) out.push(cur);
    return out;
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
      const parts = chunk(it.text);
      const total = parts.reduce((n, p) => n + p.length, 0);
      let t = base;
      return parts.map((p) => {
        const d = (p.length / total) * it.durS;
        const cue = {startS: t, endS: t + d, text: p, sound: false};
        t += d;
        return cue;
      });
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
        marginBottom: 44, maxWidth: 1500, padding: '14px 36px', borderRadius: 18,
        background: 'rgba(12, 20, 20, 0.86)', color: cue.sound ? '#9BE3DE' : '#FFFFFF',
        fontFamily: font, fontSize: 44, fontWeight: 600, lineHeight: 1.3, textAlign: 'center',
        fontStyle: cue.sound ? 'italic' : 'normal'
      }}>
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};
