import { useEffect, useRef } from "react";

interface Node {
  x: number;
  y: number;
  r: number;
  act: number; // 0..1 activation, decays after a spike
  excit: number; // 0..1 proximity-driven excitability from the cursor
  next: number; // timestamp of next spontaneous spike
  phase: number;
}

interface Edge {
  a: number;
  b: number;
  len: number;
}

interface Pulse {
  edge: number;
  from: number;
  t: number; // 0..1 along the edge
  speed: number; // px/s
  depth: number;
  strong: boolean;
}

/** expanding halo drawn when the viewer clicks a neuron */
interface Ring {
  x: number;
  y: number;
  t: number; // seconds since the click
}

const HOVER_RADIUS = 200;
const CLICK_RADIUS = 46;
const MAX_CASCADE_DEPTH = 2;

/**
 * A greyscale network of neurons that idles with occasional spikes and propagates
 * them along its connections. Neurons near the cursor become excitable — brighter,
 * larger, and firing far more often — and clicking one makes it fire outright.
 */
export function NeuronField({
  className,
  mask = "centre",
}: {
  className?: string;
  /** "centre" darkens the middle for a title; "band" clears a wide column
   *  through the middle of the screen, leaving the network only at the sides */
  mask?: "centre" | "band";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef(mask);
  maskRef.current = mask;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let nodes: Node[] = [];
    let edges: Edge[] = [];
    let adjacency: number[][] = [];
    let pulses: Pulse[] = [];
    let rings: Ring[] = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = performance.now();
    let hoveredNear = false;
    let hoverIndex = -1;
    const mouse = { x: -9999, y: -9999 };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cell = Math.min(104, Math.max(68, Math.hypot(width, height) / 18));
      const cols = Math.ceil(width / cell) + 1;
      const rows = Math.ceil(height / cell) + 1;
      const now = performance.now();

      nodes = [];
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          nodes.push({
            x: i * cell + (Math.random() - 0.5) * cell * 0.8,
            y: j * cell + (Math.random() - 0.5) * cell * 0.8,
            r: 1.5 + Math.random() * 1.9,
            act: 0,
            excit: 0,
            next: now + 1500 + Math.random() * 30000,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }

      edges = [];
      adjacency = nodes.map(() => []);
      const maxDist = cell * 1.5;
      for (let i = 0; i < nodes.length; i++) {
        const near: { j: number; d: number }[] = [];
        for (let j = i + 1; j < nodes.length; j++) {
          const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
          if (d < maxDist) near.push({ j, d });
        }
        near.sort((a, b) => a.d - b.d);
        for (const n of near.slice(0, 3)) {
          const index = edges.length;
          edges.push({ a: i, b: n.j, len: n.d });
          adjacency[i].push(index);
          adjacency[n.j].push(index);
        }
      }
      pulses = [];
      rings = [];
    };

    const fire = (index: number, now: number, depth: number, strong = false) => {
      const n = nodes[index];
      n.act = 1;
      n.next = now + (34000 + Math.random() * 40000) / (1 + n.excit * 42);
      if (depth > MAX_CASCADE_DEPTH || pulses.length > 220) return;
      for (const edgeIndex of adjacency[index]) {
        pulses.push({
          edge: edgeIndex,
          from: index,
          t: 0,
          speed: 190 + Math.random() * 130,
          depth,
          strong,
        });
      }
    };

    const nearestNode = (x: number, y: number, radius: number) => {
      let best = -1;
      let bestD = radius;
      for (let i = 0; i < nodes.length; i++) {
        const d = Math.hypot(nodes[i].x - x, nodes[i].y - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    };

    const draw = () => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);

      // a soft field of excitability around the cursor, so the live zone is legible
      if (mouse.x > -9000) {
        const halo = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          0,
          mouse.x,
          mouse.y,
          HOVER_RADIUS,
        );
        halo.addColorStop(0, "rgba(255,255,255,0.055)");
        halo.addColorStop(0.55, "rgba(255,255,255,0.018)");
        halo.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(
          mouse.x - HOVER_RADIUS,
          mouse.y - HOVER_RADIUS,
          HOVER_RADIUS * 2,
          HOVER_RADIUS * 2,
        );
      }

      ctx.lineWidth = 1.25;
      for (const e of edges) {
        const a = nodes[e.a];
        const b = nodes[e.b];
        const heat = Math.max(a.act, b.act);
        const excit = Math.max(a.excit, b.excit);
        const alpha = 0.085 + heat * 0.3 + excit * 0.32;
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      for (const p of pulses) {
        const e = edges[p.edge];
        const from = p.from === e.a ? nodes[e.a] : nodes[e.b];
        const to = p.from === e.a ? nodes[e.b] : nodes[e.a];
        const x = from.x + (to.x - from.x) * p.t;
        const y = from.y + (to.y - from.y) * p.t;
        const fade = Math.sin(Math.PI * Math.min(1, p.t));
        ctx.beginPath();
        ctx.arc(x, y, p.strong ? 2.4 : 1.9, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${((p.strong ? 0.95 : 0.7) * fade).toFixed(3)})`;
        ctx.fill();
      }

      for (const ring of rings) {
        const radius = 10 + ring.t * 150;
        const alpha = Math.max(0, 0.5 * (1 - ring.t / 0.9));
        if (alpha <= 0) continue;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.lineWidth = 1.25;

      for (const n of nodes) {
        const breathe = 0.5 + 0.5 * Math.sin(n.phase);
        const r = n.r * (1 + n.act * 1.45 + n.excit * (0.8 + breathe * 0.9));
        const alpha = Math.min(1, 0.26 + n.act * 0.72 + n.excit * 0.64);
        if (n.act > 0.02 || n.excit > 0.04) {
          ctx.shadowBlur = 11 + n.act * 24 + n.excit * 28;
          ctx.shadowColor = `rgba(255,255,255,${(0.55 * Math.max(n.act, n.excit)).toFixed(3)})`;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // ring the neuron under the cursor — it is the one a click will fire
      if (hoverIndex >= 0) {
        const n = nodes[hoverIndex];
        ctx.beginPath();
        ctx.arc(n.x, n.y, 13 + 1.5 * Math.sin(n.phase * 1.6), 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // darken the middle so the words stay legible over the network
      const cx = width / 2;
      const cy = height / 2;
      if (maskRef.current === "band") {
        // a clear column down the middle of the screen for the prose: the
        // network survives only in the two gutters
        const band = ctx.createLinearGradient(0, 0, width, 0);
        band.addColorStop(0, "rgba(0,0,0,0)");
        band.addColorStop(0.07, "rgba(0,0,0,0.1)");
        band.addColorStop(0.19, "rgba(0,0,0,0.97)");
        band.addColorStop(0.81, "rgba(0,0,0,0.97)");
        band.addColorStop(0.93, "rgba(0,0,0,0.1)");
        band.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = band;
        ctx.fillRect(0, 0, width, height);
      } else {
        const center = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.44);
        center.addColorStop(0, "rgba(0,0,0,0.88)");
        center.addColorStop(0.45, "rgba(0,0,0,0.55)");
        center.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = center;
        ctx.fillRect(0, 0, width, height);
      }

      const vignette = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.35,
        cx,
        cy,
        Math.max(width, height) * 0.8,
      );
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(0,0,0,0.8)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      let nearest = -1;
      let nearestD = CLICK_RADIUS;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const d = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        const target = d < HOVER_RADIUS ? Math.pow(1 - d / HOVER_RADIUS, 1.4) : 0;
        if (d < nearestD) {
          nearestD = d;
          nearest = i;
        }
        n.excit += (target - n.excit) * Math.min(1, dt * 6);
        n.act *= Math.exp(-dt * 1.7);
        n.phase += dt * (0.5 + n.excit * 3);
        if (now >= n.next) fire(i, now, 0);
      }
      hoverIndex = nearest;
      const near = nearest >= 0;
      if (near !== hoveredNear) {
        hoveredNear = near;
        canvas.style.cursor = near ? "pointer" : "default";
      }

      for (let k = pulses.length - 1; k >= 0; k--) {
        const p = pulses[k];
        p.t += (p.speed * dt) / edges[p.edge].len;
        if (p.t >= 1) {
          const e = edges[p.edge];
          const targetIndex = p.from === e.a ? e.b : e.a;
          const target = nodes[targetIndex];
          target.act = Math.min(1, target.act + (p.strong ? 0.75 : 0.5));
          const chance = (p.strong ? 0.45 : 0.14) + target.excit * 0.5;
          if (Math.random() < chance) fire(targetIndex, now, p.depth + 1, p.strong);
          pulses.splice(k, 1);
        }
      }

      for (let k = rings.length - 1; k >= 0; k--) {
        rings[k].t += dt;
        if (rings[k].t > 0.9) rings.splice(k, 1);
      }

      draw();
      raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const index = nearestNode(x, y, CLICK_RADIUS);
      if (index < 0) return;
      rings.push({ x: nodes[index].x, y: nodes[index].y, t: 0 });
      fire(index, performance.now(), 0, true);
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        build();
        if (reduced) draw();
      }, 150);
    };

    build();

    if (reduced) {
      draw();
    } else {
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerleave", onLeave);
      window.addEventListener("pointerdown", onDown);
      raf = requestAnimationFrame(frame);
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
