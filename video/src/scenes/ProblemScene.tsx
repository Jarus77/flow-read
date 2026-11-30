import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {MicIcon, TextIcon, Wave} from '../components/Icons';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const VOICES = [
  {tag: 'Voice note · Bengali', text: 'কাল সকাল আটটায় প্লাম্বার আসবে', x: 260, y: 170},
  {tag: 'At dinner · Hindi', text: 'इतवार को पिंकी दीदी की शादी है', x: 1180, y: 230},
  {tag: 'On a call · Hinglish', text: 'gate se andar aake left lo', x: 330, y: 640},
  {tag: 'At work · Hindi', text: 'गेट नंबर दो पर उतरवाना', x: 1230, y: 610}
];

const Person: React.FC = () => (
  <svg width={180} height={240} viewBox="0 0 180 240">
    <circle cx="90" cy="62" r="46" fill={theme.teal} />
    <path d="M10 236c0-56 36-96 80-96s80 40 80 96z" fill={theme.teal} opacity={0.85} />
  </svg>
);

const VoiceBubble: React.FC<{v: (typeof VOICES)[number]; start: number; frame: number}> = ({v, start, frame}) => (
  <div style={{position: 'absolute', left: v.x, top: v.y, ...enter(frame, start, 14), background: theme.card,
    borderRadius: 22, padding: '18px 26px', boxShadow: '0 10px 30px rgba(0,0,0,0.08)', fontFamily: font}}>
    <div style={{fontSize: 22, color: theme.teal, fontWeight: 600, marginBottom: 8}}>{v.tag}</div>
    <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
      <Wave phase={frame / 6} />
      <div style={{fontSize: 30, color: theme.ink}}>{v.text}</div>
    </div>
  </div>
);

const Column: React.FC<{icon: React.ReactNode; title: string; line: string; who: string; style: React.CSSProperties}> = ({
  icon, title, line, who, style
}) => (
  <div style={{width: 620, background: theme.card, borderRadius: theme.radius, padding: '40px 44px', ...style}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 18, color: theme.teal}}>{icon}
      <span style={{fontSize: 44, fontWeight: 800, color: theme.ink}}>{title}</span></div>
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
        <div style={{position: 'absolute', left: 870, top: 330}}><Person /></div>
        {VOICES.map((v, i) => <VoiceBubble key={i} v={v} start={12 + i * 22} frame={frame} />)}
      </AbsoluteFill>
      {frame >= bAt - 12 && (
        <AbsoluteFill style={{opacity: bOut, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 60, paddingBottom: 80}}>
          <Column style={enter(frame, bAt, 14)} icon={<MicIcon size={56} />} title="Wispr Flow"
            line="You speak, it types for you." who="Helps the person speaking" />
          <Column style={{...enter(frame, bAt + 40, 14), border: `4px solid ${theme.teal}`}} icon={<TextIcon size={56} />} title="Flow Read"
            line="Speech around you becomes English text." who="Helps the person reading" />
        </AbsoluteFill>
      )}
      {frame >= cAt - 10 && (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', background: theme.bgDeep,
          opacity: lerp(frame, [cAt - 10, cAt], [0, 1]), paddingBottom: 80}}>
          <div style={{...enter(frame, cAt, 16), fontSize: 140, fontWeight: 800, color: '#fff', letterSpacing: -2}}>Flow Read</div>
          <div style={{...enter(frame, cAt + 10, 16), fontSize: 42, color: '#9BE3DE', marginTop: 10}}>
            Bengali, Hindi and Hinglish speech, as English text
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
