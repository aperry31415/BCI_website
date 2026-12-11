import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { InlineMath } from "react-katex";
import "katex/dist/katex.min.css";
import { useTiming } from "./instant";
import { CELL, RATE_MAX, RECORDING, ensureSamples, meanRate, noisyRate, type Sample } from "./recording";

const SKY = "#6cc5ff";
const DATA = "#ff9a3c";
const INK = "rgba(255,255,255,0.72)";

/** how often a sample is taken while the cursor is sweeping */
const SAMPLE_MS = 55;

/** The circle is split into bins and every bin has to be filled — otherwise
 *  200 trials of one direction would "finish" the session. */
const BINS = 24;
const PER_BIN = 5;
/** a bin stops accepting data here, so the cursor gets pushed to new angles */
const BIN_CAP = 11;

/* --- what counts as "moving", and in which direction ---------------------
   Georgopoulos' variable is the direction of the *movement*, so the cell is
   driven by where the cursor is heading, not by where it happens to sit. The
   heading is read off the path the cursor has traced in the last breath. */
const TRAIL_MS = 110;
/** travel over that window, as a fraction of the arena's half-width */
const MIN_TRAVEL = 0.016;
/** how many spikes can be in flight down the axon at once */
const SPIKES = [0, 1, 2, 3, 4, 5];
/** seconds for a spike to travel the length of the axon */
const SPIKE_FLIGHT = 0.42;
/** spikes a second at full tilt */
const SPIKE_RATE = 14;

/* --- the plot, in its own fixed coordinate space so that the record-phase
   graph and the zoomed-in one are the very same picture at two sizes ------- */
const VB = { w: 980, h: 440 };
const PAD = { left: 104, right: 34, top: 26, bottom: 62 };
const X = (deg: number) => PAD.left + (deg / 360) * (VB.w - PAD.left - PAD.right);
const Y = (rate: number) =>
  VB.h -
  PAD.bottom -
  (Math.min(RATE_MAX, Math.max(0, rate)) / RATE_MAX) * (VB.h - PAD.top - PAD.bottom);

const rad = (deg: number) => (deg * Math.PI) / 180;

/* --- the fitted curve, and what the data look like under it --------------
   On the zoomed-in slide the viewer can move b, k and theta0 around. The
   recorded points have to follow, or the fit stops meaning anything: each
   point keeps the residual it was recorded with, scaled by how much the
   modulation depth has shrunk, and rides on the curve wherever it goes. */
const fitted = (deg: number, b: number, k: number, pd: number) =>
  b + k * Math.cos(rad(deg - pd));

const shownRate = (sm: Sample, b: number, k: number, pd: number) =>
  fitted(sm.deg, b, k, pd) + (sm.rate - meanRate(sm.deg)) * (k / CELL.b1);

function curvePath(b: number, k: number, pd: number) {
  const pts: string[] = [];
  for (let d = 0; d <= 360; d += 3) {
    pts.push(`${d === 0 ? "M" : "L"} ${X(d).toFixed(1)} ${Y(fitted(d, b, k, pd)).toFixed(1)}`);
  }
  return pts.join(" ");
}

/* The fit can be moved, but only inside a window where the curve still fits
   on the axis: with these limits the trough never dips below 0 spikes/s and
   the peak never runs off the top, so nothing the viewer does gets clipped. */
const K_MIN = 7;
const K_MAX = CELL.b1;
const B_MIN = 24;
const B_MAX = RATE_MAX - K_MAX - 2;

/** a range input stood on its end — rotation works everywhere, which the
 *  vertical-writing-mode version still does not */
function VSlider({
  label,
  value,
  min,
  max,
  onChange,
  colour,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  colour: string;
}) {
  const H = 128;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="tabular-nums text-[12px] text-white/85">{value.toFixed(0)}</span>
      <div className="relative" style={{ height: H, width: 26 }}>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            width: H,
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%) rotate(-90deg)",
            accentColor: colour,
          }}
        />
      </div>
      <span className="text-[13px] text-white/60">
        <InlineMath math={label} />
      </span>
    </div>
  );
}

/** theta0 is an angle, so it gets a dial rather than a bar with two ends */
function Dial({ value, onChange }: { value: number; onChange: (deg: number) => void }) {
  const S = 112;
  const O = S / 2;
  const R = S * 0.34;
  const ref = useRef<SVGSVGElement>(null);

  const grab = (e: React.PointerEvent) => {
    const set = (cx: number, cy: number) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const x = ((cx - r.left) / r.width) * S - O;
      const y = ((cy - r.top) / r.height) * S - O;
      const deg = (((-Math.atan2(y, x) * 180) / Math.PI) % 360 + 360) % 360;
      onChange(Math.round(deg));
    };
    set(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => set(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const hx = O + R * Math.cos(rad(value));
  const hy = O - R * Math.sin(rad(value));

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        ref={ref}
        viewBox={`0 0 ${S} ${S}`}
        style={{ width: S, cursor: "pointer", touchAction: "none" }}
        fill="none"
        onPointerDown={grab}
      >
        <circle cx={O} cy={O} r={R} stroke="rgba(255,255,255,0.18)" strokeWidth="7" />
        <line x1={O} y1={O} x2={hx} y2={hy} stroke={DATA} strokeWidth="2" />
        <circle cx={hx} cy={hy} r="8" fill={DATA} />
        <text
          x={O}
          y={O + 5}
          textAnchor="middle"
          fontSize="15"
          fill="rgba(255,255,255,0.85)"
          className="tabular-nums"
        >
          {Math.round(value)}°
        </text>
      </svg>
      <span className="text-[13px] text-white/60">
        <InlineMath math={String.raw`\theta_0`} />
      </span>
    </div>
  );
}

export function RecordScene({ phase }: { phase: "record" | "fit" }) {
  const fit = phase === "fit";
  const { T, instant } = useTiming();

  const arenaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const somaRef = useRef<SVGCircleElement>(null);
  const cursorRef = useRef<SVGGElement>(null);
  const arrowRef = useRef<SVGGElement>(null);

  const samples = useRef<Sample[]>([]);
  const bins = useRef<number[]>(new Array(BINS).fill(0));
  /** recent cursor positions, in units of half the arena */
  const trail = useRef<{ t: number; x: number; y: number }[]>([]);

  const [filled, setFilled] = useState<number[]>(() => new Array(BINS).fill(0));
  const [live, setLive] = useState<{ deg: number; rate: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState(false);

  /** the axon, and the spikes travelling down it */
  const axonRef = useRef<SVGPathElement>(null);
  const spikeRefs = useRef<(SVGCircleElement | null)[]>([]);
  const spikes = useRef<number[]>([]);

  /** the fit the viewer can push around, on the zoomed-in slide */
  const [b, setB] = useState(CELL.b0);
  const [k, setK] = useState(CELL.b1);
  const [pd, setPd] = useState(CELL.pd);
  const atDefault = b === CELL.b0 && k === CELL.b1 && pd === CELL.pd;

  const binsDone = filled.filter((c) => c >= PER_BIN).length;

  // --- drawing the collected trials -------------------------------------
  /** kept in a ref so the rAF loop paints with the current fit without
   *  being torn down and rebuilt every time a slider moves */
  const fitRef = useRef({ b: CELL.b0, k: CELL.b1, pd: CELL.pd });
  fitRef.current = { b, k, pd };

  const drawAll = (pts: Sample[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(rect.width * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const s = rect.width / VB.w;
    const f = fitRef.current;
    ctx.fillStyle = "rgba(255,154,60,0.4)";
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(
        X(p.deg) * s,
        Y(shownRate(p, f.b, f.k, f.pd)) * s,
        Math.max(1.6, 3 * s),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  };

  /** one more point, without repainting the rest */
  const plotOne = (p: Sample) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const s = canvas.getBoundingClientRect().width / VB.w;
    const f = fitRef.current;
    ctx.fillStyle = "rgba(255,154,60,0.4)";
    ctx.beginPath();
    ctx.arc(
      X(p.deg) * s,
      Y(shownRate(p, f.b, f.k, f.pd)) * s,
      Math.max(1.6, 3 * s),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  };

  // restore a previous session, or stand one in if they skipped ahead
  useEffect(() => {
    if (RECORDING.real && RECORDING.samples.length) {
      samples.current = [...RECORDING.samples];
      const counts = new Array(BINS).fill(0);
      for (const s of samples.current) counts[Math.floor(s.deg / (360 / BINS)) % BINS]++;
      bins.current = counts;
      setFilled(counts);
      setDone(counts.every((c) => c >= PER_BIN));
    }
  }, []);

  // the canvas follows the box, which changes size when the plot zooms in
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paint = () => drawAll(fit ? ensureSamples() : samples.current);
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(canvas);
    return () => ro.disconnect();
    // b/k/pd are in the list so that moving a slider redraws the cloud
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit, b, k, pd]);

  // --- the recording loop ------------------------------------------------
  useEffect(() => {
    if (fit) return;
    let frame = 0;
    let sinceSample = 0;
    let sinceReadout = 0;
    // repainting the coverage ring costs far more than taking a sample,
    // so the two are decoupled
    let sinceCoverage = 0;
    let dirty = false;
    let last = performance.now();
    let glow = 0;
    let spikeAcc = 0;
    let wasMoving = false;

    const tick = (now: number) => {
      const dt = now - last;
      last = now;

      const tr = trail.current;
      while (tr.length && now - tr[0].t > TRAIL_MS) tr.shift();

      let heading: number | null = null;
      if (tr.length >= 2) {
        const a = tr[0];
        const z = tr[tr.length - 1];
        const dx = z.x - a.x;
        const dy = z.y - a.y;
        const travel = Math.hypot(dx, dy);
        if (travel > MIN_TRAVEL) {
          // screen y grows downward; flip it so 90° is up
          heading = ((((Math.atan2(-dy, dx) * 180) / Math.PI) % 360) + 360) % 360;
        }
      }

      if ((heading !== null) !== wasMoving) {
        wasMoving = heading !== null;
        setMoving(wasMoving);
      }

      let target = 0;
      if (heading !== null) {
        target = Math.max(0, meanRate(heading)) / RATE_MAX;

        sinceReadout += dt;
        sinceSample += dt;
        sinceCoverage += dt;

        // the readout keeps ticking over even once the session is complete
        if (sinceReadout >= 70) {
          sinceReadout = 0;
          setLive({ deg: heading, rate: noisyRate(heading) });
        }

        const bin = Math.floor(heading / (360 / BINS)) % BINS;
        if (sinceSample >= SAMPLE_MS && bins.current[bin] < BIN_CAP) {
          sinceSample = 0;
          const s = { deg: heading, rate: noisyRate(heading) };
          samples.current.push(s);
          bins.current[bin]++;
          plotOne(s);
          dirty = true;
          if (bins.current.every((c) => c >= PER_BIN)) {
            RECORDING.samples = [...samples.current];
            RECORDING.real = true;
            setDone(true);
          }
        }

        // the arrow says *which way*, nothing more: its length used to track
        // speed, which only made it twitch
        arrowRef.current?.setAttribute("transform", `rotate(${-heading})`);
      }
      if (arrowRef.current) arrowRef.current.style.opacity = heading === null ? "0" : "1";

      if (dirty && sinceCoverage >= 140) {
        sinceCoverage = 0;
        dirty = false;
        setFilled([...bins.current]);
      }

      glow += (target - glow) * Math.min(1, dt / 90);
      if (somaRef.current) {
        somaRef.current.setAttribute("fill-opacity", (0.08 + glow * 0.78).toFixed(3));
        somaRef.current.setAttribute("r", (26 + glow * 11).toFixed(2));
      }

      // every spike the cell fires runs the length of the axon
      const flight = spikes.current;
      for (let i = flight.length - 1; i >= 0; i--) {
        flight[i] += dt / 1000 / SPIKE_FLIGHT;
        if (flight[i] >= 1) flight.splice(i, 1);
      }
      spikeAcc += (dt / 1000) * (0.6 + glow * SPIKE_RATE);
      while (spikeAcc >= 1) {
        spikeAcc -= 1;
        if (flight.length < SPIKES.length) flight.push(0);
      }
      const axon = axonRef.current;
      if (axon) {
        const len = axon.getTotalLength();
        for (const i of SPIKES) {
          const dot = spikeRefs.current[i];
          if (!dot) continue;
          const t = flight[i];
          if (t === undefined) {
            dot.setAttribute("opacity", "0");
            continue;
          }
          const pt = axon.getPointAtLength(t * len);
          dot.setAttribute("cx", pt.x.toFixed(1));
          dot.setAttribute("cy", pt.y.toFixed(1));
          // fade in and out so it reads as a travelling pulse, not a bead
          dot.setAttribute("opacity", (0.95 * Math.sin(Math.PI * t) ** 0.4).toFixed(3));
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [fit]);

  const onPointerMove = (e: React.PointerEvent) => {
    const arena = arenaRef.current;
    if (!arena) return;
    const r = arena.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    trail.current.push({ t: performance.now(), x, y });
    if (cursorRef.current) {
      cursorRef.current.setAttribute("transform", `translate(${x * 100} ${y * 100})`);
      cursorRef.current.style.opacity = "1";
    }
  };

  const onPointerLeave = () => {
    trail.current.length = 0;
    if (cursorRef.current) cursorRef.current.style.opacity = "0";
  };

  const step = 360 / BINS;
  const ticks = [0, 90, 180, 270, 360];
  const rates = [0, 10, 20, 30, 40, 50];

  // the zoom: the plot keeps its contents and simply grows into the space the
  // rest of the slide gives up
  const glide = instant
    ? { duration: 0 }
    : { duration: 1, ease: [0.2, 0.7, 0.3, 1] as [number, number, number, number] };

  return (
    <div className="flex h-full w-full items-center justify-center gap-5 px-6 pb-8 md:gap-9 md:px-9">
      {/* ------------- the cell, its readout, and the graph ------------- */}
      <div
        className="flex flex-1 flex-col"
        style={{ maxWidth: fit ? 1340 : 520, transition: "max-width 0s" }}
      >
        {/* the line above the plot, swapped without moving anything */}
        <div className="relative" style={{ height: fit ? "clamp(62px, 10dvh, 96px)" : "clamp(54px, 9dvh, 84px)" }}>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: fit ? 0 : 1, y: 0 }}
            transition={fit ? { duration: 0.5 } : T(0.4, 1.2)}
            className="font-serif-display absolute inset-x-0 top-0 text-[16px] font-light leading-[1.45] text-white/85 md:text-[21px]"
          >
            Let's now record how a single neuron fires for different cursor movement
            directions.
          </motion.p>
          <motion.p
            initial={false}
            animate={{ opacity: fit ? 1 : 0 }}
            transition={instant ? { duration: 0 } : { duration: 1, delay: fit ? 1.3 : 0 }}
            className="font-serif-display absolute inset-x-0 top-0 text-center text-[18px] font-light leading-[1.4] text-white/90 md:text-[24px]"
          >
            Here is the remarkable finding: the neuron's firing rate roughly follows a{" "}
            <em className="font-semibold italic text-white">cosine wave</em>, based on the
            direction of intended cursor movement.
          </motion.p>
        </div>

        {/* the cell itself, and what it is doing right now */}
        <motion.div
          layout
          initial={{ opacity: 0 }}
          animate={{ opacity: fit ? 0 : 1 }}
          transition={fit ? glide : T(1.1, 1.1)}
          className="flex items-center gap-5 overflow-hidden"
          style={{ height: fit ? 0 : 108, marginBottom: fit ? 0 : 12 }}
        >
          <svg viewBox="0 0 236 134" className="h-[100px] w-[176px] shrink-0" fill="none">
            <g transform="translate(72 67)">
              <path
                d="M -27 -21 L -50 -40 M -50 -40 L -62 -49 M -50 -40 L -61 -30
                   M -29 0 L -57 0 M -57 0 L -70 -9 M -57 0 L -70 9
                   M -27 21 L -50 40 M -50 40 L -61 49 M -50 40 L -62 32"
                stroke={INK}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                ref={axonRef}
                d="M 26 0 C 60 -11, 100 15, 138 2"
                stroke={INK}
                strokeWidth="6"
                strokeDasharray="17 8"
              />
              {/* spikes on their way down the axon, as fast as the cell fires */}
              {SPIKES.map((i) => (
                <circle
                  key={i}
                  ref={(el) => {
                    spikeRefs.current[i] = el;
                  }}
                  r="5.5"
                  fill={SKY}
                  opacity="0"
                />
              ))}
              <path
                d="M 138 2 L 155 -11 M 138 2 L 158 3 M 138 2 L 153 17"
                stroke={INK}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="0" cy="0" r="26" stroke={INK} strokeWidth="2.6" fill="#000" />
              <circle ref={somaRef} cx="0" cy="0" r="26" fill={SKY} fillOpacity="0.08" />
            </g>
          </svg>

          <div
            className="text-[12px] leading-[1.8] md:text-[13.5px]"
            style={{ opacity: moving ? 1 : 0.45, transition: "opacity 220ms" }}
          >
            <div className="text-white/45">
              movement direction{" "}
              <span className="tabular-nums text-white/85">
                {live ? `${Math.round(live.deg)}°` : "—"}
              </span>
            </div>
            <div className="text-white/45">
              firing rate{" "}
              <span className="tabular-nums" style={{ color: DATA }}>
                {live ? `${live.rate.toFixed(1)} spikes/s` : "—"}
              </span>
            </div>
          </div>
        </motion.div>

        {/* The graph and everything measured against it live in one column, so
            the equation underneath lines up with the plot's right-hand edge.
            The sliders sit outside that column. */}
        <div className="flex w-full items-start justify-center gap-5 md:gap-7">
        <div
          style={{
            width: fit
              ? `min(1060px, 100%, calc(46dvh * ${VB.w / VB.h}))`
              : `min(520px, 100%, calc(26dvh * ${VB.w / VB.h}))`,
          }}
        >
        <motion.div
          layout
          transition={glide}
          className="relative"
          // width, not max-height: the SVG letterboxes and the canvas does not,
          // so the box has to hold the plot's aspect exactly or the two drift
          style={{ width: "100%", aspectRatio: `${VB.w} / ${VB.h}` }}
        >
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          <svg
            viewBox={`0 0 ${VB.w} ${VB.h}`}
            className="absolute inset-0 h-full w-full"
            fill="none"
          >
            <path
              d={`M ${PAD.left} ${PAD.top} L ${PAD.left} ${VB.h - PAD.bottom} L ${
                VB.w - PAD.right
              } ${VB.h - PAD.bottom}`}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.4"
            />
            {ticks.map((d) => (
              <g key={d}>
                <line
                  x1={X(d)}
                  y1={PAD.top}
                  x2={X(d)}
                  y2={VB.h - PAD.bottom}
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="1"
                />
                <text
                  x={X(d)}
                  y={VB.h - PAD.bottom + 26}
                  textAnchor="middle"
                  fontSize="19"
                  fill="rgba(255,255,255,0.5)"
                >
                  {d}°
                </text>
              </g>
            ))}
            {rates.map((r) => (
              <text
                key={r}
                x={PAD.left - 12}
                y={Y(r) + 6}
                textAnchor="end"
                fontSize="18"
                fill="rgba(255,255,255,0.45)"
              >
                {r}
              </text>
            ))}
            <text
              x={(PAD.left + VB.w - PAD.right) / 2}
              y={VB.h - 8}
              textAnchor="middle"
              fontSize="30"
              fill="rgba(255,255,255,0.6)"
            >
              movement direction θ
            </text>
            <text
              x={28}
              y={(VB.h - PAD.bottom + PAD.top) / 2}
              textAnchor="middle"
              fontSize="30"
              fill="rgba(255,255,255,0.6)"
              transform={`rotate(-90 28 ${(VB.h - PAD.bottom + PAD.top) / 2})`}
            >
              firing rate (spikes/s)
            </text>

            {fit && (
              <>
                <motion.line
                  x1={PAD.left}
                  y1={Y(b)}
                  x2={VB.w - PAD.right}
                  y2={Y(b)}
                  stroke="rgba(255,255,255,0.26)"
                  strokeWidth="1.2"
                  strokeDasharray="6 7"
                  initial={instant ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={T(2.9, 0.8)}
                />
                <motion.path
                  d={curvePath(b, k, pd)}
                  stroke={DATA}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  initial={instant ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={
                    instant
                      ? { duration: 0 }
                      : {
                          pathLength: { delay: 1.5, duration: 2.1, ease: "easeInOut" },
                          opacity: { delay: 1.5, duration: 0.3 },
                        }
                  }
                />
                <motion.g
                  initial={instant ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={T(3.7, 0.9)}
                >
                  <line
                    x1={X(pd)}
                    y1={Y(b + k)}
                    x2={X(pd)}
                    y2={VB.h - PAD.bottom}
                    stroke="rgba(255,255,255,0.55)"
                    strokeWidth="1.3"
                    strokeDasharray="5 5"
                  />
                  <circle cx={X(pd)} cy={Y(b + k)} r="6" fill={DATA} />
                  <text
                    x={X(pd) + (pd > 280 ? -14 : 14)}
                    y={Y(b + k) - 12}
                    textAnchor={pd > 280 ? "end" : "start"}
                    fontSize="21"
                    fill="#fff"
                    fontWeight="600"
                  >
                    preferred direction — {Math.round(pd)}°
                  </text>
                </motion.g>
              </>
            )}
          </svg>
        </motion.div>

        {/* what the curve means, once it has been drawn */}
        {fit && (
          <motion.div
            initial={instant ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={T(4.2, 1.1)}
            className="mt-5 flex w-full flex-col items-center gap-4 md:flex-row md:items-start md:justify-between md:gap-8"
          >
            <p className="max-w-[360px] text-center text-[13.5px] leading-[1.6] text-white/65 md:text-left md:text-[16px]">
              The neuron has a direction it likes best — its{" "}
              <em className="font-semibold not-italic text-white">preferred direction</em>. It
              fires most rapidly when the movement is in this direction. It never ceases to fire
              completely, but simply fires less when the movement direction points away from the
              cell's preferred direction.
            </p>
            <div className="shrink-0 text-center md:text-right">
              <div className="text-[19px] text-white md:text-[25px]">
                <InlineMath math={String.raw`d(\theta) \;=\; b \;+\; k\cos(\theta - \theta_0)`} />
              </div>
              <p className="mt-2.5 text-[12.5px] leading-[1.75] text-white/50 md:text-[14px]">
                <InlineMath math={String.raw`d`} /> firing rate ·{" "}
                <InlineMath math={String.raw`\theta`} /> direction ·{" "}
                <InlineMath math={String.raw`\theta_0`} /> preferred direction
                <br />
                <InlineMath math={String.raw`b`} /> baseline ·{" "}
                <InlineMath math={String.raw`k`} /> modulation depth
              </p>
            </div>
          </motion.div>
        )}
        </div>

        {/* ------------- the fit, in the viewer's hands ------------- */}
        {fit && (
          <motion.div
            initial={instant ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={T(5, 1)}
            className="shrink-0 pt-2"
          >
            <p className="mb-3 text-center text-[10.5px] tracking-[0.16em] text-white/40">
              MOVE THE FIT
            </p>
            <div className="flex justify-center gap-3">
              <VSlider label={String.raw`k`} value={k} min={K_MIN} max={K_MAX} onChange={setK} colour={DATA} />
              <VSlider label={String.raw`b`} value={b} min={B_MIN} max={B_MAX} onChange={setB} colour={SKY} />
            </div>
            <div className="mt-3">
              <Dial value={pd} onChange={setPd} />
            </div>
            <button
              type="button"
              onClick={() => {
                setB(CELL.b0);
                setK(CELL.b1);
                setPd(CELL.pd);
              }}
              disabled={atDefault}
              className="mt-3 w-full rounded-full border border-white/20 px-3 py-1 text-[10.5px] tracking-[0.14em] text-white/60 transition hover:border-white/45 hover:text-white disabled:opacity-25"
            >
              BEST FIT
            </button>
          </motion.div>
        )}
        </div>

        {/* coverage, while recording */}
        <motion.div
          layout
          animate={{ opacity: fit ? 0 : 1 }}
          transition={fit ? glide : { duration: 0.4 }}
          className="overflow-hidden"
          style={{ height: fit ? 0 : 40, marginTop: fit ? 0 : 12 }}
        >
          <div className="flex gap-[2px]">
            {filled.map((c, i) => (
              <div
                key={i}
                className="h-[4px] flex-1 rounded-full"
                style={{ background: DATA, opacity: 0.12 + 0.88 * Math.min(1, c / PER_BIN) }}
              />
            ))}
          </div>
          <p className="mt-2 text-[11px] tracking-[0.12em] text-white/45 md:text-[12px]">
            {done ? (
              <span style={{ color: DATA }}>
                EVERY DIRECTION COVERED — {samples.current.length} TRIALS RECORDED
              </span>
            ) : (
              `${binsDone} / ${BINS} DIRECTIONS COVERED`
            )}
          </p>
        </motion.div>

      </div>

      {/* ------------- the arena the cursor sweeps ------------- */}
      <motion.div
        layout
        initial={{ opacity: 0 }}
        animate={{ opacity: fit ? 0 : 1 }}
        transition={fit ? glide : T(0.9, 1.2)}
        className="shrink-0 overflow-hidden"
        style={{
          width: fit ? 0 : "min(60dvh, 42%)",
          pointerEvents: fit ? "none" : "auto",
        }}
      >
        <div
          ref={arenaRef}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="relative aspect-square w-full rounded-lg"
          style={{ border: "1px solid rgba(255,255,255,0.16)", cursor: "crosshair" }}
        >
          <svg viewBox="-100 -100 200 200" className="h-full w-full" fill="none">
            {/* how well each direction is covered, read off around the rim */}
            {filled.map((c, i) => {
              const r = 92;
              const a0 = (-(i * step + 1.2) * Math.PI) / 180;
              const a1 = (-(i * step + step - 1.2) * Math.PI) / 180;
              return (
                <path
                  key={i}
                  d={`M ${(Math.cos(a0) * r).toFixed(2)} ${(Math.sin(a0) * r).toFixed(2)} A ${r} ${r} 0 0 0 ${(
                    Math.cos(a1) * r
                  ).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}`}
                  stroke={c >= PER_BIN ? DATA : "#ffffff"}
                  strokeOpacity={c >= PER_BIN ? 0.95 : 0.1 + 0.45 * (c / PER_BIN)}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              );
            })}

            {/* where the cursor is heading — the quantity the cell responds to */}
            <g ref={arrowRef} style={{ opacity: 0, transition: "opacity 140ms" }}>
              <line
                x1="8"
                y1="0"
                x2="58"
                y2="0"
                stroke={DATA}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path d="M 0 -6 L 12 0 L 0 6 Z" fill={DATA} transform="translate(57 0)" />
            </g>

            <circle cx="0" cy="0" r="3.4" fill="rgba(255,255,255,0.85)" />
            <g ref={cursorRef} style={{ opacity: 0 }}>
              <circle cx="0" cy="0" r="6" stroke="rgba(255,255,255,0.6)" strokeWidth="1.4" />
            </g>
          </svg>
        </div>
        <p className="mt-2.5 text-center text-[10.5px] leading-[1.6] tracking-[0.14em] text-white/35 md:text-[11.5px]">
          THE ARROW IS THE DIRECTION YOU ARE MOVING
          <br />
          SWEEP UNTIL THE WHOLE RIM IS LIT
        </p>
      </motion.div>

      {(fit || done) && (
        <motion.div
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={instant ? { duration: 0 } : { duration: 1, delay: fit ? 5.2 : 0 }}
          className="absolute bottom-3 left-0 right-0 flex justify-center"
        >
          <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
            [press SPACE to continue]
          </span>
        </motion.div>
      )}
    </div>
  );
}
