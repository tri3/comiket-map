import { AlertTriangle, CheckCircle2, Compass, HelpCircle, MapPin, Navigation, X } from 'lucide-react';
import {
  C109_QUEUE_DATASET,
  getConfidenceBadge,
  type QueueCategoryId,
} from '../data/queues/c109';
import { useMapStore } from '../store/useMapStore';

export function QueueBottomSheet() {
  const selectedQueueCategory = useMapStore((s) => s.selectedQueueCategory);
  const setSelectedQueueCategory = useMapStore((s) => s.setSelectedQueueCategory);
  const setActiveQueueMode = useMapStore((s) => s.setActiveQueueMode);
  const theme = useMapStore((s) => s.theme);
  const isLight = theme === 'light';

  if (!selectedQueueCategory) return null;

  const cat = C109_QUEUE_DATASET.categories.find((c) => c.category === selectedQueueCategory);
  if (!cat) return null;

  const badge = getConfidenceBadge(cat.confidence);
  const badgeClass =
    badge.tone === 'emerald'
      ? isLight
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
        : 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
      : badge.tone === 'sky'
        ? isLight
          ? 'bg-sky-100 text-sky-800 border-sky-300'
          : 'bg-sky-950/80 text-sky-300 border-sky-700'
        : badge.tone === 'amber'
          ? isLight
            ? 'bg-amber-100 text-amber-900 border-amber-300'
            : 'bg-amber-950/80 text-amber-300 border-amber-700'
          : isLight
            ? 'bg-orange-100 text-orange-900 border-orange-300'
            : 'bg-orange-950/80 text-orange-300 border-orange-700';

  const switchCategory = (id: QueueCategoryId) => {
    setActiveQueueMode(id);
    setSelectedQueueCategory(id);
  };

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 rounded-t-2xl border-t shadow-2xl max-h-[72vh] flex flex-col ${
        isLight
          ? 'bg-white/98 border-slate-300 text-slate-900'
          : 'bg-slate-900/98 border-slate-700 text-slate-100'
      }`}
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
    >
      {/* Top quick-switch chips (>= 44px touch target) */}
      <div
        className={`px-3 pt-2.5 pb-2 border-b flex items-center gap-1.5 overflow-x-auto ${
          isLight ? 'border-slate-200' : 'border-slate-800'
        }`}
      >
        {C109_QUEUE_DATASET.categories.map((item) => {
          const active = item.category === cat.category;
          return (
            <button
              key={item.category}
              type="button"
              onClick={() => switchCategory(item.category)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 active:scale-95 ${
                active
                  ? isLight
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-100 border-white text-slate-900'
                  : isLight
                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSelectedQueueCategory(null)}
          className={`ml-auto min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 active:scale-95 ${
            isLight
              ? 'bg-slate-100 border-slate-300 text-slate-700'
              : 'bg-slate-800 border-slate-700 text-slate-200'
          }`}
          aria-label="待機列詳細を閉じる"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
        {/* Title & confidence */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: cat.color }}
              />
              <h3 className="text-base font-bold">{cat.label}</h3>
              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badgeClass}`}>
                {badge.label}
              </span>
            </div>
            <p className={`mt-0.5 text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {cat.validTimeLabel}
            </p>
          </div>
        </div>

        {/* Mandatory priority notice */}
        <div
          className={`p-2.5 rounded-xl border flex items-start gap-2 ${
            isLight
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-amber-950/50 border-amber-700/70 text-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="leading-relaxed font-semibold">
            当日のスタッフ・警備員の誘導を優先してください。
            {cat.category === 'afternoon' && (
              <div className="mt-0.5 font-normal">
                ※ 12時以降は、東地区の入場券でも西南地区（西側入口）からの入場となります。
              </div>
            )}
          </div>
        </div>

        {/* Wait area & Entry */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/70 border-slate-700/70'
          }`}
        >
          <div className="flex items-start gap-1.5">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-sky-500" />
            <div>
              <div className={`text-[10px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                待機場所
              </div>
              <div className="font-semibold leading-snug">{cat.waitAreaLabel}</div>
            </div>
          </div>
          <div className="flex items-start gap-1.5">
            <Compass className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
            <div>
              <div className={`text-[10px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                入口
              </div>
              <div className="font-semibold leading-snug">{cat.entryLabel}</div>
            </div>
          </div>
        </div>

        {/* Step-by-step directions */}
        <div>
          <div className="font-bold mb-1.5 flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-sky-500" />
            <span>道順ステップ</span>
          </div>
          <ol className="space-y-1.5">
            {cat.steps.map((step, i) => (
              <li
                key={i}
                className={`flex items-start gap-2 p-2 rounded-lg border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/50 border-slate-800'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Confirmed vs Unconfirmed */}
        <div className="grid grid-cols-1 gap-2">
          <div
            className={`p-2.5 rounded-xl border ${
              isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-950/30 border-emerald-800/60'
            }`}
          >
            <div
              className={`font-bold mb-1 flex items-center gap-1 ${
                isLight ? 'text-emerald-800' : 'text-emerald-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>確認済み事項</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 leading-relaxed">
              {cat.confirmedItems.map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ul>
          </div>

          <div
            className={`p-2.5 rounded-xl border ${
              isLight ? 'bg-amber-50/70 border-amber-200' : 'bg-amber-950/30 border-amber-800/60'
            }`}
          >
            <div
              className={`font-bold mb-1 flex items-center gap-1 ${
                isLight ? 'text-amber-900' : 'text-amber-300'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>未確認・要照合事項</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 leading-relaxed">
              {cat.unconfirmedItems.map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Metadata / Source / Date */}
        <div
          className={`pt-2 border-t text-[11px] space-y-0.5 ${
            isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-400'
          }`}
        >
          <div>
            対象開催回: <span className="font-semibold">{C109_QUEUE_DATASET.eventId}</span> ｜ 確認日:{' '}
            <span className="font-semibold">{cat.sourceDate}</span>
          </div>
          <div>情報源: {cat.sourceLabel}</div>
        </div>
      </div>
    </div>
  );
}
