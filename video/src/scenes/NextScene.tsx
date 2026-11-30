import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {enter} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const NEXT = ['An Android bubble on top of WhatsApp', 'Captions on real phone calls'];

export const NextScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font, padding: '200px 180px'}}>
      <div style={{...enter(frame, 4), fontSize: 36, color: theme.inkSoft}}>Next</div>
      {NEXT.map((n, i) => (
        <div key={n} style={{...enter(frame, 16 + i * 30), fontSize: 60, color: theme.ink, fontWeight: 600, marginTop: 36}}>{n}</div>
      ))}
    </AbsoluteFill>
  );
};
