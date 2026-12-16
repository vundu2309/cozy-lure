import { useEffect } from 'react';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function CoinFlyOverlay() {
  const coinFlyEvent = useGameStore((s) => s.coinFlyEvent);
  const clearCoinFlyEvent = useGameStore((s) => s.clearCoinFlyEvent);

  useEffect(() => {
    if (!coinFlyEvent) return;
    const t = window.setTimeout(() => {
      clearCoinFlyEvent();
    }, 1050);
    return () => window.clearTimeout(t);
  }, [coinFlyEvent, clearCoinFlyEvent]);

  if (!coinFlyEvent) return null;

  return (
    <div key={coinFlyEvent.id} className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      {/* Arcing coins flying from center to top-left HUD */}
      {[0, 1, 2, 3, 4].map((idx) => (
        <div
          key={idx}
          className="animate-coin-arc absolute left-1/2 top-1/2"
          style={{
            animationDelay: `${idx * 70}ms`,
            marginLeft: `${(idx - 2) * 14}px`,
            marginTop: `${(idx % 2) * 10}px`,
          }}
        >
          <PixelIcon name="coin" size={20} />
        </div>
      ))}

      {/* Floating +Amount label */}
      <div className="animate-float-coin absolute left-1/2 top-[44%] flex items-center gap-1 rounded border-2 border-[#ffd166] bg-[#2c1e16]/95 px-3 py-1 text-sm font-bold text-[#ffe58f] shadow-lg">
        <PixelIcon name="coin" size={16} />
        <span>+{coinFlyEvent.amount}</span>
      </div>
    </div>
  );
}
