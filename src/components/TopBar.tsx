import { useMemo, useState } from 'react';
import { List, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { useMapStore, type DayFilter } from '../store/useMapStore';
import { getDayLabel, parseSpaceCode } from '../lib/spaceParser';
import { SUPPORTED_HALLS } from '../lib/routeOptimizer';

export function TopBar() {
  const circles = useMapStore((s) => s.circles);
  const dayFilter = useMapStore((s) => s.dayFilter);
  const setDayFilter = useMapStore((s) => s.setDayFilter);
  const searchQuery = useMapStore((s) => s.searchQuery);
  const setSearchQuery = useMapStore((s) => s.setSearchQuery);
  const selectCircleAndFocus = useMapStore((s) => s.selectCircleAndFocus);
  const showCalibration = useMapStore((s) => s.showCalibration);
  const setShowCalibration = useMapStore((s) => s.setShowCalibration);
  const setShowListDrawer = useMapStore((s) => s.setShowListDrawer);
  const isLight = useMapStore((s) => s.theme === 'light');

  const [searchFocused, setSearchFocused] = useState(false);

  const counts = useMemo(() => {
    let day2 = 0;
    let day3 = 0;
    for (const c of circles) {
      const p = parseSpaceCode(c.space);
      if (!p || !SUPPORTED_HALLS.has(p.hallKey)) continue;
      if (c.day === 2) day2++;
      if (c.day === 3) day3++;
    }
    return { wDay2: day2, wDay3: day3, wAll: day2 + day3 };
  }, [circles]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return circles
      .filter((c) => {
        return (
          c.name.toLowerCase().includes(q) ||
          c.space.toLowerCase().includes(q) ||
          (c.xHandle?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 12);
  }, [circles, searchQuery]);

  const dayTabs: { value: DayFilter; label: string; count: number }[] = [
    { value: 2, label: '12/30', count: counts.wDay2 },
    { value: 3, label: '12/31', count: counts.wDay3 },
    { value: 'all', label: '全日程', count: counts.wAll },
  ];

  return (
    <div className="fixed inset-x-0 top-0 z-30 pt-[max(10px,env(safe-area-inset-top))] px-2.5 pointer-events-none">
      <div className="mx-auto max-w-lg space-y-2 pointer-events-auto">
        {/* Search + Drawer + Calibration row */}
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="サークル名・スペース（例: ま41, め71）"
              className={`w-full pl-9 pr-8 py-2.5 rounded-xl border text-sm shadow-lg backdrop-blur focus:outline-none focus:border-sky-500 ${
                isLight
                  ? 'bg-white/94 border-slate-300 text-slate-900 placeholder-slate-400'
                  : 'bg-slate-900/92 border-slate-700/80 text-slate-100 placeholder-slate-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowListDrawer(true)}
            className={`p-2.5 rounded-xl border shadow-lg backdrop-blur active:scale-95 ${
              isLight
                ? 'bg-white/94 border-slate-300 text-slate-800'
                : 'bg-slate-900/92 border-slate-700/80 text-slate-100'
            }`}
            title="お気に入り一覧・JSON入出力"
          >
            <List className="w-5 h-5 text-sky-500" />
          </button>

          <button
            type="button"
            onClick={() => setShowCalibration(!showCalibration)}
            className={`p-2.5 rounded-xl border shadow-lg backdrop-blur active:scale-95 ${
              showCalibration
                ? 'bg-sky-600/90 border-sky-400 text-white'
                : isLight
                  ? 'bg-white/94 border-slate-300 text-slate-700'
                  : 'bg-slate-900/92 border-slate-700/80 text-slate-300'
            }`}
            title="位置キャリブレーション"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* Search results dropdown */}
        {searchFocused && searchResults.length > 0 && (
          <div className="rounded-xl bg-slate-900/98 border border-slate-700 shadow-2xl overflow-hidden max-h-64 overflow-y-auto">
            {searchResults.map((c) => {
              const parsed = parseSpaceCode(c.space);
              const isMapped = parsed ? SUPPORTED_HALLS.has(parsed.hallKey) : false;
              return (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectCircleAndFocus(c, isMapped && parsed ? parsed.spaceKey : null);
                    setSearchQuery('');
                    setSearchFocused(false);
                  }}
                  className="w-full px-3 py-2.5 text-left border-b border-slate-800 last:border-none hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-sky-300">{c.space}</span>
                      <span className="text-slate-400">{getDayLabel(c.day)}</span>
                      {c.priority && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                    </div>
                    <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                  </div>
                  {!isMapped && (
                    <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                      未対応ホール
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Day filter pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {dayTabs.map((t) => {
            const active = dayFilter === t.value;
            return (
              <button
                key={String(t.value)}
                type="button"
                onClick={() => setDayFilter(t.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold shadow backdrop-blur transition active:scale-95 ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900/88 border border-slate-700/80 text-slate-300'
                }`}
              >
                {t.label}{' '}
                <span className={active ? 'text-slate-900/80' : 'text-slate-400'}>
                  ({t.count})
                </span>
              </button>
            );
          })}
          {circles.length === 0 && (
            <button
              type="button"
              onClick={() => setShowListDrawer(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/90 text-slate-950 shadow active:scale-95"
            >
              JSON読込
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
