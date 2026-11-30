import plan from './plan.json';
import durations from './durations.json';
import samples from './samples.json';
import {FPS} from './theme';

export type PlanItem =
  | {kind: 'narration'; id: string; text: string; en: string; roman?: string}
  | {kind: 'sample'; id: string; who: string}
  | {kind: 'pause'; s: number};

export type PlanScene = {
  id: string; kind: string; slot?: string; label?: string; sub?: string;
  tailPad: number; items: PlanItem[];
};

export type TimedItem = PlanItem & {startS: number; durS: number};
export type TimedScene = Omit<PlanScene, 'items'> & {startS: number; durS: number; items: TimedItem[]};
export type SampleInfo = {language: string; original: string; english: string};

const D = durations as Record<string, number>;
export const SAMPLES = samples as Record<string, SampleInfo>;
export const GITHUB: string = plan.github;

const itemDur = (it: PlanItem): number => (it.kind === 'pause' ? it.s : D[it.id] ?? 0);

export const buildTimeline = (): {scenes: TimedScene[]; totalS: number} => {
  let cursor = 0;
  const scenes = (plan.scenes as PlanScene[]).map((scene) => {
    let t = 0;
    const items = scene.items.map((it) => {
      const timed = {...it, startS: t, durS: itemDur(it)} as TimedItem;
      t += timed.durS;
      return timed;
    });
    const durS = t + scene.tailPad;
    const out: TimedScene = {...scene, items, startS: cursor, durS};
    cursor += durS;
    return out;
  });
  return {scenes, totalS: cursor};
};

export const TIMELINE = buildTimeline();
export const toFrames = (s: number): number => Math.round(s * FPS);
