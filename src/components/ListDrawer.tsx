import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMapStore } from '../store/useMapStore';
import { getCatalogColor, getDayLabel, parseSpaceCode } from '../lib/spaceParser';
import { SUPPORTED_HALLS } from '../lib/routeOptimizer';
import type { FavoritesPayload } from '../types';

const HALL_DISPLAY_ORDER = [
  '西1',
  '西2',
  '南1',
  '南2',
  '東1',
  '東2',
  '東3',
  '東4',
  '東5',
  '東6',
  '東7',
  '東8',
];

export function ListDrawer() {
  const showListDrawer = useMapStore((s) => s.showListDrawer);
  const setShowListDrawer = useMapStore((s) => s.setShowListDrawer);
  const circles = useMapStore((s) => s.circles);
  const loadedSource = useMapStore((s) => s.loadedSource);
  const dayFilter = useMapStore((s) => s.dayFilter);
  const toggleVisited = useMapStore((s) => s.toggleVisited);
  const clearAllVisited = useMapStore((s) => s.clearAllVisited);
  const togglePriority = useMapStore((s) => s.togglePriority);
  const selectCircleAndFocus = useMapStore((s) => s.selectCircleAndFocus);
  const importPayload = useMapStore((s) => s.importPayload);
  const clearCircles = useMapStore((s) => s.clearCircles);
  const isLight = useMapStore((s) => s.theme === 'light');

  const [onlyMapped, setOnlyMapped] = useState(true);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [confirmClearVisited, setConfirmClearVisited] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!showListDrawer) return null;

  const visitedInScopeCount = circles.filter(
    (c) => c.visited && (dayFilter === 'all' || c.day === dayFilter)
  ).length;

  const visibleCircles = circles.filter((c) => {
    if (dayFilter !== 'all' && c.day !== dayFilter) return false;
    if (onlyMapped) {
      const p = parseSpaceCode(c.space);
      return p ? SUPPORTED_HALLS.has(p.hallKey) : false;
    }
    return true;
  });

  // Group visible circles by hall in logical venue order
  const groupedByHall = (() => {
    const map = new Map<string, typeof visibleCircles>();
    for (const c of visibleCircles) {
      const parsed = parseSpaceCode(c.space);
      const key = parsed?.hallKey ?? 'その他';
      const arr = map.get(key) ?? [];
      arr.push(c);
      map.set(key, arr);
    }

    const keys = Array.from(map.keys()).sort((a, b) => {
      const ia = HALL_DISPLAY_ORDER.indexOf(a);
      const ib = HALL_DISPLAY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'ja');
    });

    return keys.map((hallKey) => {
      const items = [...(map.get(hallKey) ?? [])].sort((a, b) => {
        const pa = parseSpaceCode(a.space);
        const pb = parseSpaceCode(b.space);
        if (pa && pb) {
          const blk = pa.block.localeCompare(pb.block, 'ja');
          if (blk !== 0) return blk;
          if (pa.num !== pb.num) return pa.num - pb.num;
          return pa.side.localeCompare(pb.side);
        }
        return a.space.localeCompare(b.space, 'ja');
      });
      const visitedCount = items.filter((i) => i.visited).length;
      return { hallKey, items, visitedCount };
    });
  })();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FavoritesPayload;
      if (!Array.isArray(parsed.circles)) {
        setImportMessage('JSON形式エラー: circles 配列が見つかりません');
        return;
      }
      importPayload(parsed, file.name);
      setImportMessage(`${parsed.circles.length}件を読み込みました（端末保存済み）`);
    } catch {
      setImportMessage('JSONの読み込みに失敗しました');
    } finally {
      e.target.value = '';
    }
  };

  const handleExport = () => {
    const payload: FavoritesPayload = {
      circles,
      count: circles.length,
      exportedAt: new Date().toISOString(),
      source: loadedSource || 'comiket-map',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'favorites-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex justify-end"
      onClick={() => setShowListDrawer(false)}
    >
      <div
        className={`w-full max-w-md h-full border-l flex flex-col ${
          isLight
            ? 'bg-white border-slate-300 text-slate-900'
            : 'bg-slate-900 border-slate-700 text-slate-100'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (safe-area aware for iPhone Dynamic Island / PWA status bar) */}
        <div
          className={`px-4 pb-3 border-b flex items-center justify-between gap-2 ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
        >
          <div className="min-w-0 flex-1">
            <h2 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              お気に入りリスト ({visibleCircles.length}件){' '}
              <span className="text-[10px] font-normal text-slate-500">v1.15.11 (待機列/コスプレ: C109 2027-01-01)</span>
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              {loadedSource ? `端末保存: ${loadedSource}` : '未読込（JSONを端末に取り込んで使用）'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowListDrawer(false)}
            className="shrink-0 px-3 py-2 rounded-xl bg-slate-800 border border-slate-500 text-white text-xs font-bold flex items-center gap-1 shadow active:scale-95"
            aria-label="お気に入りリストを閉じる"
          >
            <X className="w-4 h-4" />
            <span>閉じる</span>
          </button>
        </div>

        {/* Filter & JSON Import/Export */}
        <div className="px-4 py-2.5 border-b border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyMapped(true)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                onlyMapped ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              対応ホールのみ
            </button>
            <button
              type="button"
              onClick={() => setOnlyMapped(false)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                !onlyMapped ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              全ホール ({circles.length})
            </button>

            {visitedInScopeCount > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearVisited(true)}
                className={`ml-auto px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 active:scale-95 ${
                  isLight
                    ? 'bg-slate-600 border-slate-700 text-white hover:bg-slate-700'
                    : 'bg-slate-700 border-slate-500 text-white hover:bg-slate-600'
                }`}
                title="表示中日程の訪問済みチェックをすべて解除"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>訪問済みをすべて解除 ({visitedInScopeCount})</span>
              </button>
            )}
          </div>

          {confirmClearVisited && visitedInScopeCount > 0 && (
            <div
              className={`rounded-lg border p-2.5 text-xs flex items-center justify-between gap-2 ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-slate-800'
                  : 'bg-slate-800/90 border-amber-500/50 text-slate-100'
              }`}
            >
              <span className="font-semibold">
                訪問済み {visitedInScopeCount}件 をすべて未訪問に戻しますか？
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClearVisited(false)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold active:scale-95 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-700'
                      : 'bg-slate-900 border-slate-600 text-slate-300'
                  }`}
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const count = visitedInScopeCount;
                    clearAllVisited(dayFilter);
                    setConfirmClearVisited(false);
                    setImportMessage(`訪問済み（${count}件）をすべて解除しました`);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#d95f02] hover:bg-[#b84f00] text-white text-[11px] font-bold active:scale-95"
                >
                  すべて解除
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>JSON読込</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>JSON書出</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearCircles();
                setImportMessage('端末内のお気に入りデータをクリアしました');
              }}
              className="py-1.5 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-rose-300 active:scale-95"
              title="端末内データをクリア"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {importMessage && (
            <div className="text-[11px] text-sky-300 bg-sky-950/60 border border-sky-800/60 rounded-lg px-2.5 py-1.5">
              {importMessage}
            </div>
          )}
        </div>

        {/* Circle list grouped by hall */}
        <div className="flex-1 overflow-y-auto">
          {groupedByHall.map(({ hallKey, items, visitedCount }) => (
            <div key={hallKey}>
              <div
                className={`sticky top-0 z-10 px-3.5 py-1.5 border-y text-xs font-black flex items-center justify-between ${
                  isLight
                    ? 'bg-slate-100/95 border-slate-300 text-[#1b365d]'
                    : 'bg-slate-950/95 border-slate-700 text-sky-300'
                }`}
              >
                <span>{hallKey}ホール</span>
                <span className={`text-[11px] font-bold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {items.length}件{visitedCount > 0 ? `（済 ${visitedCount}）` : ''}
                </span>
              </div>

              <div className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800/80'}`}>
                {items.map((c) => {
                  const parsed = parseSpaceCode(c.space);
                  const isMapped = parsed ? SUPPORTED_HALLS.has(parsed.hallKey) : false;
                  const dotColor = getCatalogColor(c.color);

                  return (
                    <div key={c.id} className="px-3 py-2.5 flex items-center gap-2">
                      {/* Main area: tap toggles visited ONLY */}
                      <button
                        type="button"
                        onClick={() => toggleVisited(c.id)}
                        className="flex-1 min-w-0 text-left flex items-start gap-2.5 active:opacity-80"
                      >
                        <div className="mt-0.5 shrink-0">
                          {c.visited ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className={`font-bold ${isLight ? 'text-sky-700' : 'text-sky-300'}`}>
                              {c.space}
                            </span>
                            <span className="text-slate-400">{getDayLabel(c.day)}</span>
                            {c.priority && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                          </div>
                          <div
                            className={`text-sm font-semibold truncate ${
                              c.visited
                                ? 'line-through text-slate-400'
                                : isLight
                                  ? 'text-slate-900'
                                  : 'text-slate-100'
                            }`}
                          >
                            {c.name}
                          </div>
                        </div>
                      </button>

                      {/* Priority ★ toggle button */}
                      <button
                        type="button"
                        onClick={() => togglePriority(c.id)}
                        className={`shrink-0 p-2 rounded-lg border active:scale-95 ${
                          c.priority
                            ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                            : 'bg-slate-800 border-slate-700 text-slate-500'
                        }`}
                        title="最優先 ★ を切替"
                      >
                        <Star className={`w-4 h-4 ${c.priority ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>

                      {/* Jump to map button */}
                      {isMapped && parsed && (
                        <button
                          type="button"
                          onClick={() => selectCircleAndFocus(c, parsed.spaceKey)}
                          className="shrink-0 p-2 rounded-lg bg-slate-800 border border-slate-700 text-sky-300 active:scale-95"
                          title="地図で表示"
                        >
                          <MapPin className="w-4 h-4" />
                        </button>
                      )}

                      {/* Dedicated right-edge X button */}
                      {c.xHandle ? (
                        <a
                          href={`https://x.com/${c.xHandle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 w-9 h-9 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 flex items-center justify-center active:scale-95"
                          title={`@${c.xHandle}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <div className="w-9 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer: Unobtrusive feedback entries (Google Form + GitHub Issues) */}
        <div
          className={`px-4 py-2.5 border-t space-y-2 text-[11px] ${
            isLight ? 'border-slate-200 bg-slate-50 text-slate-600' : 'border-slate-800 bg-slate-950/60 text-slate-400'
          }`}
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
        >
          <div className="leading-snug">
            非公式テスト版（待機列の違い・バグ・要望はこちら）
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://forms.gle/MT8gmsM8iiZTWKCv8"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-1 min-h-[44px] px-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  : 'bg-slate-800 border-slate-600 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">Googleフォーム（匿名可）</span>
            </a>
            <a
              href="https://github.com/tri3/comiket-map/issues"
              target="_blank"
              rel="noopener noreferrer"
              className={`shrink-0 min-h-[44px] px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  : 'bg-slate-800 border-slate-600 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <MessageSquarePlus className="w-4 h-4 text-sky-500 shrink-0" />
              <span>Issues</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
