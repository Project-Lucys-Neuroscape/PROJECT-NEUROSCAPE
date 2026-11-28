# Project memory

## Product intent & audience

- NEUROSCAPE: browser-based interactive neural sandbox for entertainment/recreation only.
- Fictionalized neural simulation — explicitly not for scientific research, medical use, or pharmacological prediction.
- Developed incrementally in phases; strict phase boundaries — never implement future-phase features without explicit request.
- User inspects/tests/approves each phase before the next begins; do not auto-proceed.

## Brand personality & voice

- Futuristic neuroscience-inspired aesthetic; sophisticated, polished, production-worthy.
- Tone: scientific but playful/fictional; clean and modern.

## Visual design & UX direction

- Dark-mode UI: deep charcoal, midnight blue, near-black backgrounds.
- Neon accents: cyan, purple, magenta, orange, occasional green.
- Glow effects on neurons; subtle animated synaptic connections; smooth transitions.
- Neuron color coding: cyan = excitatory, magenta/pink = inhibitory; connection line brightness = strength.
- Activity states visually distinct: resting (subtle glow), active (brighter), firing (spike), decaying.
- Activity pulses travel along connections and light receiving neurons.
- Central canvas is the primary focus; clean typography and organized layout.
- Canvas interactions: mouse-wheel zoom-to-cursor, click-drag pan, click neuron to select.
- Selection: pulsing ring highlight, brighten direct connections, dim rest of field.
- Inspector panel: neuron ID, classification, live activity meter + state, in/out connection counts, clickable connected-neuron labels, spike counter.
- Controls: start/pause/reset/randomize + zoom buttons with live percentage; "live"/"paused" indicator.

## Decisions, constraints & rationale

- Framework stack: Vite + React + Tailwind + lucide-react; `@/` path alias to `src/`.
- No extra UI/icon packages unless explicitly requested.
- Architecture: simulation engine/logic kept separate from UI components for extensibility.
- Phase 1 is self-contained, client-side, in-memory — no persistence/database needed yet.
- Initial network: 64 interconnected neurons, randomized positions, mix of excitatory/inhibitory.
- Reset restores the original initial network; Randomize generates a new config.
- Phase 1 complete and build passes; awaiting user approval before Phase 2.

## Open questions & assumptions

- Future phases (not yet implemented): simulation time scaling, advanced stimulation, neurotransmitter/neuromodulator manipulation, substance presets, circuit-level impact analysis, activity graphs, synaptic-level visualization, more detailed neuron inspection.
- No placeholder UI for future-phase features — keep Phase 1 surface clean.
- Persistence model undecided; deferred until a phase requires saved state.