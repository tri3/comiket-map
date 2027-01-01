import { CheckCircle2, Circle, ExternalLink, Flag, Star, X } from 'lucide-react';
import { useMapStore } from '../store/useMapStore';
import { getCatalogColor, getDayLabel, parseSpaceCode } from '../lib/spaceParser';
import type { FavoriteCircle } from '../types';

export function BottomSheet() {
  const circles = useMapStore((s) => s.circles);
  const dayFilter = useMapStore((s) => s.dayFilter);
  const selectedSpaceKey = useMapStore((s) => s.selectedSpaceKey);
  const nearbySpaceKeys = useMapStore((s) => s.nearbySpaceKeys);
  const originCircleId = useMapStore((s) => s.originCircleId);
  const selectSpace = useMapStore((s) => s.selectSpace);
  const toggleVisited = useMapStore((s) => s.toggleVisited);
  const togglePriority = useMapStore((s) => s.togglePriority);
  const setOriginCircleId = useMapStore((s) => s.setOriginCircleId);
  const isLight = useMapStore((s) => s.theme === 'light');

  if (!selectedSpaceKey) return null;

  const getFavsForKey = (key: string): FavoriteCircle[] =>
    circles.filter((c) => {
      if (dayFilter !== 'all' && c.day !== dayFilter) return false;
      const p = parseSpaceCode(c.space);
      return p?.spaceKey === key;
    });

  const selectedFavs = getFavsForKey(selectedSpaceKey);
  const chipKeys =
    nearbySpaceKeys.length > 0
      ? nearbySpaceKeys
      : [selectedSpaceKey];

  const formatShortLabel = (spaceKey: string) =>
    spaceKey
      .replace(/^西([12])/, 'W$1 ')
      .replace(/^南([12])/, 'S$1 ')
      .replace(/^東([1-8])/, 'E$1 ');

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pb-[max(12px,env(safe-area-inset-bottom))] px-2.5 pointer-events-none">
      <div
        className={`pointer-events-auto mx-auto max-w-lg rounded-2xl border shadow-2xl backdrop-blur-md overflow-hidden ${
          isLight
            ? 'bg-white/95 border-slate-300 text-slate-900'
            : 'bg-slate-900/95 border-slate-700/90 text-slate-100'
        }`}
      >
        {/* Top bar: Nearby / Adjacent quick-switch chips */}
        <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-slate-800">
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {chipKeys.map((key) => {
              const favs = getFavsForKey(key);
              const isSelected = key === selectedSpaceKey;
              const isPriority = favs.some((c) => c.priority);
              const hasFav = favs.length > 0;
              const allVisited = hasFav && favs.every((c) => c.visited);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectSpace(key, chipKeys, favs[0]?.id ?? null)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 flex items-center gap-1 ${
                    isSelected
                      ? isLight
                        ? 'bg-sky-600 text-white shadow'
                        : 'bg-sky-500 text-slate-950 shadow'
                      : hasFav
                        ? isLight
                          ? 'bg-slate-200 text-slate-900 border border-slate-300'
                          : 'bg-slate-800 text-slate-100 border border-slate-600'
                        : isLight
                          ? 'bg-slate-100 text-slate-500 border border-slate-200'
                          : 'bg-slate-800/60 text-slate-400 border border-slate-800'
                  }`}
                >
                  {isPriority && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                  <span>{formatShortLabel(key)}</span>
                  {allVisited && <span className="text-[10px] opacity-80">✓</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => selectSpace(null, [])}
            className="p-2 rounded-lg text-slate-400 hover:text-white active:bg-slate-800"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 space-y-2.5 max-h-[42dvh] overflow-y-auto">
          {selectedFavs.length === 0 ? (
            <div className="py-2 text-center">
              <div className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                {selectedSpaceKey}
              </div>
              <div className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                このスペースにはお気に入り未登録です。上のチップから近隣お気に入りへ切替できます。
              </div>
            </div>
          ) : (
            selectedFavs.map((circle) => {
              const isOrigin = originCircleId === circle.id;
              const dotColor = getCatalogColor(circle.color);

              return (
                <div
                  key={circle.id}
                  className={`rounded-xl border p-2.5 transition ${
                    isLight
                      ? circle.visited
                        ? 'bg-slate-100 border-slate-200'
                        : 'bg-slate-50 border-slate-300'
                      : circle.visited
                        ? 'bg-slate-800/50 border-slate-700/70'
                        : 'bg-slate-800/90 border-slate-600/80'
                  }`}
                >
                  <div className="flex items-stretch gap-2">
                    {/* Main tap area: ONLY toggles visited (anti-misclick rule!) */}
                    <button
                      type="button"
                      onClick={() => toggleVisited(circle.id)}
                      className="flex-1 text-left flex items-start gap-2.5 py-0.5 active:opacity-80"
                    >
                      <div className="mt-0.5 shrink-0">
                        {circle.visited ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className={`text-xs font-bold ${isLight ? 'text-sky-700' : 'text-sky-300'}`}>
                            {circle.space}
                          </span>
                          <span
                            className={`text-[11px] px-1.5 py-0.5 rounded font-semibold ${
                              isLight ? 'bg-slate-200 text-slate-800' : 'bg-slate-700 text-slate-200'
                            }`}
                          >
                            {getDayLabel(circle.day)}
                          </span>
                          {circle.priority && (
                            <span
                              className={`text-[11px] px-1.5 py-0.5 rounded font-bold ${
                                isLight
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              ★ 最優先
                            </span>
                          )}
                          {isOrigin && (
                            <span
                              className={`text-[11px] px-1.5 py-0.5 rounded font-bold ${
                                isLight
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              ルート起点
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-base font-bold mt-0.5 break-words ${
                            circle.visited
                              ? 'line-through text-slate-400'
                              : isLight
                                ? 'text-slate-900'
                                : 'text-white'
                          }`}
                        >
                          {circle.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          サークル名タップで訪問済み切替（Xは右ボタンのみ）
                        </div>
                      </div>
                    </button>

                    {/* Dedicated isolated X button on the far right */}
                    {circle.xHandle && (
                      <a
                        href={`https://x.com/${circle.xHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="shrink-0 w-12 flex flex-col items-center justify-center rounded-xl bg-slate-950/90 border border-slate-700 text-slate-200 hover:border-sky-400 active:scale-95"
                        title={`@${circle.xHandle} を X で開く`}
                      >
                        <span className="text-sm font-black leading-none">𝕏</span>
                        <ExternalLink className="w-3 h-3 mt-1 text-slate-400" />
                      </a>
                    )}
                  </div>

                  {/* Action row: Toggle Priority ★ & Set as Route Origin */}
                  <div
                    className={`mt-2 pt-2 border-t flex items-center justify-between gap-2 ${
                      isLight ? 'border-slate-200' : 'border-slate-700/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePriority(circle.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
                        circle.priority
                          ? isLight
                            ? 'bg-amber-100 border border-amber-400 text-amber-900'
                            : 'bg-amber-500/25 border border-amber-400/80 text-amber-200'
                          : isLight
                            ? 'bg-slate-200 border border-slate-300 text-slate-800 hover:bg-slate-300'
                            : 'bg-slate-700/80 border border-slate-600 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          circle.priority
                            ? 'fill-amber-500 text-amber-500'
                            : isLight
                              ? 'text-slate-500'
                              : 'text-slate-400'
                        }`}
                      />
                      <span>{circle.priority ? '最優先 ON' : '最優先'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOriginCircleId(isOrigin ? null : circle.id)}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
                        isOrigin
                          ? isLight
                            ? 'bg-emerald-100 border border-emerald-500 text-emerald-900'
                            : 'bg-emerald-600/25 border border-emerald-400/70 text-emerald-200'
                          : isLight
                            ? 'bg-slate-200 border border-slate-300 text-slate-900 hover:bg-slate-300'
                            : 'bg-slate-700/80 border border-slate-600 text-slate-100 hover:bg-slate-700'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{isOrigin ? '起点設定中（解除）' : 'ここを起点にルート'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
