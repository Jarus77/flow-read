import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {WorkMock} from '../components/WorkMock';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

// Narration: home and work (0-50%), delivery calls (50-69%), who it's for and what it does (69-100%).
export const ProblemScene: React.FC<{scene: TimedScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const total = scene.durS * fps;
  const bAt = total * 0.5;
  const cAt = total * 0.69;

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font}}>
      {frame < bAt && (
        <AbsoluteFill style={{opacity: lerp(frame, [bAt - 10, bAt], [1, 0])}}><WorkMock /></AbsoluteFill>
      )}
      {frame >= bAt - 10 && frame < cAt && (
        <AbsoluteFill style={{opacity: lerp(frame, [bAt - 10, bAt, cAt - 10, cAt], [0, 1, 1, 0]), padding: '260px 180px'}}>
          <div style={{...enter(frame, bAt, 14), fontSize: 36, color: theme.inkSoft}}>Zomato, Blinkit</div>
          <div style={{...enter(frame, bAt + 10, 14), fontSize: 60, fontWeight: 600, color: theme.ink, marginTop: 24, lineHeight: 1.25}}>
            A deaf delivery partner can't take<br />the customer's call.
          </div>
        </AbsoluteFill>
      )}
      {frame >= cAt - 10 && (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', background: theme.bgDeep,
          opacity: lerp(frame, [cAt - 10, cAt], [0, 1]), paddingBottom: 80}}>
          <div style={{...enter(frame, cAt, 16), fontSize: 120, fontWeight: 600, color: '#fff', letterSpacing: -2}}>Flow Read</div>
          <div style={{...enter(frame, cAt + 10, 16), fontSize: 44, color: '#fff', marginTop: 14}}>
            For deaf and hard-of-hearing people in India
          </div>
          <div style={{...enter(frame, cAt + 20, 16), fontSize: 36, color: '#9BE3DE', marginTop: 18}}>
            Hindi, Bengali and Hinglish speech around you, as English text
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
