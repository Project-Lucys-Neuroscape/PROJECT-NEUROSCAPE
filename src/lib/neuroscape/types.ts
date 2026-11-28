export type NeuronClass = 'excitatory' | 'inhibitory';

export type NeuronState = 'resting' | 'active' | 'firing';

export interface Synapse {
  id: string;
  fromId: number;
  toId: number;
  /** -1 = inhibitory, +1 = excitatory */
  polarity: 1 | -1;
  /** 0.1 .. 1 — controls pulse speed, brightness and transfer amplitude */
  strength: number;
  /** 0..1 progress along the axon; only meaningful while active */
  length: number;
}

export interface Neuron {
  id: number;
  label: string;
  klass: NeuronClass;
  x: number;
  y: number;
  /** internal excitability bias, keeps the network irregular but fictional */
  excitability: number;
  /** 0..1 membrane activity that decays over time */
  activation: number;
  /** current activation threshold; drops momentarily right after a spike */
  threshold: number;
  /** seconds until the neuron may spike again; 0 means free to fire */
  refractory: number;
  state: NeuronState;
  /** small per-neuron hue offset so the field doesn't look uniform */
  hueShift: number;
}

export interface Network {
  neurons: Neuron[];
  synapses: Synapse[];
  nextLabel: number;
}

export interface SimulationSnapshot {
  running: boolean;
  activity: number;
  pulsesPerSecond: number;
  spikeCount: number;
  tick: number;
}

export type SimulationListener = (snapshot: SimulationSnapshot) => void;
