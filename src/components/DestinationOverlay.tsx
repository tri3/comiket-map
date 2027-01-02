import { useEffect, useMemo, useState } from 'react';
import { Check, Map as MapIcon, RotateCcw, SkipForward, Star } from 'lucide-react';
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
  const [undoStack, setUndoStack] = useState<number[]>([]);

  const west1Geo = useMemo(() => generateWest1GeoData(calibration), [calibration]);

  const dayCircles = useMemo(
    () => circles.filter((c) => dayFilter === 'all' || c.day === dayFilter),
    [circles, dayFilter]
  );

  // Ordered unvisited destinations using existing 2-stage hall/aisle optimizer
  const orderedStops = useMemo(() => {
    const unvisited = dayCircles.filter((c) => !c.visited);
    if (unvisited.length === 0) return [];
    const res = buildWest1Route(unvisited, west1Geo.spaceIndex, calibration, originCircleId, {
      includeVisited: false,
      priorityFirst: priorityFirstRoute,
      southToEastMode,
    });
    if (skippedIds.length === 0) return res.stops;
    const skippedSet = new Set(skippedIds);
    const active = res.stops.filter((s) => !skippedSet.has(s.circle.id));
    const deferred = res.stops.filter((s) => skippedSet.has(s.circle.id));
    return [...active, ...deferred];
  }, [
    dayCircles,
    west1Geo.spaceIndex,
    calibration,
    originCircleId,
    priorityFirstRoute,
    southToEastMode,
    skippedIds,
  ]);

  const currentStop = orderedStops[0] ?? null;
  const nextStop = orderedStops[1] ?? null;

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
    setUndoStack((prev) => [...prev.slice(-9), id]);
    setSkippedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleSkip = () => {
    if (!currentStop || orderedStops.length <= 1) return;
    const id = currentStop.circle.id;
    setSkippedIds((prev) => [...prev.filter((x) => x !== id), id]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const lastId = undoStack[undoStack.length - 1];
    const target = circles.find((c) => c.id === lastId);
    if (target && target.visited) {
      toggleVisited(lastId);
    }
    setUndoStack((prev) => prev.slice(0, -1));
  };

  const handleFocusNext = () => {
    if (!nextStop) return;
    useMapStore.setState((state) => ({
      focusRequest: {
        spaceKey: nextStop.meta.spaceKey,
        seq: (state.focusRequest?.seq ?? 0) + 1,
      },
    }));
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

              {/* Primary action row: huge >=52px Arrived button + safe Undo & Skip (>=44px) */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleArrived}
                  className="flex-1 min-h-[52px] px-4 py-3 rounded-lg bg-[#d95f02] hover:bg-[#b84f00] text-white text-base font-black flex items-center justify-center gap-2 shadow active:scale-[0.98]"
                >
                  <Check className="w-5 h-5 stroke-[3]" />
                  <span>到着した・次へ</span>
                </button>

                {orderedStops.length > 1 && (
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
                )}

                {undoStack.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className={`shrink-0 min-w-[56px] min-h-[52px] px-2.5 rounded-lg border text-xs font-bold flex flex-col items-center justify-center gap-0.5 shadow active:scale-95 ${
                      isLight
                        ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                        : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                    }`}
                    title="1つ前の到着を取り消す"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span className="text-[10px]">戻す</span>
                  </button>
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
                  : 'お疲れさまでした！「戻す」か「地図へ戻る」から確認できます。'}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {undoStack.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className={`min-h-[44px] px-4 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow active:scale-95 ${
                      isLight
                        ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                        : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>1つ前に戻す</span>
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

      {/* BOTTOM: Next destination preview (slightly smaller, tap to peek on map) */}
      {nextStop && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 px-3 pointer-events-none"
          style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={handleFocusNext}
            className={`pointer-events-auto w-full mx-auto max-w-lg min-h-[56px] rounded-xl border-2 px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 text-left active:scale-[0.99] ${
              nextStop.circle.priority && priorityFirstRoute
                ? isLight
                  ? 'bg-white/97 border-[#d95f02] text-slate-900'
                  : 'bg-slate-900/96 border-amber-400 text-slate-100'
                : isLight
                  ? 'bg-white/96 border-slate-300 text-slate-900'
                  : 'bg-slate-900/95 border-slate-600 text-slate-100'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  次の席
                </span>
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getCatalogColor(nextStop.circle.color) }}
                />
                <span
                  className={`text-2xl font-black tracking-tight leading-none ${
                    isLight ? 'text-[#1b365d]' : 'text-sky-200'
                  }`}
                >
                  {formatReadableSpace(nextStop.circle.space)}
                </span>
                {nextStop.circle.priority && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-black bg-[#d95f02] text-white shrink-0">
                    <Star className="w-3 h-3 fill-white shrink-0" />
                    <span>{priorityFirstRoute ? '最優先へ先に移動' : '最優先'}</span>
                  </span>
                )}
              </div>
              <div
                className={`mt-1 text-xs font-semibold truncate ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {nextStop.circle.name}
              </div>
            </div>
            <span
              className={`shrink-0 text-[11px] font-bold ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              位置を見る
            </span>
          </button>
        </div>
      )}
    </>
  );
}
