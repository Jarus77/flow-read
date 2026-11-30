import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const WHO = [
  'Deaf and hard of hearing people in India who read English',
  "Delivery partners who can't take a customer's call"
];
const NEXT = [
  'An Android bubble on top of WhatsApp',
  'Captions for real phone calls',
  'Models that run on the phone'
];

export const NextScene: React.FC<{scene: TimedScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const switchAt = scene.durS * fps * 0.44;
  const whoOpacity = lerp(frame, [switchAt - 10, switchAt], [1, 0]);
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font, padding: '120px 180px'}}>
      {frame < switchAt && (
        <div style={{opacity: whoOpacity}}>
          <div style={{...enter(frame, 4), fontSize: 30, color: theme.teal, fontWeight: 600, letterSpacing: 1}}>WHO IT'S FOR</div>
          <div style={{display: 'flex', gap: 50, marginTop: 50}}>
            {WHO.map((w, i) => (
              <div key={w} style={{...enter(frame, 14 + i * 40), flex: 1, background: theme.card, borderRadius: theme.radius,
                padding: '50px 46px', fontSize: 46, fontWeight: 600, color: theme.ink, lineHeight: 1.3,
                borderLeft: `10px solid ${theme.teal}`}}>{w}</div>
            ))}
          </div>
        </div>
      )}
      {frame >= switchAt - 10 && (
        <div style={{opacity: lerp(frame, [switchAt - 10, switchAt], [0, 1])}}>
          <div style={{fontSize: 30, color: theme.teal, fontWeight: 600, letterSpacing: 1}}>WHAT'S NEXT</div>
          <div style={{marginTop: 40}}>
            {NEXT.map((n, i) => (
              <div key={n} style={{...enter(frame, switchAt + 30 + i * 75), display: 'flex', alignItems: 'center', gap: 30,
                padding: '26px 0', fontSize: 54, color: theme.ink, fontWeight: 600}}>
                <div style={{width: 64, height: 64, borderRadius: 32, background: theme.teal, color: '#fff', fontSize: 32,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{i + 1}</div>
                {n}
              </div>
            ))}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
