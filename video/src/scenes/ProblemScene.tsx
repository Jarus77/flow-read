import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const VOICES = [
  {tag: 'Voice note · Bengali', text: 'কাল সকাল আটটায় প্লাম্বার আসবে', x: 260, y: 170},
  {tag: 'At dinner · Hindi', text: 'इतवार को पिंकी दीदी की शादी है', x: 1180, y: 230},
  {tag: 'On a call · Hinglish', text: 'gate se andar aake left lo', x: 330, y: 640},
  {tag: 'At work · Hindi', text: 'गेट नंबर दो पर उतरवाना', x: 1230, y: 610}
];

const VoiceBubble: React.FC<{v: (typeof VOICES)[number]; start: number; frame: number}> = ({v, start, frame}) => (
  <div style={{position: 'absolute', left: v.x, top: v.y, ...enter(frame, start, 14), fontFamily: font}}>
    <div style={{fontSize: 22, color: theme.teal, fontWeight: 600, marginBottom: 8}}>{v.tag}</div>
    <div style={{fontSize: 34, color: theme.ink}}>{v.text}</div>
  </div>
);

const Column: React.FC<{title: string; line: string; who: string; style: React.CSSProperties}> = ({
  title, line, who, style
}) => (
  <div style={{width: 620, padding: '10px 0 10px 36px', borderLeft: `4px solid ${theme.muted}`, ...style}}>
    <div style={{fontSize: 44, fontWeight: 600, color: theme.ink}}>{title}</div>
    <div style={{fontSize: 34, color: theme.inkSoft, marginTop: 20, lineHeight: 1.35}}>{line}</div>
    <div style={{fontSize: 28, color: theme.teal, marginTop: 18, fontWeight: 600}}>{who}</div>
  </div>
);

export const ProblemScene: React.FC<{scene: TimedScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const total = scene.durS * fps;
  const bAt = total * 0.5;
  const cAt = total * 0.8;
  const aOut = lerp(frame, [bAt - 12, bAt], [1, 0]);
  const bOut = lerp(frame, [cAt - 10, cAt], [1, 0]);

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font}}>
      <AbsoluteFill style={{opacity: aOut}}>
        {VOICES.map((v, i) => <VoiceBubble key={i} v={v} start={12 + i * 22} frame={frame} />)}
      </AbsoluteFill>
      {frame >= bAt - 12 && (
        <AbsoluteFill style={{opacity: bOut, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 60, paddingBottom: 80}}>
          <Column style={enter(frame, bAt, 14)} title="Wispr Flow"
            line="You speak, it types for you." who="Helps the person who writes" />
          <Column style={{...enter(frame, bAt + 40, 14), borderLeftColor: theme.teal}} title="Flow Read"
            line="Speech around you becomes English text." who="For the person who reads" />
        </AbsoluteFill>
      )}
      {frame >= cAt - 10 && (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', background: theme.bgDeep,
          opacity: lerp(frame, [cAt - 10, cAt], [0, 1]), paddingBottom: 80}}>
          <div style={{...enter(frame, cAt, 16), fontSize: 120, fontWeight: 600, color: '#fff', letterSpacing: -2}}>Flow Read</div>
          <div style={{...enter(frame, cAt + 10, 16), fontSize: 42, color: '#9BE3DE', marginTop: 10}}>
            Bengali, Hindi and Hinglish speech, as English text
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
