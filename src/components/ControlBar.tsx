import { Activity, Pause, Play, RotateCcw, Shuffle } from 'lucide-react';
import type { SimulationSnapshot } from '@/lib/neuroscape/types';

interface ControlBarProps {
  snapshot: SimulationSnapshot;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onRandomize: () => void;
}

export function ControlBar({ snapshot, onStart, onPause, onReset, onRandomize }: ControlBarProps) {
  const btn =
    'flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition-all duration-200 focus:outline-none focus:ring-1 focus:ring-cyan-400/50';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {snapshot.running ? (
        <button
          onClick={onPause}
          className={`${btn} border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20`}
        >
          <Pause className="h-3.5 w-3.5" /> Pause
        </button>
      ) : (
        <button
          onClick={onStart}
          className={`${btn} border-cyan-400/30 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400/20`}
        >
          <Play className="h-3.5 w-3.5" /> Start
        </button>
      )}

      <button
        onClick={onReset}
        className={`${btn} border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white`}
      >
        <RotateCcw className="h-3.5 w-3.5" /> Reset
      </button>

      <button
        onClick={onRandomize}
        className={`${btn} border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-300 hover:bg-fuchsia-400/20`}
      >
        <Shuffle className="h-3.5 w-3.5" /> Randomize
      </button>

      <div className="ml-auto flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">Activity</span>
        </div>
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400 transition-[width] duration-150"
            style={{ width: `${Math.round(snapshot.activity * 100)}%` }}
          />
        </div>
        <span className="w-8 text-right font-mono text-[11px] tabular-nums text-cyan-300">
          {Math.round(snapshot.activity * 100)}%
        </span>
      </div>
    </div>
  );
}
