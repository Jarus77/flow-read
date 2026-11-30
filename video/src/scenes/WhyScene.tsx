import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {MicIcon, TextIcon, Wave} from '../components/Icons';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const Node: React.FC<{icon: React.ReactNode; label: string; style: React.CSSProperties}> = ({icon, label, style}) => (
  <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, ...style}}>
    <div style={{width: 220, height: 220, borderRadius: 110, background: theme.tealSoft, color: theme.teal,
      display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{icon}</div>
    <div style={{fontSize: 44, fontWeight: 800, color: theme.ink}}>{label}</div>
  </div>
);

export const WhyScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  const arrow = lerp(frame, [30, 60], [0, 1]);
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font, alignItems: 'center'}}>
      <div style={{...enter(frame, 4), marginTop: 110, fontSize: 30, color: theme.teal, fontWeight: 600, letterSpacing: 1}}>WHY VOICE FIRST</div>
      <div style={{display: 'flex', alignItems: 'center', gap: 50, marginTop: 70}}>
        <Node style={enter(frame, 10)} icon={<MicIcon size={110} />} label="Voice in" />
        <div style={{display: 'flex', alignItems: 'center', gap: 16, opacity: arrow}}>
          <Wave bars={22} height={60} phase={frame / 5} />
          <div style={{width: 160 * arrow, height: 6, background: theme.teal, borderRadius: 3}} />
          <div style={{width: 0, height: 0, borderTop: '18px solid transparent', borderBottom: '18px solid transparent',
            borderLeft: `28px solid ${theme.teal}`}} />
        </div>
        <Node style={enter(frame, 50)} icon={<TextIcon size={110} />} label="English text out" />
      </div>
      <div style={{...enter(frame, 80), marginTop: 70, fontSize: 38, color: theme.inkSoft, textAlign: 'center', lineHeight: 1.5}}>
        Mum and uncles from Bihar find typing hard.<br />Everyone can speak.
      </div>
    </AbsoluteFill>
  );
};
