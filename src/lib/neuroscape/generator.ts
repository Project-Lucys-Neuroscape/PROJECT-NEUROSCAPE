import type { Neuron, NeuronClass, Network, Synapse } from './types';

export const WORLD_SIZE = 1200;

const CLAMP = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function labelFor(index: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const first = letters[index % 26];
  const cycle = Math.floor(index / 26);
  return cycle === 0 ? `N-${first}` : `N-${first}${cycle + 1}`;
}

function scatter(count: number): { x: number; y: number }[] {
  // Poisson-ish blue-noise scatter: jittered grid with a relaxation pass.
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const margin = 90;
  const cellW = (WORLD_SIZE - margin * 2) / cols;
  const cellH = (WORLD_SIZE - margin * 2) / rows;
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i < count; i++) {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    pts.push({
      x: margin + (cx + 0.25 + Math.random() * 0.5) * cellW,
      y: margin + (cy + 0.25 + Math.random() * 0.5) * cellH,
    });
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j].x - pts[i].x;
        const dy = pts[j].y - pts[i].y;
        const d2 = dx * dx + dy * dy;
        const minDist = 58;
        if (d2 < minDist * minDist && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = (minDist - d) / 2;
          const ux = (dx / d) * push;
          const uy = (dy / d) * push;
          pts[i].x = CLAMP(pts[i].x - ux, 30, WORLD_SIZE - 30);
          pts[i].y = CLAMP(pts[i].y - uy, 30, WORLD_SIZE - 30);
          pts[j].x = CLAMP(pts[j].x + ux, 30, WORLD_SIZE - 30);
          pts[j].y = CLAMP(pts[j].y + uy, 30, WORLD_SIZE - 30);
        }
      }
    }
  }
  return pts;
}

/**
 * Builds a fictional, spatially-grounded network: nearby neurons connect more
 * often, a few long-range "hub" projections are sprinkled in, and roughly a
 * quarter of the population is inhibitory.
 */
export function generateNetwork(neuronCount = 64): Network {
  const points = scatter(neuronCount);
  const neurons: Neuron[] = points.map((p, i) => {
    const klass: NeuronClass = Math.random() < 0.26 ? 'inhibitory' : 'excitatory';
    return {
      id: i,
      label: labelFor(i),
      klass,
      x: p.x,
      y: p.y,
      excitability: 0.72 + Math.random() * 0.56,
      activation: 0,
      threshold: 0.62,
      refractory: 0,
      state: 'resting',
      hueShift: Math.random(),
    };
  });

  const synapses: Synapse[] = [];
  const used = new Set<string>();
  let synapseId = 0;

  const addSynapse = (from: number, to: number, strength: number) => {
    const key = `${from}>${to}`;
    if (from === to || used.has(key)) return;
    used.add(key);
    const src = neurons[from];
    synapses.push({
      id: `s${synapseId++}`,
      fromId: from,
      toId: to,
      polarity: src.klass === 'inhibitory' ? -1 : 1,
      strength,
      length: 0,
    });
  };

  for (const n of neurons) {
    const targets = neurons
      .filter((m) => m.id !== n.id)
      .map((m) => {
        const d = Math.hypot(m.x - n.x, m.y - n.y);
        const falloff = Math.exp(-d / 230);
        // Hubs are likelier to reach far across the map.
        const bias = n.excitability > 1.05 ? 0.45 : 0;
        return { id: m.id, weight: falloff + bias + Math.random() * 0.22 };
      })
      .sort((a, b) => b.weight - a.weight);

    const outCount = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < outCount && k < targets.length; k++) {
      const t = targets[k];
      const far = Math.hypot(neurons[t.id].x - n.x, neurons[t.id].y - n.y) > 300;
      addSynapse(n.id, t.id, CLAMP(0.85 - (far ? 0.3 : 0) - Math.random() * 0.15, 0.1, 1));
    }
  }

  // Guarantee every neuron receives at least one input.
  const incoming = new Set(synapses.map((s) => s.toId));
  for (const n of neurons) {
    if (!incoming.has(n.id)) {
      const d = neurons
        .filter((m) => m.id !== n.id)
        .map((m) => ({ id: m.id, dist: Math.hypot(m.x - n.x, m.y - n.y) }))
        .sort((a, b) => a.dist - b.dist);
      if (d.length > 0) addSynapse(d[0].id, n.id, 0.5 + Math.random() * 0.4);
    }
  }

  return { neurons, synapses, nextLabel: neuronCount };
}
