import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadBengali} from '@remotion/google-fonts/NotoSansBengali';
import {loadFont as loadDevanagari} from '@remotion/google-fonts/NotoSansDevanagari';

const inter = loadInter('normal', {weights: ['400', '600', '800'], subsets: ['latin']});
const bn = loadBengali('normal', {weights: ['400', '600'], subsets: ['bengali']});
const hi = loadDevanagari('normal', {weights: ['400', '600'], subsets: ['devanagari']});

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

// Latin first, then the Indic fonts as fallbacks so mixed-script strings render correctly.
export const font = `${inter.fontFamily}, ${hi.fontFamily}, ${bn.fontFamily}, sans-serif`;

export const theme = {
  bg: '#F5F2EC',
  bgDeep: '#0F2A2B',
  ink: '#16201F',
  inkSoft: '#4F5B59',
  muted: '#8A9391',
  teal: '#138A86',
  tealSoft: '#D5ECEA',
  card: '#FFFFFF',
  waGreen: '#DCF8C6',
  waBg: '#ECE5DD',
  translateBlue: '#1A73E8',
  radius: 24
};
