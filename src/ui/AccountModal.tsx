import { useState } from 'react';
import { isSupabaseConfigured, linkGoogleAccount } from '@/services/supabase';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function AccountModal() {
  const isAnonymous = useGameStore((s) => s.isAnonymous);
  const userId = useGameStore((s) => s.userId);
  const setCampModal = useGameStore((s) => s.setCampModal);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  return (
    <div
      data-testid="account-modal"
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      onClick={() => setCampModal(null)}
    >
      <div
        className="w-full max-w-[320px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-3 text-[#f8efd4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PixelIcon name="user" size={20} />
            <span className="text-xs font-bold">
              {isAnonymous ? 'Guest' : 'Linked'}
            </span>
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

        <div className="space-y-2 text-xs">
          <div className="rounded border border-[#4a311d] bg-[#1f150f] p-2 font-mono text-[11px] text-[#cbd5e1]">
            {isSupabaseConfigured
              ? `Cloud: ${userId ? `${userId.slice(0, 8)}...` : 'Connecting...'}`
              : 'Local Save'}
          </div>

          {isSupabaseConfigured && isAnonymous && (
            <button
              type="button"
              onClick={async () => {
                const res = await linkGoogleAccount();
                if (!res.ok) {
                  setStatusMsg(res.message ?? 'Error');
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded border-2 border-[#60a5fa] bg-[#1e3a5f] py-2 font-bold text-[#e0f2fe]"
            >
              <span>Link Google</span>
            </button>
          )}

          {statusMsg && <div className="text-[11px] text-[#fca5a5]">{statusMsg}</div>}
        </div>
      </div>
    </div>
  );
}
