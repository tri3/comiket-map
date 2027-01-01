import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { useMapStore } from '../store/useMapStore';

const STORAGE_KEY_DISMISS_GUIDE = 'comiket-map:dismiss-first-guide:v1';

function loadDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_DISMISS_GUIDE) === '1';
  } catch {
    return false;
  }
}

export function FirstVisitGuide() {
  const circlesCount = useMapStore((s) => s.circles.length);
  const selectedSpaceKey = useMapStore((s) => s.selectedSpaceKey);
  const selectedQueueCategory = useMapStore((s) => s.selectedQueueCategory);
  const selectedCosplayId = useMapStore((s) => s.selectedCosplayId);
  const showListDrawer = useMapStore((s) => s.showListDrawer);
  const showCalibration = useMapStore((s) => s.showCalibration);
  const isLight = useMapStore((s) => s.theme === 'light');

  const [dismissed, setDismissed] = useState<boolean>(loadDismissed);

  if (
    dismissed ||
    circlesCount > 0 ||
    selectedSpaceKey ||
    selectedQueueCategory ||
    selectedCosplayId ||
    showListDrawer ||
    showCalibration
  ) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY_DISMISS_GUIDE, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 px-3 pointer-events-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 38px)' }}
    >
      <div
        className={`pointer-events-auto mx-auto max-w-sm rounded-2xl border px-3.5 py-3 shadow-2xl backdrop-blur-md flex items-start gap-2.5 ${
          isLight
            ? 'bg-white/95 border-sky-400/90 text-slate-900'
            : 'bg-slate-900/94 border-sky-500/70 text-slate-100'
        }`}
      >
        <div
          className={`mt-0.5 w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${
            isLight ? 'bg-sky-100 text-sky-700' : 'bg-sky-500/20 text-sky-300'
          }`}
        >
          <MapPin className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className={`text-sm font-bold leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}>
            席をタップしてお気に入り登録しよう
          </div>
          <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
            何個かお気に入りした席をつなげて、歩きやすいルートを作ります。
          </p>
          <p className={`text-[11px] ${isLight ? 'text-slate-400' : 'text-slate-400'}`}>
            ※登録データはこの端末にだけ保存されます
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className={`shrink-0 min-w-[44px] min-h-[44px] -mr-1.5 -mt-1.5 rounded-xl flex items-center justify-center active:scale-95 ${
            isLight
              ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          aria-label="案内を閉じる"
          title="閉じる"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
