import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {enter} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

// What the family says at the table, from the Live demo clips. He sees none of it.
const LINES = [
  {who: 'Mum · Hindi', text: 'इतवार को पिंकी दीदी की शादी है।', x: 180, y: 330},
  {who: 'Mashi · Bengali', text: 'খাওয়ার পরে আমরা সবাই একসাথে ছবি তুলব।', x: 1000, y: 280},
  {who: 'Mum · Hindi', text: 'नानी की तबीयत ठीक नहीं है।', x: 260, y: 600},
  {who: 'Mashi · Bengali', text: 'তুমি আগে চলে যেও না।', x: 1080, y: 560}
];

export const HookScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font}}>
      <div style={{position: 'absolute', left: 180, top: 110, ...enter(frame, 2)}}>
        <span style={{fontSize: 44, fontWeight: 600, color: theme.ink}}>Flow Read</span>
        <span style={{fontSize: 40, color: theme.inkSoft}}>  ·  for deaf and hard-of-hearing people in India</span>
      </div>
      {LINES.map((l, i) => (
        <div key={i} style={{position: 'absolute', left: l.x, top: l.y, ...enter(frame, 50 + i * 30, 14)}}>
          <div style={{fontSize: 24, color: theme.teal, fontWeight: 600, marginBottom: 6}}>{l.who}</div>
          <div style={{fontSize: 38, color: theme.ink}}>{l.text}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
