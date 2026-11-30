import React from 'react';

export const SCREEN_W = 400;
export const SCREEN_H = 866;
const BEZEL = 16;

export const Phone: React.FC<{children: React.ReactNode; scale?: number; style?: React.CSSProperties}> = ({
  children, scale = 1, style
}) => (
  <div style={{
    width: SCREEN_W + BEZEL * 2, height: SCREEN_H + BEZEL * 2, padding: BEZEL,
    borderRadius: 64, background: '#111615', boxShadow: '0 30px 80px rgba(10,30,30,0.28)',
    transform: `scale(${scale})`, transformOrigin: 'center', position: 'relative', ...style
  }}>
    <div style={{width: SCREEN_W, height: SCREEN_H, borderRadius: 50, overflow: 'hidden', position: 'relative', background: '#fff'}}>
      {children}
    </div>
    <div style={{position: 'absolute', top: BEZEL + 12, left: '50%', width: 110, height: 30, marginLeft: -55,
      borderRadius: 20, background: '#111615'}} />
  </div>
);
