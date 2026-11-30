import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Phone, SCREEN_W} from '../components/Phone';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import type {TimedScene} from '../timeline';

const MSGS = [
  {who: 'Ranjit da', text: 'আজ সাড়ে দশটায় সবাই সল্টলেক সেক্টর ফাইভের সাইটে চলে আসবে।',
    en: 'Everyone come to the Salt Lake Sector V site at 10:30 today.'},
  {who: 'Pooja', text: 'kal 9 baje site pe aa jana, cement ka order 40 bags ka confirm ho gaya hai',
    en: 'Come to the site at 9 tomorrow. The order for 40 bags of cement is confirmed.'},
  {who: 'Sunil', text: 'मैं साढ़े बारह बजे हार्डवेयर की दुकान जा रहा हूँ।',
    en: "I'm going to the hardware shop at 12:30."}
];
const CYCLE_S = 4.4;

const Bubble: React.FC<{who: string; text: string; glow: number}> = ({who, text, glow}) => (
  <div style={{background: '#fff', borderRadius: 14, padding: '10px 14px', margin: '10px 14px', maxWidth: 320,
    boxShadow: `0 0 0 ${glow * 4}px rgba(19,138,134,${glow * 0.6})`, fontFamily: font}}>
    <div style={{color: theme.teal, fontSize: 15, fontWeight: 600}}>{who}</div>
    <div style={{fontSize: 19, color: theme.ink, lineHeight: 1.35}}>{text}</div>
  </div>
);

const ChatPanel: React.FC<{active: number; glow: number; copyTip: number}> = ({active, glow, copyTip}) => (
  <div style={{width: SCREEN_W, height: '100%', background: theme.waBg, position: 'relative'}}>
    <div style={{background: '#075E54', color: '#fff', padding: '58px 18px 14px', fontFamily: font}}>
      <div style={{fontSize: 21, fontWeight: 600}}>Kolkata Site Team</div>
      <div style={{fontSize: 14, opacity: 0.8}}>Ranjit da, Sunil, Pooja, You</div>
    </div>
    {MSGS.map((m, i) => (
      <div key={i} style={{position: 'relative'}}>
        <Bubble who={m.who} text={m.text} glow={i === active ? glow : 0} />
        {i === active && copyTip > 0 && (
          <div style={{position: 'absolute', right: 30, top: -6, opacity: copyTip, background: '#222', color: '#fff',
            fontFamily: font, fontSize: 17, padding: '6px 14px', borderRadius: 10}}>Copy</div>
        )}
      </div>
    ))}
  </div>
);

const TranslatePanel: React.FC<{msg: (typeof MSGS)[number]; typed: number; out: number}> = ({msg, typed, out}) => (
  <div style={{width: SCREEN_W, height: '100%', background: '#fff', fontFamily: font}}>
    <div style={{padding: '58px 18px 14px', fontSize: 22, color: '#5f6368', borderBottom: '1px solid #e0e0e0'}}>
      <span style={{color: theme.translateBlue, fontWeight: 600}}>Translate</span>
      <div style={{fontSize: 15, marginTop: 6}}>Detect language  →  English</div>
    </div>
    <div style={{padding: 18, fontSize: 20, minHeight: 170, color: theme.ink, lineHeight: 1.4}}>
      {msg.text.slice(0, Math.round(msg.text.length * typed))}
    </div>
    <div style={{margin: '0 14px', padding: 18, background: '#F1F6FE', borderRadius: 12, minHeight: 150,
      fontSize: 20, color: theme.translateBlue, lineHeight: 1.4, opacity: out}}>{msg.en}</div>
  </div>
);

export const HookScene: React.FC<{scene: TimedScene}> = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cycleF = CYCLE_S * fps;
  const n = Math.floor(frame / cycleF);
  const t = (frame % cycleF) / cycleF;
  const msg = MSGS[n % MSGS.length];
  const slide = lerp(t, [0.3, 0.4, 0.86, 0.96], [0, 1, 1, 0]);
  const steps = ['Copy the message', 'Open Google Translate', 'Paste. Read. Go back.', 'Next message'];
  const stepIdx = t < 0.3 ? 0 : t < 0.42 ? 1 : t < 0.86 ? 2 : 3;

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font, flexDirection: 'row', alignItems: 'center'}}>
      <div style={{width: 900, paddingLeft: 150, paddingBottom: 120}}>
        <div style={{...enter(frame, 6), fontSize: 30, color: theme.teal, fontWeight: 600, letterSpacing: 1}}>EVERY DAY, AT WORK</div>
        <div style={{...enter(frame, 14), fontSize: 64, fontWeight: 800, color: theme.ink, lineHeight: 1.1, marginTop: 14}}>
          One message at a time
        </div>
        <div style={{marginTop: 44}}>
          {steps.map((s, i) => (
            <div key={s} style={{fontSize: 36, padding: '10px 0', color: i === stepIdx ? theme.ink : theme.muted,
              fontWeight: i === stepIdx ? 600 : 400, opacity: lerp(frame, [20 + i * 8, 34 + i * 8], [0, 1])}}>
              {i + 1}. {s}
            </div>
          ))}
        </div>
        <div style={{marginTop: 40, fontSize: 30, color: theme.inkSoft, opacity: lerp(frame, [40, 55], [0, 1])}}>
          Messages translated today: <b style={{color: theme.ink}}>{n + 1}</b>
        </div>
      </div>
      <div style={{flex: 1, display: 'flex', justifyContent: 'center', alignSelf: 'flex-start', marginTop: -40}}>
        <Phone scale={0.86}>
          <div style={{display: 'flex', width: SCREEN_W * 2, height: '100%', transform: `translateX(${-slide * SCREEN_W}px)`}}>
            <ChatPanel active={n % MSGS.length} glow={lerp(t, [0.02, 0.12], [0, 1])} copyTip={lerp(t, [0.14, 0.2, 0.3, 0.34], [0, 1, 1, 0])} />
            <TranslatePanel msg={msg} typed={lerp(t, [0.42, 0.5], [0, 1])} out={lerp(t, [0.58, 0.66], [0, 1])} />
          </div>
        </Phone>
      </div>
    </AbsoluteFill>
  );
};
