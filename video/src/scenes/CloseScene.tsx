import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {enter} from '../components/anim';
import {font} from '../theme';
import {GITHUB, type TimedScene} from '../timeline';

export const CloseScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#0F2A2B', fontFamily: font, justifyContent: 'center', alignItems: 'center', paddingBottom: 90}}>
      <div style={{...enter(frame, 2, 16), fontSize: 120, fontWeight: 600, color: '#fff', letterSpacing: -2}}>Flow Read</div>
      <div style={{...enter(frame, 10, 16), fontSize: 44, color: '#9BE3DE', marginTop: 16}}>{GITHUB}</div>
      <div style={{...enter(frame, 20, 16), fontSize: 28, color: 'rgba(255,255,255,0.6)', marginTop: 40}}>
        Wispr x Scaler HackOS · Everyday access for all
      </div>
    </AbsoluteFill>
  );
};
