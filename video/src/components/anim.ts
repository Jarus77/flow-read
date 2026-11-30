import {Easing, interpolate} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 0 -> 1 between frame `start` and `start + dur`, eased. */
export const ramp = (frame: number, start: number, dur = 15): number =>
  interpolate(frame, [start, start + dur], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});

/** Style for a fade-and-rise entrance. */
export const enter = (frame: number, start: number, dur = 15, dist = 24): React.CSSProperties => {
  const p = ramp(frame, start, dur);
  return {opacity: p, transform: `translateY(${(1 - p) * dist}px)`};
};

export const lerp = (frame: number, input: number[], output: number[]): number =>
  interpolate(frame, input, output, clamp);
