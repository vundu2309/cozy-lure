import type { RetrieveCadence } from '@/game/simulation/types';

export type PixelIconName =
  | 'coin'
  | 'tank'
  | 'scale'
  | 'ruler'
  | 'rod'
  | 'sell'
  | 'keep'
  | 'fire'
  | 'upgrade'
  | 'camp'
  | 'sound_on'
  | 'sound_off'
  | 'map'
  | 'close'
  | 'check'
  | 'lock'
  | 'star'
  | 'lure'
  | 'buff'
  | 'fish'
  | 'user'
  | 'cadence_slow'
  | 'cadence_steady'
  | 'cadence_twitch'
  | 'cadence_fast';

interface PixelIconProps {
  name: PixelIconName;
  size?: number;
  className?: string;
}

export function cadenceToIcon(cadence: RetrieveCadence): PixelIconName {
  switch (cadence) {
    case 'SLOW':
      return 'cadence_slow';
    case 'STEADY':
      return 'cadence_steady';
    case 'TWITCH':
      return 'cadence_twitch';
    case 'FAST':
      return 'cadence_fast';
  }
}

export function PixelIcon({ name, size = 20, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      {renderIconPixels(name)}
    </svg>
  );
}

function renderIconPixels(name: PixelIconName) {
  switch (name) {
    case 'coin':
      return (
        <>
          <rect x="4" y="2" width="8" height="12" fill="#f4b41b" />
          <rect x="2" y="4" width="12" height="8" fill="#f4b41b" />
          <rect x="4" y="3" width="8" height="10" fill="#ffd166" />
          <rect x="7" y="5" width="2" height="6" fill="#d97706" />
        </>
      );
    case 'tank':
      return (
        <>
          <rect x="2" y="4" width="12" height="9" fill="#8ad4d9" />
          <rect x="3" y="5" width="10" height="7" fill="#226b75" />
          <rect x="3" y="10" width="10" height="2" fill="#bfa478" />
          <rect x="6" y="7" width="4" height="2" fill="#f4a261" />
          <rect x="5" y="7" width="1" height="2" fill="#e76f51" />
        </>
      );
    case 'scale':
      return (
        <>
          <rect x="6" y="2" width="4" height="2" fill="#94a3b8" />
          <rect x="3" y="4" width="10" height="9" fill="#64748b" />
          <rect x="4" y="5" width="8" height="7" fill="#e2e8f0" />
          <rect x="7" y="6" width="2" height="4" fill="#ef4444" />
        </>
      );
    case 'ruler':
      return (
        <>
          <rect x="2" y="5" width="12" height="6" fill="#e9c46a" />
          <rect x="4" y="5" width="1" height="3" fill="#7c5329" />
          <rect x="7" y="5" width="1" height="2" fill="#7c5329" />
          <rect x="10" y="5" width="1" height="3" fill="#7c5329" />
          <rect x="12" y="5" width="1" height="2" fill="#7c5329" />
        </>
      );
    case 'rod':
      return (
        <>
          <rect x="2" y="11" width="3" height="3" fill="#c79c63" />
          <rect x="4" y="9" width="2" height="2" fill="#94a3b8" />
          <rect x="6" y="7" width="2" height="2" fill="#2d3b38" />
          <rect x="8" y="5" width="2" height="2" fill="#2d3b38" />
          <rect x="10" y="3" width="2" height="2" fill="#2d3b38" />
          <rect x="12" y="2" width="2" height="2" fill="#ffd166" />
        </>
      );
    case 'sell':
      return (
        <>
          <rect x="5" y="2" width="6" height="2" fill="#a87444" />
          <rect x="3" y="4" width="10" height="10" fill="#c79052" />
          <rect x="6" y="6" width="4" height="6" fill="#ffd166" />
          <rect x="7" y="7" width="2" height="4" fill="#d97706" />
        </>
      );
    case 'keep':
      return (
        <>
          <rect x="2" y="4" width="12" height="9" fill="#8ad4d9" />
          <rect x="3" y="5" width="10" height="7" fill="#1e6f7a" />
          <rect x="7" y="3" width="2" height="5" fill="#4ade80" />
          <rect x="5" y="6" width="6" height="2" fill="#4ade80" />
        </>
      );
    case 'fire':
      return (
        <>
          <rect x="6" y="2" width="4" height="3" fill="#ffd166" />
          <rect x="4" y="5" width="8" height="5" fill="#ff7b00" />
          <rect x="6" y="6" width="4" height="4" fill="#ffe58f" />
          <rect x="3" y="11" width="10" height="2" fill="#6b4528" />
        </>
      );
    case 'upgrade':
      return (
        <>
          <rect x="7" y="2" width="2" height="11" fill="#4ade80" />
          <rect x="5" y="4" width="6" height="2" fill="#4ade80" />
          <rect x="3" y="6" width="10" height="2" fill="#4ade80" />
        </>
      );
    case 'camp':
      return (
        <>
          <rect x="7" y="3" width="2" height="2" fill="#e78a3c" />
          <rect x="5" y="5" width="6" height="3" fill="#e78a3c" />
          <rect x="3" y="8" width="10" height="5" fill="#d9792b" />
          <rect x="6" y="9" width="4" height="4" fill="#3b2c26" />
        </>
      );
    case 'sound_on':
      return (
        <>
          <rect x="2" y="6" width="3" height="4" fill="#f8fafc" />
          <rect x="5" y="4" width="3" height="8" fill="#f8fafc" />
          <rect x="10" y="5" width="1" height="6" fill="#ffd166" />
          <rect x="12" y="3" width="1" height="10" fill="#ffd166" />
        </>
      );
    case 'sound_off':
      return (
        <>
          <rect x="2" y="6" width="3" height="4" fill="#94a3b8" />
          <rect x="5" y="4" width="3" height="8" fill="#94a3b8" />
          <rect x="10" y="5" width="2" height="2" fill="#ef4444" />
          <rect x="12" y="7" width="2" height="2" fill="#ef4444" />
          <rect x="10" y="9" width="2" height="2" fill="#ef4444" />
          <rect x="12" y="5" width="2" height="2" fill="#ef4444" />
          <rect x="10" y="7" width="2" height="2" fill="#ef4444" />
          <rect x="12" y="9" width="2" height="2" fill="#ef4444" />
        </>
      );
    case 'map':
      return (
        <>
          <rect x="2" y="3" width="12" height="10" fill="#efe2bc" />
          <rect x="4" y="5" width="4" height="5" fill="#4c968e" />
          <rect x="10" y="6" width="2" height="2" fill="#d94e34" />
        </>
      );
    case 'close':
      return (
        <>
          <rect x="3" y="3" width="2" height="2" fill="#f8fafc" />
          <rect x="5" y="5" width="2" height="2" fill="#f8fafc" />
          <rect x="7" y="7" width="2" height="2" fill="#f8fafc" />
          <rect x="9" y="9" width="2" height="2" fill="#f8fafc" />
          <rect x="11" y="11" width="2" height="2" fill="#f8fafc" />
          <rect x="11" y="3" width="2" height="2" fill="#f8fafc" />
          <rect x="9" y="5" width="2" height="2" fill="#f8fafc" />
          <rect x="5" y="9" width="2" height="2" fill="#f8fafc" />
          <rect x="3" y="11" width="2" height="2" fill="#f8fafc" />
        </>
      );
    case 'check':
      return (
        <>
          <rect x="3" y="8" width="2" height="2" fill="#4ade80" />
          <rect x="5" y="10" width="2" height="2" fill="#4ade80" />
          <rect x="7" y="8" width="2" height="2" fill="#4ade80" />
          <rect x="9" y="6" width="2" height="2" fill="#4ade80" />
          <rect x="11" y="4" width="2" height="2" fill="#4ade80" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="5" y="3" width="6" height="4" fill="#94a3b8" />
          <rect x="6" y="4" width="4" height="3" fill="#1e293b" />
          <rect x="4" y="7" width="8" height="6" fill="#cbd5e1" />
        </>
      );
    case 'star':
      return (
        <>
          <rect x="7" y="2" width="2" height="12" fill="#ffd166" />
          <rect x="2" y="6" width="12" height="2" fill="#ffd166" />
          <rect x="4" y="4" width="8" height="6" fill="#ffd166" />
        </>
      );
    case 'lure':
      return (
        <>
          <rect x="3" y="6" width="8" height="4" fill="#f25c54" />
          <rect x="10" y="7" width="2" height="2" fill="#ffffff" />
          <rect x="5" y="10" width="2" height="3" fill="#cbd5e1" />
          <rect x="2" y="7" width="2" height="2" fill="#ffd166" />
        </>
      );
    case 'buff':
      return (
        <>
          <rect x="6" y="2" width="4" height="3" fill="#4ade80" />
          <rect x="4" y="5" width="8" height="8" fill="#22c55e" />
          <rect x="6" y="7" width="4" height="4" fill="#bbf7d0" />
        </>
      );
    case 'fish':
      return (
        <>
          <rect x="4" y="6" width="8" height="4" fill="#60a5fa" />
          <rect x="2" y="5" width="2" height="6" fill="#3b82f6" />
          <rect x="10" y="7" width="1" height="1" fill="#1e293b" />
        </>
      );
    case 'user':
      return (
        <>
          <rect x="6" y="3" width="4" height="4" fill="#e2e8f0" />
          <rect x="4" y="8" width="8" height="5" fill="#94a3b8" />
        </>
      );
    case 'cadence_slow':
      return (
        <>
          <rect x="2" y="9" width="12" height="2" fill="#93c5fd" />
        </>
      );
    case 'cadence_steady':
      return (
        <>
          <rect x="2" y="6" width="12" height="2" fill="#6ee7b7" />
          <rect x="2" y="10" width="12" height="2" fill="#6ee7b7" />
        </>
      );
    case 'cadence_twitch':
      return (
        <>
          <rect x="2" y="8" width="3" height="2" fill="#fde047" />
          <rect x="5" y="5" width="3" height="2" fill="#fde047" />
          <rect x="8" y="9" width="3" height="2" fill="#fde047" />
          <rect x="11" y="5" width="3" height="2" fill="#fde047" />
        </>
      );
    case 'cadence_fast':
      return (
        <>
          <rect x="2" y="4" width="12" height="2" fill="#fb923c" />
          <rect x="2" y="8" width="12" height="2" fill="#fb923c" />
          <rect x="2" y="12" width="12" height="2" fill="#fb923c" />
        </>
      );
  }
}
