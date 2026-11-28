import type { Neuron, Network, Synapse } from './types';

export interface Palette {
  bg0: string;
  bg1: string;
  synapse: string;
  synapseInhib: string;
  pulseEx: string;
  pulseIn: string;
  nodeRest: string;
  nodeActive: string;
  nodeInhibRest: string;
  nodeInhibActive: string;
  selectRing: string;
  selectFill: string;
}

export const palette: Palette = {
  bg0: '#050510',
  bg1: '#0a0f1e',
  synapse: 'rgba(94, 234, 212, 0.14)',
  synapseInhib: 'rgba(244, 114, 182, 0.13)',
  pulseEx: 'rgba(103, 232, 249, 0.9)',
  pulseIn: 'rgba(251, 113, 133, 0.9)',
  nodeRest: 'rgba(125, 211, 252, 0.35)',
  nodeActive: 'rgba(207, 250, 254, 0.95)',
  nodeInhibRest: 'rgba(249, 168, 212, 0.32)',
  nodeInhibActive: 'rgba(253, 216, 245, 0.95)',
  selectRing: 'rgba(250, 204, 21, 0.9)',
  selectFill: 'rgba(250, 204, 21, 0.12)',
};

export function worldSize(net: Network): number {
  return net.neurons.reduce((m, n) => Math.max(m, Math.max(n.x, n.y)), 1000);
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  net: Network,
  opts: {
    dpr: number;
    width: number;
    height: number;
    cam: { x: number; y: number; z: number };
    selectedId: number | null;
    hoverId: number | null;
    pulses: { synapseId: string; fromId: number; toId: number; t: number; amplitude: number }[];
    time: number;
  },
): void {
  const { dpr, width, height, cam, selectedId, hoverId, pulses, time } = opts;
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = palette.bg0;
  ctx.fillRect(0, 0, width, height);

  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, 'rgba(8, 11, 26, 0.9)');
  g.addColorStop(0.5, 'rgba(10, 14, 30, 0.75)');
  g.addColorStop(1, 'rgba(6, 8, 20, 0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);

  const neuronById = new Map<number, Neuron>(net.neurons.map((n) => [n.id, n]));

  // ---- Connection highlight sets ----
  const connectedIds = new Set<number>();
  const relatedSynapses = new Set<string>();
  if (selectedId != null) {
    connectedIds.add(selectedId);
    for (const s of net.synapses) {
      if (s.fromId === selectedId || s.toId === selectedId) {
        connectedIds.add(s.fromId);
        connectedIds.add(s.toId);
        relatedSynapses.add(s.id);
      }
    }
  }
  const dim = (id: number) => selectedId != null && !connectedIds.has(id);

  // ---- Synapses ----
  for (const s of net.synapses) {
    const a = neuronById.get(s.fromId);
    const b = neuronById.get(s.toId);
    if (!a || !b) continue;
    const isRelated = relatedSynapses.has(s.id);
    const alpha = isRelated ? 0.75 : selectedId != null ? 0.045 : 0.32;
    const baseColor = s.polarity === 1 ? palette.synapse : palette.synapseInhib;
    ctx.strokeStyle = withAlpha(baseColor, alpha);
    ctx.lineWidth = (isRelated ? 1.8 : 1.1) * (0.5 + s.strength * 0.9);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.14;
    const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.14;
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  }

  // ---- Pulses ----
  for (const p of pulses) {
    const a = neuronById.get(p.fromId);
    const b = neuronById.get(p.toId);
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.14;
    const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.14;
    const t = p.t;
    const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
    const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
    const syn = net.synapses.find((s) => s.id === p.synapseId);
    const color = syn?.polarity === -1 ? palette.pulseIn : palette.pulseEx;
    const r = 1.6 + p.amplitude * 3.4;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    glow.addColorStop(0, withAlpha(color, 0.95));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Neurons ----
  for (const n of net.neurons) {
    const base = n.klass === 'inhibitory' ? palette.nodeInhibRest : palette.nodeRest;
    const hot = n.klass === 'inhibitory' ? palette.nodeInhibActive : palette.nodeActive;
    const restA = dim(n.id) ? 0.06 : 0.3;
    const rest = withAlpha(base, restA);
    const isSel = n.id === selectedId;
    const isHov = n.id === hoverId;

    const r = 6 + n.activation * 7;
    const pulse = 0.85 + Math.sin(time * 0.002 + n.hueShift * 6.28) * 0.15;
    const glowR = r * (2.4 + n.activation * 4) * pulse;
    const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowR);
    grad.addColorStop(0, mix(rest, hot, Math.min(1, n.activation * 1.2)));
    grad.addColorStop(1, withAlpha(hot, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mix(rest, hot, Math.min(1, n.activation * 1.2));
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fill();

    if (isSel || isHov) {
      const ringColor = isSel ? palette.selectRing : 'rgba(255,255,255,0.7)';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      if (isSel) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r + 10 + Math.sin(time * 0.004) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
  ctx.restore();
}

function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('rgba')) return color.replace(/[\d.]+\)$/, `${alpha})`);
  if (color.startsWith('rgb')) return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
  if (color.startsWith('#')) {
    const h = color.slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseRgba(a);
  const pb = parseRgba(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  const al = pa[3] + (pb[3] - pa[3]) * t;
  return `rgba(${r}, ${g}, ${bl}, ${al})`;
}

function parseRgba(c: string): [number, number, number, number] {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return [255, 255, 255, 1];
  const parts = m[1].split(',').map((v) => parseFloat(v.trim()));
  return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
}
