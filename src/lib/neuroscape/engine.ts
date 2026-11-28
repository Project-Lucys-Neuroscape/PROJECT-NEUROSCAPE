import { generateNetwork } from './generator';
import type { Neuron, Network, SimulationListener, SimulationSnapshot } from './types';

const DT = 1 / 60;
const ACTIVATION_DECAY = 0.72; // per second
const THRESHOLD_RECOVERY = 0.55; // per second
const BACKGROUND_RATE = 1.6; // spontaneous injections per second
const MAX_ACTIVATION = 1.2; // hard ceiling: activity may never accumulate past this
const REFRACTORY_MIN = 0.16; // seconds a neuron is silent after spiking
const REFRACTORY_JITTER = 0.14;
const MAX_PULSE_AMPLITUDE = 0.95; // a single arrival can never push a target past threshold+refractory
const PULSE_BUDGET = 900; // safety valve on simultaneous in-flight pulses

export interface Pulse {
  synapseId: string;
  fromId: number;
  toId: number;
  t: number;
  speed: number;
  amplitude: number;
}

export interface Hit {
  x: number;
  y: number;
  r: number;
}

export class NeuralEngine {
  private base: Network;
  private net: Network;
  private pulses: Pulse[] = [];
  private accumulator = 0;
  private running = false;
  private listeners = new Set<SimulationListener>();

  private spikeCount = 0;
  private spikeWindow: number[] = [];
  private tick = 0;

  constructor(seed?: Network) {
    this.base = seed ?? generateNetwork();
    this.net = this.clone(this.base);
  }

  get network(): Network {
    return this.net;
  }

  get isRunning(): boolean {
    return this.running;
  }

  subscribe(listener: SimulationListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  snapshot(): SimulationSnapshot {
    return {
      running: this.running,
      activity: this.currentActivity(),
      pulsesPerSecond: this.recentRate(),
      spikeCount: this.spikeCount,
      tick: this.tick,
    };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.emit();
  }

  pause(): void {
    if (!this.running) return;
    this.running = false;
    this.emit();
  }

  reset(): void {
    this.net = this.clone(this.base);
    this.pulses = [];
    this.spikeCount = 0;
    this.spikeWindow = [];
    this.tick = 0;
    this.accumulator = 0;
    this.emit();
  }

  randomize(): void {
    this.base = generateNetwork();
    this.net = this.clone(this.base);
    this.pulses = [];
    this.spikeCount = 0;
    this.spikeWindow = [];
    this.tick = 0;
    this.accumulator = 0;
    this.emit();
  }

  private lastTime = 0;

  advance(realDt: number): void {
    if (this.running) {
      this.accumulator += Math.min(realDt, 0.1);
      while (this.accumulator >= DT) {
        this.step(DT);
        this.accumulator -= DT;
      }
    }
  }

  private step(dt: number): void {
    this.tick++;

    if (Math.random() < BACKGROUND_RATE * dt) {
      const n = this.net.neurons[Math.floor(Math.random() * this.net.neurons.length)];
      if (n) this.inject(n, 0.8 + Math.random() * 0.4);
    }

    const outMap = new Map<number, typeof this.net.synapses>();
    for (const s of this.net.synapses) {
      const list = outMap.get(s.fromId) ?? [];
      list.push(s);
      outMap.set(s.fromId, list);
    }

    const fired: Neuron[] = [];
    for (const n of this.net.neurons) {
      n.refractory = Math.max(0, n.refractory - dt);
      n.activation = Math.max(0, n.activation - ACTIVATION_DECAY * dt);
      n.threshold = Math.min(0.62, n.threshold + THRESHOLD_RECOVERY * dt);
      n.state = n.activation > 0.75 ? 'firing' : n.activation > 0.12 ? 'active' : 'resting';
      if (n.refractory <= 0 && n.activation >= n.threshold) {
        n.threshold = Math.min(1.1, n.threshold + 0.34);
        // Absolute refractory: guarantees a bounded maximum firing rate no
        // matter how much activity keeps arriving.
        n.refractory = REFRACTORY_MIN + Math.random() * REFRACTORY_JITTER;
        fired.push(n);
      }
    }

    for (const src of fired) {
      this.spikeCount++;
      this.spikeWindow.push(this.tick);
      // Spiking discharges the neuron — activity is spent, not retained, so
      // saturation cannot persist across consecutive ticks.
      const charge = Math.min(1, src.activation);
      src.activation *= 0.25;
      const outs = outMap.get(src.id) ?? [];
      for (const s of outs) {
        if (this.pulses.length >= PULSE_BUDGET) break;
        this.pulses.push({
          synapseId: s.id,
          fromId: src.id,
          toId: s.toId,
          t: 0,
          speed: 0.55 + s.strength * 0.75,
          amplitude: Math.min(MAX_PULSE_AMPLITUDE, charge * (0.4 + s.strength * 0.7)),
        });
        s.length = 0.0001;
      }
    }

    for (const s of this.net.synapses) {
      if (s.length > 0) {
        s.length = Math.min(1, s.length + 0.6 * dt);
        if (s.length >= 1) s.length = 0;
      }
    }

    this.prunePulses(dt);
  }

  private prunePulses(dt: number): void {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      if (this.running) {
        p.t += p.speed * dt;
        if (p.t >= 1) {
          const target = this.net.neurons[p.toId];
          if (target) {
            const syn = this.net.synapses.find((s) => s.id === p.synapseId);
            const sign = syn ? syn.polarity : 1;
            target.activation = Math.min(
              MAX_ACTIVATION,
              Math.max(0, target.activation + sign * p.amplitude),
            );
          }
          this.pulses.splice(i, 1);
        }
      }
    }
  }

  /** Renders pulses spawned mid-frame even when simulation is paused. */
  get activePulses(): Pulse[] {
    return this.pulses;
  }

  inject(n: Neuron, amount = 1.2): void {
    n.activation = Math.min(MAX_ACTIVATION, n.activation + amount);
  }

  hitTest(wx: number, wy: number): Neuron | null {
    let best: Neuron | null = null;
    let bestD = Infinity;
    for (const n of this.net.neurons) {
      const d = Math.hypot(n.x - wx, n.y - wy);
      if (d < 26 && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  activityOf(id: number): number {
    return this.net.neurons.find((n) => n.id === id)?.activation ?? 0;
  }

  private currentActivity(): number {
    if (this.net.neurons.length === 0) return 0;
    let sum = 0;
    for (const n of this.net.neurons) sum += n.activation;
    return Math.min(1, sum / (this.net.neurons.length * 0.9));
  }

  private recentRate(): number {
    const cutoff = this.tick - 60;
    while (this.spikeWindow.length > 0 && this.spikeWindow[0] < cutoff) this.spikeWindow.shift();
    return this.spikeWindow.length;
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const l of this.listeners) l(snap);
  }

  private clone(net: Network): Network {
    return {
      nextLabel: net.nextLabel,
      neurons: net.neurons.map((n) => ({ ...n })),
      synapses: net.synapses.map((s) => ({ ...s })),
    };
  }
}
