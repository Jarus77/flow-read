import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {Subtitles} from './Subtitles';
import {theme} from './theme';
import {TIMELINE, toFrames, type TimedScene} from './timeline';
import {HookScene} from './scenes/HookScene';
import {ProblemScene} from './scenes/ProblemScene';
import {DemoScene} from './scenes/DemoScene';
import {WhyScene} from './scenes/WhyScene';
import {NextScene} from './scenes/NextScene';
import {CloseScene} from './scenes/CloseScene';

export type VideoProps = {recordings: {read: boolean; live: boolean; call: boolean}};

const SceneBody: React.FC<{scene: TimedScene; recordings: VideoProps['recordings']}> = ({scene, recordings}) => {
  switch (scene.kind) {
    case 'hook': return <HookScene scene={scene} />;
    case 'problem': return <ProblemScene scene={scene} />;
    case 'demo': return <DemoScene scene={scene} hasRecording={recordings[scene.slot as keyof VideoProps['recordings']]} />;
    case 'why': return <WhyScene scene={scene} />;
    case 'next': return <NextScene scene={scene} />;
    default: return <CloseScene scene={scene} />;
  }
};

const SceneAudio: React.FC<{scene: TimedScene}> = ({scene}) => (
  <>
    {scene.items.map((it, i) => {
      if (it.kind === 'pause') return null;
      const src = it.kind === 'narration' ? `narration/${it.id}.mp3` : `audio/${it.id}.mp3`;
      return (
        <Sequence key={i} from={toFrames(it.startS)} durationInFrames={Math.max(1, toFrames(it.durS) + 2)} layout="none">
          <Audio src={staticFile(src)} volume={it.kind === 'sample' ? 0.95 : 1} />
        </Sequence>
      );
    })}
  </>
);

export const FlowReadVideo: React.FC<VideoProps> = ({recordings}) => (
  <AbsoluteFill style={{background: theme.bg}}>
    {TIMELINE.scenes.map((scene) => (
      <Sequence key={scene.id} from={toFrames(scene.startS)} durationInFrames={toFrames(scene.durS)}>
        <SceneBody scene={scene} recordings={recordings} />
        <SceneAudio scene={scene} />
      </Sequence>
    ))}
    <Subtitles />
  </AbsoluteFill>
);
