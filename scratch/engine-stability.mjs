// Scratch stability harness for the engine math (not part of the app).
// Sub-threshold pulse amplitudes: propagation needs convergent inputs, so the
// cascade relaxes instead of pinning. Bursts inject charge that briefly
// exceeds threshold in pockets of nearby neurons.
const DT = 1 / 60, DECAY = 0.72, REC = 0.55;
const MAX_A = 1.2, THRESHOLD = 0.62;
const PULSE_BUDGET = 500, MAX_AMP = 0.85;

function makeNet(N) {
  const neurons = [];
  for (let i = 0; i < N; i++) neurons.push({ id: i, klass: Math.random() < 0.26 ? -1 : 1, out: [] });
  for (const n of neurons) {
    const outCount = 3 + ((Math.random() * 3) | 0);
    for (let k = 0; k < outCount; k++) {
      const to = (Math.random() * N) | 0;
      if (to === n.id) continue;
      n.out.push({ toId: to, polarity: n.klass, strength: 0.85 - Math.random() * 0.45 });
    }
  }
  return neurons;
}

function run(label, BG, BG_AMT, AMP_A, AMP_B, REF_MIN, REF_JIT) {
  const N = 64;
  const net = makeNet(N);
  const act = new Float64Array(N), thr = new Float64Array(N).fill(THRESHOLD), ref = new Float64Array(N);
  let pulses = [], spikeCount = 0, maxPulses = 0;
  const steps = 60 * 240;
  const samples = [];
  let activeSum = 0, activeN = 0;
  for (let s = 0; s < steps; s++) {
    if (Math.random() < BG * DT) {
      const i = (Math.random() * N) | 0;
      act[i] = Math.min(MAX_A, act[i] + BG_AMT * (0.8 + Math.random() * 0.4));
    }
    const fired = [];
    for (let i = 0; i < N; i++) {
      ref[i] = Math.max(0, ref[i] - DT);
      act[i] = Math.max(0, act[i] - DECAY * DT);
      thr[i] = Math.min(THRESHOLD, thr[i] + REC * DT);
      if (ref[i] <= 0 && act[i] >= thr[i]) {
        thr[i] = Math.min(1.1, thr[i] + 0.34);
        ref[i] = REF_MIN + Math.random() * REF_JIT;
        fired.push(i);
      }
    }
    for (const i of fired) {
      spikeCount++;
      const charge = Math.min(1, act[i]);
      act[i] *= 0.25;
      for (const syn of net[i].out) {
        if (pulses.length >= PULSE_BUDGET) break;
        pulses.push({
          to: syn.toId, t: 0, speed: 0.55 + syn.strength * 0.75,
          amp: Math.min(MAX_AMP, charge * (AMP_A + AMP_B * syn.strength)),
        });
      }
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += p.speed * DT;
      if (p.t >= 1) {
        act[p.to] = Math.min(MAX_A, Math.max(0, act[p.to] + p.amp));
        pulses.splice(i, 1);
      }
    }
    maxPulses = Math.max(maxPulses, pulses.length);
    if (s % 30 === 0) {
      let a = 0;
      for (let i = 0; i < N; i++) if (act[i] > 0.12) a++;
      activeSum += a / N;
      activeN++;
    }
    if (s % (60 * 40) === 0) samples.push(act.reduce((a, b) => a + b, 0) / N);
  }
  const meanActive = ((activeSum / activeN) * 100).toFixed(1);
  console.log(`${label} -> spikes/s=${(spikeCount / 240).toFixed(1)} maxPulses=${maxPulses} meanActiveNodes=${meanActive}% samples=[${samples.map((v) => v.toFixed(2))}]`);
}

// Sub-threshold amps (0.16..0.56 < 0.62 threshold): waves need convergence.
run('bg=2.0 amt=1.15 a=.28 b=.28 ref=0.35+0.25', 2.0, 1.15, 0.28, 0.28, 0.35, 0.25);
run('bg=2.5 amt=1.15 a=.28 b=.28 ref=0.35+0.25', 2.5, 1.15, 0.28, 0.28, 0.35, 0.25);
run('bg=3.0 amt=1.15 a=.28 b=.28 ref=0.35+0.25', 3.0, 1.15, 0.28, 0.28, 0.35, 0.25);
run('bg=3.5 amt=1.15 a=.28 b=.28 ref=0.35+0.25', 3.5, 1.15, 0.28, 0.28, 0.35, 0.25);
