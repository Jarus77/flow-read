import React from 'react';

type P = {size?: number; color?: string};

export const MicIcon: React.FC<P> = ({size = 64, color = 'currentColor'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);

export const TextIcon: React.FC<P> = ({size = 64, color = 'currentColor'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
    <path d="M4 6h16M4 11h16M4 16h10" />
  </svg>
);

export const Wave: React.FC<{bars?: number; color?: string; height?: number; phase?: number}> = ({
  bars = 18, color = '#138A86', height = 28, phase = 0
}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 3, height}}>
    {Array.from({length: bars}, (_, i) => {
      const h = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + phase));
      return <div key={i} style={{width: 4, height: height * h, borderRadius: 2, background: color}} />;
    })}
  </div>
);
