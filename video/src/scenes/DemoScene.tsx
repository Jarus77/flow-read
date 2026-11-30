import React from 'react';
import {AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Phone} from '../components/Phone';
import {Wave} from '../components/Icons';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import {SAMPLES, type TimedItem, type TimedScene} from '../timeline';

const STEPS: Record<string, string[]> = {
  read: ['Tap the Flow bubble', 'Tap a message or a voice note', 'Read the full English under it'],
  live: ['Phone on the table', 'Tap Start', 'English captions every few seconds'],
  call: ['Phone on speaker', 'Customer speech as English', 'Tap a reply, the app speaks Hindi']
};
const MODE_NO: Record<string, number> = {read: 1, live: 2, call: 3};
const LANG: Record<string, string> = {hi: 'Hindi', bn: 'Bengali', en: 'English'};
const HOLD_S = 2.5;

type Sample = Extract<TimedItem, {kind: 'sample'}>;

const Placeholder: React.FC<{scene: TimedScene; nowS: number}> = ({scene, nowS}) => (
  <AbsoluteFill style={{background: '#F0F4F3', fontFamily: font, padding: 28, justifyContent: 'center'}}>
    <div style={{border: `3px dashed ${theme.teal}`, borderRadius: 30, padding: 26, height: '100%'}}>
      <div style={{fontSize: 30, fontWeight: 800, color: theme.ink, marginTop: 40}}>Recording pending</div>
      <div style={{fontSize: 20, color: theme.inkSoft, marginTop: 8}}>recordings/{scene.slot}.mp4</div>
      <div style={{fontSize: 18, color: theme.inkSoft, marginTop: 4}}>needs at least {scene.durS.toFixed(1)} s</div>
      <div style={{marginTop: 24, height: 8, background: '#D9E2E0', borderRadius: 4}}>
        <div style={{height: 8, width: `${(nowS / scene.durS) * 100}%`, background: theme.teal, borderRadius: 4}} />
      </div>
      <div style={{fontSize: 20, color: theme.ink, marginTop: 6}}>t = {nowS.toFixed(1)} s</div>
      <div style={{marginTop: 18}}>
        {scene.items.filter((it) => it.kind !== 'pause').map((it, i) => {
          const on = nowS >= it.startS && nowS < it.startS + it.durS;
          const label = it.kind === 'sample' ? `audio: ${it.id}` : 'narration';
          return (
            <div key={i} style={{fontSize: 16, padding: '3px 0', color: on ? theme.teal : theme.muted, fontWeight: on ? 600 : 400}}>
              {it.startS.toFixed(1)}s  {label}
            </div>
          );
        })}
      </div>
    </div>
  </AbsoluteFill>
);

const HearingCard: React.FC<{sample: Sample; nowS: number; frame: number}> = ({sample, nowS, frame}) => {
  const info = SAMPLES[sample.id];
  const end = sample.startS + sample.durS;
  const live = nowS < end;
  const opacity = lerp(nowS, [sample.startS, sample.startS + 0.3, end + HOLD_S - 0.4, end + HOLD_S], [0, 1, 1, 0]);
  return (
    <div style={{opacity, background: theme.card, borderRadius: theme.radius, padding: '30px 34px',
      boxShadow: '0 12px 40px rgba(0,0,0,0.07)'}}>
      <div style={{fontSize: 22, letterSpacing: 1, color: theme.teal, fontWeight: 600}}>
        {sample.id.startsWith('call-reply') ? 'THE PHONE SAYS' : 'THE PHONE HEARS'}</div>
      <div style={{fontSize: 28, color: theme.inkSoft, marginTop: 10}}>{sample.who}</div>
      <div style={{margin: '16px 0'}}><Wave bars={26} height={36} phase={live ? frame / 4 : 0}
        color={live ? theme.teal : '#B8C6C4'} /></div>
      <div style={{fontSize: 34, color: theme.ink, lineHeight: 1.45}}>{info?.original}</div>
      <div style={{fontSize: 22, color: theme.muted, marginTop: 14}}>Spoken in {LANG[info?.language] ?? ''}</div>
    </div>
  );
};

export const DemoScene: React.FC<{scene: TimedScene; hasRecording: boolean}> = ({scene, hasRecording}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowS = frame / fps;
  const slot = scene.slot ?? 'read';
  const steps = STEPS[slot];
  const stepIdx = Math.min(steps.length - 1, Math.floor((nowS / scene.durS) * steps.length));
  const samples = scene.items.filter((it): it is Sample => it.kind === 'sample');
  const current = [...samples].reverse().find((s) => nowS >= s.startS && nowS < s.startS + s.durS + HOLD_S);

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font}}>
      <div style={{position: 'absolute', left: 110, top: 150, width: 560}}>
        <div style={{...enter(frame, 4), fontSize: 26, color: theme.teal, fontWeight: 600, letterSpacing: 1}}>
          MODE {MODE_NO[slot]} OF 3
        </div>
        <div style={{...enter(frame, 10), fontSize: 84, fontWeight: 800, color: theme.ink, lineHeight: 1.05, marginTop: 12}}>{scene.label}</div>
        <div style={{...enter(frame, 16), fontSize: 36, color: theme.inkSoft, marginTop: 14}}>{scene.sub}</div>
        <div style={{marginTop: 60}}>
          {steps.map((s, i) => (
            <div key={s} style={{display: 'flex', gap: 18, alignItems: 'center', padding: '14px 0', ...enter(frame, 24 + i * 8),
              color: i <= stepIdx ? theme.ink : theme.muted, fontSize: 32, fontWeight: i === stepIdx ? 600 : 400}}>
              <div style={{width: 44, height: 44, borderRadius: 22, flexShrink: 0, display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 24, color: '#fff', background: i <= stepIdx ? theme.teal : '#C9D3D1'}}>{i + 1}</div>
              {s}
            </div>
          ))}
        </div>
      </div>
      <div style={{position: 'absolute', left: (1920 - 432) / 2, top: 24}}>
        <Phone>
          {hasRecording
            ? <OffthreadVideo src={staticFile(`recordings/${slot}.mp4`)} muted
                style={{width: '100%', height: '100%', objectFit: 'cover'}} />
            : <Placeholder scene={scene} nowS={nowS} />}
        </Phone>
      </div>
      <div style={{position: 'absolute', left: 1300, top: 170, width: 520}}>
        {current && <HearingCard key={current.id} sample={current} nowS={nowS} frame={frame} />}
      </div>
    </AbsoluteFill>
  );
};
