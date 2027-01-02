import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Map as MapIcon, RotateCcw, SkipForward, Star } from 'lucide-react';
import { useMapStore } from '../store/useMapStore';
import { generateWest1GeoData } from '../lib/west1Geometry';
import { buildWest1Route } from '../lib/routeOptimizer';
import { getCatalogColor, getDayLabel, parseSpaceCode } from '../lib/spaceParser';

function formatReadableSpace(raw: string): string {
  const p = parseSpaceCode(raw);
  if (!p) return raw;
  const numStr = String(p.num).padStart(2, '0');
  return `${p.hallKey} ${p.block}${numStr}${p.side}`;
}

export function DestinationOverlay() {
  const circles = useMapStore((s) => s.circles);
  const dayFilter = useMapStore((s) => s.dayFilter);
  const calibration = useMapStore((s) => s.calibration);
  const originCircleId = useMapStore((s) => s.originCircleId);
  const priorityFirstRoute = useMapStore((s) => s.priorityFirstRoute);
  const southToEastMode = useMapStore((s) => s.southToEastMode);
  const isLight = useMapStore((s) => s.theme === 'light');
  const toggleVisited = useMapStore((s) => s.toggleVisited);
  const setShowDestinationMode = useMapStore((s) => s.setShowDestinationMode);

  const [skippedIds, setSkippedIds] = useState<number[]>([]);
  const [pinnedId, setPinnedId] = useState<number | null>(null);
  const [inspectId, setInspectId] = useState<number | null>(null);

  const west1Geo = useMemo(() => generateWest1GeoData(calibration), [calibration]);

  const dayCircles = useMemo(
    () => circles.filter((c) => dayFilter === 'all' || c.day === dayFilter),
    [circles, dayFilter]
  );

  // Full route including already-visited stops so "前へ" can inspect previous stops without removing 済
  const allRouteStops = useMemo(() => {
    if (dayCircles.length === 0) return [];
    const res = buildWest1Route(dayCircles, west1Geo.spaceIndex, calibration, originCircleId, {
      includeVisited: true,
      priorityFirst: priorityFirstRoute,
      southToEastMode,
    });
    return res.stops;
  }, [
    dayCircles,
    west1Geo.spaceIndex,
    calibration,
    originCircleId,
    priorityFirstRoute,
    southToEastMode,
  ]);

  // Derive unvisited destinations directly from allRouteStops so marking a stop 済
  // NEVER reshuffles the remaining route order and stays 100% in sync with the map line.
  const orderedStops = useMemo(() => {
    const unvisitedStops = allRouteStops.filter((s) => !s.circle.visited);
    if (skippedIds.length === 0) return unvisitedStops;
    const skippedSet = new Set(skippedIds);
    const active = unvisitedStops.filter((s) => !skippedSet.has(s.circle.id));
    const deferred = unvisitedStops.filter((s) => skippedSet.has(s.circle.id));
    return [...active, ...deferred];
  }, [allRouteStops, skippedIds]);

  const displayStops = useMemo(() => {
    if (pinnedId === null) return orderedStops;
    const idx = orderedStops.findIndex((s) => s.circle.id === pinnedId);
    if (idx <= 0) return orderedStops;
    return [orderedStops[idx], ...orderedStops.slice(0, idx), ...orderedStops.slice(idx + 1)];
  }, [orderedStops, pinnedId]);

  const activeStop = displayStops[0] ?? null;
  const inspectedStop = useMemo(
    () => (inspectId === null ? null : allRouteStops.find((s) => s.circle.id === inspectId) ?? null),
    [inspectId, allRouteStops]
  );
  const currentStop = inspectedStop ?? activeStop;

  // Previous stop along the full route (allows stepping back into already-visited 済 stops)
  const prevStop = useMemo(() => {
    if (allRouteStops.length === 0) return null;
    if (!currentStop) {
      return allRouteStops[allRouteStops.length - 1] ?? null;
    }
    const idx = allRouteStops.findIndex((s) => s.circle.id === currentStop.circle.id);
    if (idx > 0) return allRouteStops[idx - 1];
    return null;
  }, [allRouteStops, currentStop]);

  // Bottom 2-row box:
  // - Top row: next unvisited priority stop (if any)
  // - Bottom row: next seat (or nearest same-hall non-priority seat if route's immediate next is priority)
  const { nextPriorityStop, nextSeatStop, priorityIsImmediateNext } = useMemo(() => {
    const rest = displayStops.slice(1);
    if (rest.length === 0) {
      return { nextPriorityStop: null, nextSeatStop: null, priorityIsImmediateNext: false };
    }
    const priStop = rest.find((s) => s.circle.priority) ?? null;

    if (!priStop) {
      return { nextPriorityStop: null, nextSeatStop: rest[0], priorityIsImmediateNext: false };
    }

    const isPriNext = rest[0].circle.id === priStop.circle.id;

    // Find a distinct seat for the bottom row
    const nonPri = rest.filter((s) => s.circle.id !== priStop.circle.id);
    if (nonPri.length === 0) {
      return { nextPriorityStop: priStop, nextSeatStop: null, priorityIsImmediateNext: isPriNext };
    }

    // If route's immediate next is NOT the priority stop, use it directly
    if (!isPriNext) {
      return { nextPriorityStop: priStop, nextSeatStop: rest[0], priorityIsImmediateNext: false };
    }

    // Otherwise (route's immediate next IS the priority stop), show nearest same-hall non-priority seat as alternative
    if (currentStop) {
      let bestNear = null as (typeof nonPri)[number] | null;
      let bestDist = Infinity;
      for (const cand of nonPri) {
        if (cand.meta.hallKey !== currentStop.meta.hallKey) continue;
        const d =
          Math.abs(cand.meta.localX - currentStop.meta.localX) +
          Math.abs(cand.meta.localY - currentStop.meta.localY);
        if (d < bestDist) {
          bestDist = d;
          bestNear = cand;
        }
      }
      if (bestNear) {
        return { nextPriorityStop: priStop, nextSeatStop: bestNear, priorityIsImmediateNext: true };
      }
    }

    return { nextPriorityStop: priStop, nextSeatStop: nonPri[0], priorityIsImmediateNext: true };
  }, [displayStops, currentStop]);

  const calcApproxDistM = (from: (typeof displayStops)[number] | null, to: (typeof displayStops)[number] | null): number | null => {
    if (!from || !to) return null;
    const raw =
      (Math.abs(to.meta.localX - from.meta.localX) +
        Math.abs(to.meta.localY - from.meta.localY)) *
      calibration.scale;
    return Math.max(1, Math.round(raw));
  };

  const nextPriorityDistM = calcApproxDistM(currentStop, nextPriorityStop);
  const nextSeatDistM = calcApproxDistM(currentStop, nextSeatStop);

  // Gently pan the background map to the current destination so map serves as location context
  useEffect(() => {
    if (!currentStop) return;
    useMapStore.setState((state) => ({
      focusRequest: {
        spaceKey: currentStop.meta.spaceKey,
        seq: (state.focusRequest?.seq ?? 0) + 1,
      },
    }));
  }, [currentStop?.meta.spaceKey]);

  const handleArrived = () => {
    if (!currentStop) return;
    const id = currentStop.circle.id;
    toggleVisited(id);
    setSkippedIds((prev) => prev.filter((x) => x !== id));
    setPinnedId(null);
    setInspectId(null);
  };

  const handlePrev = () => {
    if (!prevStop) return;
    setInspectId(prevStop.circle.id);
  };

  const handleForwardFromVisited = () => {
    if (!currentStop) {
      setInspectId(null);
      return;
    }
    const idx = allRouteStops.findIndex((s) => s.circle.id === currentStop.circle.id);
    if (idx >= 0 && idx + 1 < allRouteStops.length) {
      const nextCand = allRouteStops[idx + 1];
      if (!nextCand.circle.visited || (activeStop && nextCand.circle.id === activeStop.circle.id)) {
        setInspectId(null);
      } else {
        setInspectId(nextCand.circle.id);
      }
    } else {
      setInspectId(null);
    }
  };

  const handleUnvisitCurrent = () => {
    if (!currentStop || !currentStop.circle.visited) return;
    const id = currentStop.circle.id;
    toggleVisited(id);
    setPinnedId(id);
    setInspectId(null);
  };

  const handleSkip = () => {
    if (!currentStop || displayStops.length <= 1) return;
    const id = currentStop.circle.id;
    setSkippedIds((prev) => [...prev.filter((x) => x !== id), id]);
    setPinnedId(null);
    setInspectId(null);
  };

  const handlePickDestination = (circleId: number) => {
    setPinnedId(circleId);
    setInspectId(null);
    setSkippedIds((prev) => prev.filter((x) => x !== circleId));
  };

  const totalDayCount = dayCircles.length;
  const remainingCount = orderedStops.length;

  return (
    <>
      {/* TOP: Large primary destination banner (text is the star; map peeks behind) */}
      <div
        className="fixed inset-x-0 top-0 z-30 px-3 pointer-events-none"
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
      >
        <div
          className={`pointer-events-auto mx-auto max-w-lg rounded-xl border-2 shadow-xl overflow-hidden ${
            isLight
              ? 'bg-white/97 border-[#1b365d] text-slate-900'
              : 'bg-slate-900/96 border-sky-400 text-slate-100'
          }`}
        >
          {/* Header strip */}
          <div
            className={`px-3.5 py-2 flex items-center justify-between gap-2 border-b ${
              isLight
                ? 'bg-[#1b365d] text-white border-[#1b365d]'
                : 'bg-slate-950/90 text-slate-100 border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold tracking-wider">今向かう目的地</span>
              {totalDayCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/15">
                  残り {remainingCount} / {totalDayCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowDestinationMode(false)}
              className="shrink-0 min-h-[44px] px-3 -my-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95"
            >
              <MapIcon className="w-4 h-4" />
              <span>地図へ戻る</span>
            </button>
          </div>

          {currentStop ? (
            <div className="p-3.5 space-y-3">
              {/* Giant Space Code (readable in 1 second in a crowd) */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="inline-block w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                      style={{ backgroundColor: getCatalogColor(currentStop.circle.color) }}
                    />
                    <span
                      className={`text-4xl sm:text-5xl font-black tracking-tight leading-none ${
                        isLight ? 'text-[#1b365d]' : 'text-white'
                      }`}
                    >
                      {formatReadableSpace(currentStop.circle.space)}
                    </span>
                    {currentStop.circle.visited && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded text-xs font-black bg-blue-600 text-white">
                        <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
                        <span>訪問済み</span>
                      </span>
                    )}
                    {currentStop.circle.priority && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-black bg-[#d95f02] text-white">
                        <Star className="w-3.5 h-3.5 fill-white shrink-0" />
                        <span>{priorityFirstRoute ? '最優先のため先に移動' : '最優先'}</span>
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-1.5 text-sm font-bold truncate ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    {currentStop.circle.name}{' '}
                    <span className="text-xs font-normal opacity-70">
                      ({getDayLabel(currentStop.circle.day)})
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary action row: Left "前へ" (inspect previous even if 済) + Center primary + Right Skip/Unvisit */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!prevStop}
                  className={`shrink-0 min-w-[56px] min-h-[52px] px-2.5 rounded-lg border text-xs font-bold flex flex-col items-center justify-center gap-0.5 shadow active:scale-95 ${
                    !prevStop
                      ? isLight
                        ? 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed shadow-none'
                        : 'bg-slate-800/60 border-slate-700 text-slate-500 cursor-not-allowed shadow-none'
                      : isLight
                        ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                        : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                  }`}
                  title="訪問済み(済)を保ったまま前の席を確認する"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="text-[10px]">前へ</span>
                </button>

                {currentStop.circle.visited ? (
                  <button
                    type="button"
                    onClick={handleForwardFromVisited}
                    className={`flex-1 min-h-[52px] px-4 py-3 rounded-lg text-white text-base font-black flex items-center justify-center gap-2 shadow active:scale-[0.98] ${
                      isLight
                        ? 'bg-[#1b365d] hover:bg-[#132847]'
                        : 'bg-sky-600 hover:bg-sky-500'
                    }`}
                  >
                    <span>次へ</span>
                    <ChevronRight className="w-5 h-5 stroke-[3]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleArrived}
                    className="flex-1 min-h-[52px] px-4 py-3 rounded-lg bg-[#d95f02] hover:bg-[#b84f00] text-white text-base font-black flex items-center justify-center gap-2 shadow active:scale-[0.98]"
                  >
                    <Check className="w-5 h-5 stroke-[3]" />
                    <span>到着した・次へ</span>
                  </button>
                )}

                {currentStop.circle.visited ? (
                  <button
                    type="button"
                    onClick={handleUnvisitCurrent}
                    className={`shrink-0 min-w-[56px] min-h-[52px] px-2 rounded-lg border text-xs font-bold flex flex-col items-center justify-center gap-0.5 shadow active:scale-95 ${
                      isLight
                        ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                        : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                    }`}
                    title="この席の訪問済み(済)を解除して未訪問に戻す"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span className="text-[10px]">済を解除</span>
                  </button>
                ) : (
                  orderedStops.length > 1 && (
                    <button
                      type="button"
                      onClick={handleSkip}
                      className={`shrink-0 min-w-[56px] min-h-[52px] px-2.5 rounded-lg border text-xs font-bold flex flex-col items-center justify-center gap-0.5 shadow active:scale-95 ${
                        isLight
                          ? 'bg-[#1b365d] border-[#1b365d] text-white hover:bg-[#132847]'
                          : 'bg-sky-700 border-sky-500 text-white hover:bg-sky-600'
                      }`}
                      title="この席を後回しにする"
                    >
                      <SkipForward className="w-4 h-4" />
                      <span className="text-[10px]">後回し</span>
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 text-center space-y-2.5">
              <div className="text-base font-black">
                {totalDayCount === 0
                  ? 'まだお気に入りが登録されていません'
                  : 'この日程のお気に入りはすべて到着済みです！'}
              </div>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {totalDayCount === 0
                  ? '地図へ戻って席をタップすると、ここに大きく順番が表示されます。'
                  : 'お疲れさまでした！「前の席を確認」か「地図へ戻る」から確認できます。'}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {prevStop && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className={`min-h-[44px] px-4 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow active:scale-95 ${
                      isLight
                        ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                        : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>前の席を確認</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDestinationMode(false)}
                  className="min-h-[44px] px-4 rounded-lg bg-[#1b365d] text-white text-xs font-bold active:scale-95"
                >
                  地図へ戻る
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM: Single unified 2-row box (Top: next priority seat, Bottom: next seat), centered block with left-aligned rows & distinct seat font colors */}
      {(nextPriorityStop || nextSeatStop) && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 px-3 pointer-events-none"
          style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom))' }}
        >
          <div
            className={`pointer-events-auto w-full mx-auto max-w-lg rounded-xl border-2 px-3 py-1.5 shadow-xl ${
              isLight
                ? 'bg-white/97 border-[#1b365d]/75 text-slate-900'
                : 'bg-slate-900/96 border-slate-600 text-slate-100'
            }`}
          >
            <div className="mx-auto w-fit max-w-full flex flex-col divide-y divide-slate-200/80 dark:divide-slate-700/80">
              {nextPriorityStop && (
                <button
                  type="button"
                  onClick={() => handlePickDestination(nextPriorityStop.circle.id)}
                  className="min-h-[44px] py-1.5 px-1 flex items-center gap-2.5 text-left active:opacity-75"
                  title="タップしてこの最優先席を今の目的地にする"
                >
                  <span className="w-[78px] shrink-0 text-center text-[10px] font-black px-1.5 py-0.5 rounded bg-[#d95f02] text-white">
                    {priorityIsImmediateNext ? '★ 次(最優先)' : '★ 次の最優先'}
                  </span>
                  <span
                    className={`text-xl sm:text-2xl font-black tracking-tight leading-none shrink-0 ${
                      isLight ? 'text-[#d95f02]' : 'text-amber-300'
                    }`}
                  >
                    {formatReadableSpace(nextPriorityStop.circle.space)}
                  </span>
                  {nextPriorityDistM !== null && (
                    <span
                      className={`text-[11px] font-bold tabular-nums shrink-0 px-1.5 py-0.5 rounded ${
                        isLight
                          ? 'bg-orange-100 text-[#b84f00]'
                          : 'bg-amber-950/80 text-amber-200 border border-amber-700/60'
                      }`}
                    >
                      約{nextPriorityDistM}m
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold truncate max-w-[110px] sm:max-w-[160px] ${
                      isLight ? 'text-slate-600' : 'text-slate-300'
                    }`}
                  >
                    {nextPriorityStop.circle.name}
                  </span>
                </button>
              )}

              {nextSeatStop && (
                <button
                  type="button"
                  onClick={() => handlePickDestination(nextSeatStop.circle.id)}
                  className="min-h-[44px] py-1.5 px-1 flex items-center gap-2.5 text-left active:opacity-75"
                  title="タップしてこの席を今の目的地にする"
                >
                  <span
                    className={`w-[78px] shrink-0 text-center text-[10px] font-black px-1.5 py-0.5 rounded ${
                      isLight ? 'bg-[#1b365d] text-white' : 'bg-sky-700 text-white'
                    }`}
                  >
                    {priorityIsImmediateNext ? '近くの席' : '次の席'}
                  </span>
                  <span
                    className={`text-xl sm:text-2xl font-black tracking-tight leading-none shrink-0 ${
                      isLight ? 'text-[#1b365d]' : 'text-sky-200'
                    }`}
                  >
                    {formatReadableSpace(nextSeatStop.circle.space)}
                  </span>
                  {nextSeatDistM !== null && (
                    <span
                      className={`text-[11px] font-bold tabular-nums shrink-0 px-1.5 py-0.5 rounded ${
                        isLight
                          ? 'bg-slate-100 text-[#1b365d]'
                          : 'bg-slate-800 text-sky-200 border border-slate-600'
                      }`}
                    >
                      約{nextSeatDistM}m
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold truncate max-w-[110px] sm:max-w-[160px] ${
                      isLight ? 'text-slate-600' : 'text-slate-300'
                    }`}
                  >
                    {nextSeatStop.circle.name}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
