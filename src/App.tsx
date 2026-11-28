import { useEffect, useMemo, useRef, useState } from 'react';
import { BrainCircuit, Info } from 'lucide-react';
import { NeuralCanvas } from '@/components/NeuralCanvas';
import { ControlBar } from '@/components/ControlBar';
import { InspectorPanel } from '@/components/InspectorPanel';
import { NeuralEngine } from '@/lib/neuroscape/engine';
import type { SimulationSnapshot } from '@/lib/neuroscape/types';

export default function App() {
  const engine = useMemo(() => new NeuralEngine(), []);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => ({
    running: false,
    activity: 0,
    pulsesPerSecond: 0,
    spikeCount: 0,
    tick: 0,
  }));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [networkVersion, setNetworkVersion] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const hintTimer = useRef<number | null>(null);

  // Poll the engine for snapshot data so counters stay live without re-rendering per frame.
  useEffect(() => {
    const unsub = engine.subscribe(setSnapshot);
    const id = window.setInterval(() => setSnapshot(engine.snapshot()), 120);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, [engine]);

  useEffect(() => {
    hintTimer.current = window.setTimeout(() => setShowHint(false), 8000);
    return () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
    };
  }, []);

  const handleSelect = (id: number | null) => {
    setSelectedId(id);
    if (id != null) setShowHint(false);
  };

  const selected = selectedId != null ? engine.network.neurons.find((n) => n.id === selectedId) ?? null : null;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#050510] text-slate-200">
      {/* Header */}
      <header className="relative z-10 flex items-center justify-between border-b border-white/5 bg-[#070a16]/80 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 shadow-[0_0_18px_rgba(34,211,238,0.15)]">
            <BrainCircuit className="h-5 w-5 text-cyan-300" />
          </div>
          <div>
            <h1 className="bg-gradient-to-r from-cyan-300 via-sky-200 to-fuchsia-300 bg-clip-text text-lg font-bold tracking-[0.22em] text-transparent">
              NEUROSCAPE
            </h1>
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500">
              Neural Sandbox · Phase 1
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
          <span>
            Neurons <span className="ml-1 font-mono text-cyan-300/80">{engine.network.neurons.length}</span>
          </span>
          <span>
            Synapses <span className="ml-1 font-mono text-fuchsia-300/80">{engine.network.synapses.length}</span>
          </span>
        </div>
      </header>

      {/* Controls */}
      <div className="relative z-10 border-b border-white/5 bg-[#070a16]/60 px-5 py-3 backdrop-blur-md">
        <ControlBar
          snapshot={snapshot}
          onStart={() => engine.start()}
          onPause={() => engine.pause()}
          onReset={() => {
            engine.reset();
            setSelectedId(null);
            setNetworkVersion((v) => v + 1);
          }}
          onRandomize={() => {
            engine.randomize();
            setSelectedId(null);
            setNetworkVersion((v) => v + 1);
          }}
        />
      </div>

      {/* Main area */}
      <div className="relative flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1">
          <NeuralCanvas
            engine={engine}
            snapshot={snapshot}
            selectedId={selectedId}
            onSelect={handleSelect}
            networkVersion={networkVersion}
          />
          {showHint && (
            <div className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 animate-fade-out rounded-full border border-white/10 bg-black/50 px-4 py-1.5 text-[11px] tracking-wide text-slate-300 backdrop-blur-md">
              Click a neuron to inspect it · drag to pan · scroll to zoom
            </div>
          )}
        </main>

        {/* Inspector sidebar */}
        <aside className="flex w-72 shrink-0 flex-col border-l border-white/5 bg-[#070a16]/80 backdrop-blur-md">
          <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
            <Info className="h-3.5 w-3.5 text-cyan-400" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Neuron Inspector</h2>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {selected ? (
              <InspectorPanel
                neuron={selected}
                network={engine.network}
                snapshot={snapshot}
                onFocus={(id) => setSelectedId(id)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/5 bg-white/[0.03]">
                  <BrainCircuit className="h-5 w-5 text-slate-600" />
                </div>
                <p className="max-w-[180px] text-xs leading-relaxed text-slate-500">
                  Select a neuron on the canvas to inspect its class, activity and connections.
                </p>
              </div>
            )}
          </div>
          <div className="border-t border-white/5 px-4 py-2.5">
            <p className="text-[10px] leading-relaxed text-slate-600">
              Fictional simulation for entertainment. Not a scientific or medical model.
            </p>
          </div>
          <div className="border-t border-white/5 px-4 py-3">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-slate-500">
              <span>Spikes / s</span>
              <span className="font-mono text-cyan-300/80">{snapshot.pulsesPerSecond}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
