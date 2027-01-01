import { AlertTriangle, Camera, CheckCircle2, Clock, HelpCircle, MapPin, Shirt, X } from 'lucide-react';
import { C109_COSPLAY_DATASET } from '../data/cosplay/c109';
import { useMapStore } from '../store/useMapStore';

export function CosplayBottomSheet() {
  const selectedCosplayId = useMapStore((s) => s.selectedCosplayId);
  const setSelectedCosplayId = useMapStore((s) => s.setSelectedCosplayId);
  const theme = useMapStore((s) => s.theme);
  const isLight = theme === 'light';

  if (!selectedCosplayId) return null;

  const item = C109_COSPLAY_DATASET.items.find((x) => x.id === selectedCosplayId);
  if (!item) return null;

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
        {C109_COSPLAY_DATASET.items.map((it) => {
          const active = it.id === item.id;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => setSelectedCosplayId(it.id)}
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
                style={{ backgroundColor: it.color }}
              />
              <span>{it.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSelectedCosplayId(null)}
          className={`ml-auto min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 active:scale-95 ${
            isLight
              ? 'bg-slate-100 border-slate-300 text-slate-700'
              : 'bg-slate-800 border-slate-700 text-slate-200'
          }`}
          aria-label="コスプレエリア詳細を閉じる"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {item.kind === 'changing' ? (
            <Shirt className="w-4 h-4 shrink-0" style={{ color: item.color }} />
          ) : (
            <Camera className="w-4 h-4 shrink-0" style={{ color: item.color }} />
          )}
          <h3 className="text-base font-bold">{item.name}</h3>
          <span
            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
              item.kind === 'changing'
                ? isLight
                  ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                  : 'bg-indigo-950/80 text-indigo-300 border-indigo-700'
                : isLight
                  ? 'bg-pink-100 text-pink-800 border-pink-300'
                  : 'bg-pink-950/80 text-pink-300 border-pink-700'
            }`}
          >
            {item.kind === 'changing' ? '更衣室' : 'コスプレエリア'}
          </span>
        </div>

        {/* Notice */}
        <div
          className={`p-2.5 rounded-xl border flex items-start gap-2 ${
            isLight
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-amber-950/50 border-amber-700/70 text-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="leading-relaxed font-semibold">{C109_COSPLAY_DATASET.globalNotice}</div>
        </div>

        {/* Hours & Location */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/70 border-slate-700/70'
          }`}
        >
          <div className="flex items-start gap-1.5">
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-pink-500" />
            <div>
              <div className={`text-[10px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                利用時間（{C109_COSPLAY_DATASET.eventId}例）
              </div>
              <div className="font-semibold">1・2日目: {item.hoursDay12}</div>
              <div className="font-semibold">3日目(最終日): {item.hoursDay3}</div>
            </div>
          </div>
          <div className="flex items-start gap-1.5">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500" />
            <div>
              <div className={`text-[10px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                場所・区分
              </div>
              <div className="font-semibold">{item.floorOrLocation}</div>
              <div className={isLight ? 'text-slate-700' : 'text-slate-300'}>{item.genderInfo}</div>
            </div>
          </div>
        </div>

        {/* Notes */}
        <ul className="list-disc pl-4 space-y-1 leading-relaxed">
          {item.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>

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
              {item.confirmedItems.map((it, idx) => (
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
              {item.unconfirmedItems.map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Metadata */}
        <div
          className={`pt-2 border-t text-[11px] space-y-0.5 ${
            isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-400'
          }`}
        >
          <div>
            対象開催回: <span className="font-semibold">{C109_COSPLAY_DATASET.eventId}</span> ｜ 確認日:{' '}
            <span className="font-semibold">{item.sourceDate}</span>
          </div>
          <div>情報源: {item.sourceLabel}</div>
        </div>
      </div>
    </div>
  );
}
