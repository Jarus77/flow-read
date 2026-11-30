import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {enter} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

export const WhyScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font, padding: '220px 180px'}}>
      <div style={{...enter(frame, 4), fontSize: 60, fontWeight: 600, color: theme.ink, lineHeight: 1.25}}>
        Mum and my uncles are from Bihar.<br />Typing is hard for them.
      </div>
      <div style={{...enter(frame, 60), fontSize: 60, color: theme.inkSoft, marginTop: 40}}>Everyone can speak.</div>
    </AbsoluteFill>
  );
};
