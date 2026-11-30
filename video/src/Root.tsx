import React from 'react';
import {Composition, staticFile} from 'remotion';
import {FlowReadVideo, type VideoProps} from './FlowReadVideo';
import {FPS, HEIGHT, WIDTH} from './theme';
import {TIMELINE, toFrames} from './timeline';

const SLOTS = ['read', 'live', 'call'] as const;

const exists = async (path: string): Promise<boolean> => {
  try {
    const res = await fetch(staticFile(path), {method: 'HEAD'});
    return res.ok;
  } catch {
    return false;
  }
};

const defaultProps: VideoProps = {recordings: {read: false, live: false, call: false}};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="FlowRead"
    component={FlowReadVideo}
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={toFrames(TIMELINE.totalS)}
    defaultProps={defaultProps}
    calculateMetadata={async ({props}) => {
      const found = await Promise.all(SLOTS.map((s) => exists(`recordings/${s}.mp4`)));
      const recordings = Object.fromEntries(SLOTS.map((s, i) => [s, found[i]])) as VideoProps['recordings'];
      return {props: {...props, recordings}};
    }}
  />
);
