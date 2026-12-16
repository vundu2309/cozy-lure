import { useState } from 'react';
import { LURES } from '@/data/lures';
import { getRodStats, ROD_UPGRADES } from '@/data/upgrades';
import { canAffordRodUpgrade, getNextRodUpgradePrice, getRodPowerSummary } from '@/game/simulation/economy';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function BackpackModal() {
  const [tab, setTab] = useState<'rod' | 'lures'>('rod');
  const [upgradeBurst, setUpgradeBurst] = useState(false);

  const coins = useGameStore((s) => s.coins);
  const rodLevel = useGameStore((s) => s.rodLevel);
  const equippedLureId = useGameStore((s) => s.equippedLureId);
  const unlockedLures = useGameStore((s) => s.unlockedLures);
  const upgradeRod = useGameStore((s) => s.upgradeRod);
  const buyOrEquipLure = useGameStore((s) => s.buyOrEquipLure);
  const setCampModal = useGameStore((s) => s.setCampModal);

  const nextPrice = getNextRodUpgradePrice(rodLevel);
  const canUpgrade = canAffordRodUpgrade(coins, rodLevel);
  const rodStats = getRodStats(rodLevel);
  const summary = getRodPowerSummary(rodLevel);

  return (
    <div
      data-testid="backpack-modal"
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      onClick={() => setCampModal(null)}
    >
      <div
        className="animate-pop-in w-full max-w-[340px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-3 text-[#f8efd4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Icon tabs + coin + close */}
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="tab-rod"
              onClick={() => setTab('rod')}
              className={`flex h-10 w-12 items-center justify-center rounded border-2 ${
                tab === 'rod'
                  ? 'border-[#ffd166] bg-[#5c3d24]'
                  : 'border-[#4a311d] bg-[#1f150f]'
              }`}
            >
              <PixelIcon name="rod" size={22} />
            </button>
            <button
              type="button"
              data-testid="tab-lures"
              onClick={() => setTab('lures')}
              className={`flex h-10 w-12 items-center justify-center rounded border-2 ${
                tab === 'lures'
                  ? 'border-[#ffd166] bg-[#5c3d24]'
                  : 'border-[#4a311d] bg-[#1f150f]'
              }`}
            >
              <img
                src={`/assets/lure_${equippedLureId}.png`}
                alt="Lure"
                className="h-6 w-6 object-contain"
              />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-[#5c3d24] bg-[#1f150f] px-2 py-1 text-xs font-bold text-[#ffd166]">
              <PixelIcon name="coin" size={14} />
              <span>{coins}</span>
            </div>
            <button
              type="button"
              data-testid="modal-close"
              onClick={() => setCampModal(null)}
              className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#3d281b]"
            >
              <PixelIcon name="close" size={16} />
            </button>
          </div>
        </div>

        {tab === 'rod' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded border-2 border-[#4a311d] bg-[#1f150f] p-3">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/rod_fpv.png"
                  alt="Rod"
                  className="h-10 w-10 object-contain"
                />
                <div className="flex items-center gap-0.5">
                  {ROD_UPGRADES.map((r) => (
                    <PixelIcon
                      key={r.level}
                      name="star"
                      size={14}
                      className={r.level <= rodLevel ? 'opacity-100' : 'opacity-25'}
                    />
                  ))}
                </div>
              </div>
              <span className="text-sm font-bold text-[#ffd166]">Lv.{rodLevel}</span>
            </div>

            <div className="space-y-2 rounded border-2 border-[#4a311d] bg-[#1f150f] p-3 text-xs">
              <div className="flex items-center gap-2">
                <PixelIcon name="upgrade" size={16} />
                <div className="h-3 flex-1 overflow-hidden rounded-sm bg-[#3b281c]">
                  <div
                    className="h-full bg-[#4ade80] transition-all"
                    style={{ width: `${summary.powerPct}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono">{Math.round(rodStats.castPower * 100)}</span>
              </div>

              <div className="flex items-center gap-2">
                <PixelIcon name="check" size={16} />
                <div className="h-3 flex-1 overflow-hidden rounded-sm bg-[#3b281c]">
                  <div
                    className="h-full bg-[#60a5fa] transition-all"
                    style={{ width: `${summary.controlPct}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono">{Math.round(rodStats.control * 100)}</span>
              </div>
            </div>

            {nextPrice !== null ? (
              <button
                type="button"
                data-testid="btn-upgrade-rod"
                disabled={!canUpgrade}
                onClick={() => {
                  if (upgradeRod()) {
                    setUpgradeBurst(true);
                    window.setTimeout(() => setUpgradeBurst(false), 750);
                  }
                }}
                className={`relative flex w-full items-center justify-center gap-3 rounded border-2 py-2.5 text-sm font-bold ${
                  canUpgrade
                    ? 'border-[#4ade80] bg-[#1b4d33] text-[#d1fae5] active:scale-95'
                    : 'border-[#4a311d] bg-[#231914] text-[#94a3b8] opacity-60'
                }`}
              >
                <PixelIcon name="upgrade" size={18} />
                <span className="flex items-center gap-1 text-[#ffd166]">
                  <PixelIcon name="coin" size={16} />
                  {nextPrice}
                </span>
                {upgradeBurst && (
                  <span className="animate-upgrade-burst pointer-events-none absolute inset-0 rounded border-2 border-[#ffd166]" />
                )}
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded border-2 border-[#ffd166] bg-[#3d2d14] py-2 text-xs font-bold text-[#ffd166]">
                <PixelIcon name="star" size={16} />
                <span>MAX</span>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {LURES.map((lure) => {
              const unlocked = unlockedLures.includes(lure.id);
              const equipped = equippedLureId === lure.id;
              const affordable = coins >= lure.price;

              return (
                <button
                  key={lure.id}
                  type="button"
                  data-testid={`lure-item-${lure.id}`}
                  disabled={!unlocked && !affordable}
                  onClick={() => buyOrEquipLure(lure.id)}
                  className={`flex items-center justify-between rounded border-2 px-2.5 py-1.5 ${
                    equipped
                      ? 'border-[#ffd166] bg-[#4d3521]'
                      : unlocked
                        ? 'border-[#4a311d] bg-[#1f150f]'
                        : affordable
                          ? 'border-[#2d6a4f] bg-[#182e24]'
                          : 'border-[#38271c] bg-[#17100c] opacity-55'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded border border-[#4a311d] bg-[#162726] p-1">
                      <img
                        src={`/assets/lure_${lure.id}.png`}
                        alt={lure.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="text-xs font-bold">{lure.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {equipped ? (
                      <PixelIcon name="check" size={16} />
                    ) : unlocked ? (
                      <PixelIcon name="lure" size={16} />
                    ) : (
                      <span className="flex items-center gap-1 text-[#ffd166]">
                        <PixelIcon name={affordable ? 'coin' : 'lock'} size={14} />
                        {lure.price}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
