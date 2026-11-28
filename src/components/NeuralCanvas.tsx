import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { NeuralEngine } from '@/lib/neuroscape/engine';
import { drawScene, worldSize } from '@/lib/neuroscape/renderer';
import type { SimulationSnapshot } from '@/lib/neuroscape/types';

const MIN_ZOOM = 0.28;
const MAX_ZOOM = 3.2;

interface Camera {
  x: number;
  y: number;
  z: number;
}

interface NeuralCanvasProps {
  engine: NeuralEngine;
  snapshot: SimulationSnapshot;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  networkVersion: number;
}

export function NeuralCanvas({ engine, snapshot, selectedId, onSelect, networkVersion }: NeuralCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<Camera>({ x: 600, y: 600, z: 1 });
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const hoverRef = useRef<number | null>(null);
  const dragRef = useRef<{ sx: number; sy: number; cx: number; cy: number; moved: boolean } | null>(null);
  const selectedRef = useRef<number | null>(selectedId);
  selectedRef.current = selectedId;

  const [zoom, setZoom] = useState(1);
  const [grabbing, setGrabbing] = useState(false);

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const cam = camRef.current;
    return {
      x: (clientX - rect.left - rect.width / 2) / cam.z + cam.x,
      y: (clientY - rect.top - rect.height / 2) / cam.z + cam.y,
    };
  }, []);

  const clampZoom = useCallback((z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)), []);

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cam = camRef.current;
      const nz = clampZoom(cam.z * factor);
      const px = clientX != null ? clientX - rect.left - rect.width / 2 : 0;
      const py = clientY != null ? clientY - rect.top - rect.height / 2 : 0;
      const wx = px / cam.z + cam.x;
      const wy = py / cam.z + cam.y;
      camRef.current = { x: wx - px / nz, y: wy - py / nz, z: nz };
      setZoom(nz);
    },
    [clampZoom],
  );

  // Center and fit a freshly generated/reset network into view.
  useEffect(() => {
    const net = engine.network;
    const span = worldSize(net);
    const { w, h } = sizeRef.current;
    if (w === 0 || h === 0) return;
    const z = clampZoom(Math.min(w, h) / (span * 1.12));
    camRef.current = { x: span / 2, y: span / 2, z };
    setZoom(z);
  }, [engine, networkVersion, clampZoom]);

  // Keep canvas backing store in sync with layout size.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = containerRef.current!;
    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { w: rect.width, h: rect.height, dpr };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Mouse-wheel zoom toward the cursor.
  useEffect(() => {
    const container = containerRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.pow(0.999, e.deltaY);
      zoomAt(factor, e.clientX, e.clientY);
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // Render loop.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      engine.advance(dt);
      const ctx = canvasRef.current?.getContext('2d');
      const { w, h, dpr } = sizeRef.current;
      if (ctx && w > 0 && h > 0) {
        drawScene(ctx, engine.network, {
          dpr,
          width: w,
          height: h,
          cam: camRef.current,
          selectedId: selectedRef.current,
          hoverId: hoverRef.current,
          pulses: engine.activePulses,
          time: now,
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, cx: camRef.current.x, cy: camRef.current.y, moved: false };
    setGrabbing(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (drag) {
      const dx = e.clientX - drag.sx;
      const dy = e.clientY - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        camRef.current = {
          ...camRef.current,
          x: drag.cx - dx / camRef.current.z,
          y: drag.cy - dy / camRef.current.z,
        };
      }
      return;
    }
    const w = toWorld(e.clientX, e.clientY);
    const hit = engine.hitTest(w.x, w.y);
    hoverRef.current = hit?.id ?? null;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setGrabbing(false);
    if (drag && !drag.moved) {
      const w = toWorld(e.clientX, e.clientY);
      onSelect(engine.hitTest(w.x, w.y)?.id ?? null);
    }
  };

  const onPointerLeave = () => {
    dragRef.current = null;
    hoverRef.current = null;
    setGrabbing(false);
  };

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#050510]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 touch-none"
        style={{ cursor: grabbing ? 'grabbing' : 'crosshair' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
      />

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-[11px] font-medium tracking-wider text-cyan-200/80 shadow-lg shadow-cyan-500/5 backdrop-blur-md">
        <button
          className="rounded-full p-1.5 transition hover:bg-white/10 hover:text-cyan-100"
          onClick={() => zoomAt(1.3)}
          aria-label="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <span className="w-12 text-center tabular-nums text-cyan-300/90">{Math.round(zoom * 100)}%</span>
        <button
          className="rounded-full p-1.5 transition hover:bg-white/10 hover:text-cyan-100"
          onClick={() => zoomAt(1 / 1.3)}
          aria-label="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className={`pointer-events-none absolute right-4 top-4 flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors duration-300 ${
          snapshot.running
            ? 'border-cyan-400/25 bg-cyan-500/10 text-cyan-300'
            : 'border-amber-400/25 bg-amber-500/10 text-amber-300'
        }`}
      >
        {snapshot.running ? (
          <>
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-300" />
            </span>
            live
          </>
        ) : (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            paused
          </>
        )}
      </div>
    </div>
  );
}
