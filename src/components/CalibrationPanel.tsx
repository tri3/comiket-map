import { useState } from 'react';
import { Copy, RotateCcw, X } from 'lucide-react';
import { useMapStore } from '../store/useMapStore';

export function CalibrationPanel() {
  const showCalibration = useMapStore((s) => s.showCalibration);
  const setShowCalibration = useMapStore((s) => s.setShowCalibration);
  const calibration = useMapStore((s) => s.calibration);
  const updateCalibration = useMapStore((s) => s.updateCalibration);
  const resetCalibration = useMapStore((s) => s.resetCalibration);
  const [copied, setCopied] = useState(false);

  if (!showCalibration) return null;

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(calibration, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed left-3 bottom-4 z-30 w-72 rounded-2xl bg-slate-900/95 border border-slate-700 p-3 shadow-2xl backdrop-blur text-xs text-slate-200 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-bold text-sky-300">西1 位置キャリブレーション</span>
        <button
          type="button"
          onClick={() => setShowCalibration(false)}
          className="p-1 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <label className="block">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>経度 (Lng)</span>
          <span className="font-mono text-slate-200">{calibration.originLng.toFixed(5)}</span>
        </div>
        <input
          type="range"
          min={139.7930}
          max={139.7975}
          step={0.00002}
          value={calibration.originLng}
          onChange={(e) => updateCalibration({ originLng: Number(e.target.value) })}
          className="w-full accent-sky-400"
        />
      </label>

      <label className="block">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>緯度 (Lat)</span>
          <span className="font-mono text-slate-200">{calibration.originLat.toFixed(5)}</span>
        </div>
        <input
          type="range"
          min={35.6275}
          max={35.6315}
          step={0.00002}
          value={calibration.originLat}
          onChange={(e) => updateCalibration({ originLat: Number(e.target.value) })}
          className="w-full accent-sky-400"
        />
      </label>

      <label className="block">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>回転角 (Bearing)</span>
          <span className="font-mono text-slate-200">{calibration.bearingDeg.toFixed(1)}°</span>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          step={0.5}
          value={calibration.bearingDeg}
          onChange={(e) => updateCalibration({ bearingDeg: Number(e.target.value) })}
          className="w-full accent-sky-400"
        />
      </label>

      <label className="block">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>スケール</span>
          <span className="font-mono text-slate-200">{calibration.scale.toFixed(2)}x</span>
        </div>
        <input
          type="range"
          min={0.4}
          max={1.3}
          step={0.01}
          value={calibration.scale}
          onChange={(e) => updateCalibration({ scale: Number(e.target.value) })}
          className="w-full accent-sky-400"
        />
      </label>

      <div className="flex items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => void copyJson()}
          className="flex-1 py-1.5 px-2 rounded-lg bg-sky-600/80 text-white font-semibold flex items-center justify-center gap-1 active:scale-95"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{copied ? 'コピー済' : 'JSONコピー'}</span>
        </button>
        <button
          type="button"
          onClick={resetCalibration}
          className="py-1.5 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1 active:scale-95"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>戻す</span>
        </button>
      </div>
    </div>
  );
}
