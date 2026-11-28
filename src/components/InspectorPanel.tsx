import { Activity, Flag, Zap } from 'lucide-react';
import type { Neuron, Network, SimulationSnapshot } from '@/lib/neuroscape/types';

interface InspectorProps {
  neuron: Neuron;
  network: Network;
  snapshot: SimulationSnapshot;
  onFocus: (id: number) => void;
}

const stateLabels: Record<Neuron['state'], string> = {
  resting: 'Resting',
  active: 'Active',
  firing: 'Firing',
};

const stateStyles: Record<Neuron['state'], string> = {
  resting: 'border-slate-400/30 bg-slate-400/10 text-slate-300',
  active: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300',
  firing: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-300',
};

export function InspectorPanel({ neuron, network, snapshot, onFocus }: InspectorProps) {
  const incoming = network.synapses.filter((s) => s.toId === neuron.id);
  const outgoing = network.synapses.filter((s) => s.fromId === neuron.id);

  const up = incoming.map((s) => network.neurons.find((n) => n.id === s.fromId)).filter((n): n is Neuron => !!n);
  const down = outgoing.map((s) => network.neurons.find((n) => n.id === s.toId)).filter((n): n is Neuron => !!n);

  const activityPct = Math.min(100, Math.round((neuron.activation / 1.2) * 100));

  return (
    <div className="space-y-4 text-sm">
      <div>
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-lg font-semibold tracking-wide text-cyan-200">{neuron.label}</span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${
              neuron.klass === 'excitatory'
                ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300'
                : 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-300'
            }`}
          >
            {neuron.klass}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-slate-500">Neuron record</p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.15em] text-slate-400">
            <Activity className="h-3 w-3 text-cyan-400" /> Activity
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${stateStyles[neuron.state]}`}>
            {stateLabels[neuron.state]}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-fuchsia-400 transition-[width] duration-200"
            style={{ width: `${activityPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Incoming</p>
          <p className="mt-0.5 font-mono text-xl font-semibold text-cyan-300">{incoming.length}</p>
        </div>
        <div className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Outgoing</p>
          <p className="mt-0.5 font-mono text-xl font-semibold text-fuchsia-300">{outgoing.length}</p>
        </div>
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.15em] text-slate-400">
          <Zap className="h-3 w-3 text-amber-400" /> Connected neurons
        </p>
        <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto pr-1">
          {[...up, ...down]
            .filter((n, i, arr) => arr.findIndex((m) => m.id === n.id) === i)
            .map((n) => (
              <button
                key={n.id}
                onClick={() => onFocus(n.id)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                  n.klass === 'inhibitory'
                    ? 'border-fuchsia-400/20 bg-fuchsia-400/5 text-fuchsia-200/80 hover:bg-fuchsia-400/15'
                    : 'border-cyan-400/20 bg-cyan-400/5 text-cyan-200/80 hover:bg-cyan-400/15'
                }`}
              >
                {n.label}
              </button>
            ))}
          {up.length + down.length === 0 && <span className="text-xs text-slate-500">No connections</span>}
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <Flag className="h-3 w-3" />
        Network spikes so far: <span className="font-mono text-slate-400">{snapshot.spikeCount}</span>
      </p>
    </div>
  );
}
