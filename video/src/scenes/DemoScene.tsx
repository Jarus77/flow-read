import React from 'react';
import {AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Phone} from '../components/Phone';
import {enter, lerp} from '../components/anim';
import {font, theme} from '../theme';
import {SAMPLES, type TimedItem, type TimedScene} from '../timeline';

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
    <div style={{opacity, borderLeft: `4px solid ${theme.teal}`, paddingLeft: 28}}>
      <div style={{fontSize: 28, color: theme.inkSoft}}>{sample.who}</div>
      <div style={{fontSize: 34, color: live ? theme.ink : theme.inkSoft, lineHeight: 1.45, marginTop: 14}}>{info?.original}</div>
      <div style={{fontSize: 22, color: theme.muted, marginTop: 14}}>Spoken in {LANG[info?.language] ?? ''}</div>
    </div>
  );
};

export const DemoScene: React.FC<{scene: TimedScene; hasRecording: boolean}> = ({scene, hasRecording}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowS = frame / fps;
  const slot = scene.slot ?? 'read';
  const samples = scene.items.filter((it): it is Sample => it.kind === 'sample');
  const current = [...samples].reverse().find((s) => nowS >= s.startS && nowS < s.startS + s.durS + HOLD_S);

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: font}}>
      <div style={{position: 'absolute', left: 110, top: 170, width: 560}}>
        <div style={{...enter(frame, 6), fontSize: 64, fontWeight: 600, color: theme.ink, lineHeight: 1.1}}>{scene.label}</div>
        <div style={{...enter(frame, 12), fontSize: 34, color: theme.inkSoft, marginTop: 14}}>{scene.sub}</div>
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
