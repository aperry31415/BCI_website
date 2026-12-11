import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useTiming } from "./instant";
import {
  makeStablePopulation,
  populationVector,
  tuningResponse,
  vecAngle,
  type Neuron,
} from "../lib/neuro";

const SKY = "#6cc5ff";
const DATA = "#ff9a3c";
const INK = "#15161a";
const LINE = "rgba(255,255,255,0.8)";
const PRED = "#e0443a";

const MAX_N = 60;
const POOL = makeStablePopulation(MAX_N, 7);

/* How noisy a spike count is.
   Modulation depth here runs 12-22 spikes/s, so a standard deviation of
   REF_NOISE on every bin's rate is roughly "as much noise as signal". The
   slider is that ratio: snr = 1 means the two are comparable, and the
   decoded direction wanders the way a real one does. */
const REF_NOISE = 17;
const SNR_MIN = 0.1;
const SNR_MAX = 1;

/** a real decoder works in bins, not continuously */
const BIN_MS = 50;
/** travel in a bin, as a fraction of the board, below which nothing is decoded */
const MIN_TRAVEL = 0.004;


/* ---------------------------------------------------------------- staging
   The slide is one fixed coordinate space: a thought bubble rising off a
   head with an array in it, and an arrow across to a monitor. The two boards
   are real canvases laid over that drawing, so their boxes are given as
   percentages of the very same space and stay put at any size. */
const VB = { w: 1280, h: 640 };

const BOARD = 340;
const BOARD_A = { x: 96, y: 66 };
const BOARD_B = { x: 548, y: 66 };

/** the monitor's bezel, 38 units proud of the screen on every side */
const BEZEL = { x: BOARD_B.x - 38, y: BOARD_A.y - 38, s: BOARD + 76 };

/** where the clock of votes sits */
const CK = { x: 1128, y: 186, r: 96 };

const pct = (v: number, total: number) => `${((v / total) * 100).toFixed(3)}%`;
const boardBox = (b: { x: number; y: number }) => ({
  left: pct(b.x, VB.w),
  top: pct(b.y, VB.h),
  width: pct(BOARD, VB.w),
  height: pct(BOARD, VB.h),
});

/** lobe centres walked clockwise round an inset rectangle */
function lobeCentres(x0: number, y0: number, x1: number, y1: number, step: number) {
  const pts: { x: number; y: number }[] = [];
  for (let x = x0; x < x1; x += step) pts.push({ x, y: y0 });
  for (let y = y0; y < y1; y += step) pts.push({ x: x1, y });
  for (let x = x1; x > x0; x -= step) pts.push({ x, y: y1 });
  for (let y = y1; y > y0; y -= step) pts.push({ x: x0, y });
  return pts;
}

/**
 * The outline of a union of overlapping circles: between each neighbouring
 * pair take the outer intersection point, then join those points with arcs
 * that ride the circles. Drawing the circles themselves would leave all the
 * internal lines showing.
 */
function cloudPath(centres: { x: number; y: number }[], r: number) {
  const n = centres.length;
  const cx = centres.reduce((t, p) => t + p.x, 0) / n;
  const cy = centres.reduce((t, p) => t + p.y, 0) / n;
  const joints = centres.map((a, i) => {
    const b = centres[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const h = Math.sqrt(Math.max(0, r * r - (d / 2) ** 2));
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const p1 = { x: mx - (dy / d) * h, y: my + (dx / d) * h };
    const p2 = { x: mx + (dy / d) * h, y: my - (dx / d) * h };
    return Math.hypot(p1.x - cx, p1.y - cy) > Math.hypot(p2.x - cx, p2.y - cy) ? p1 : p2;
  });
  const at = (p: { x: number; y: number }) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  let d = `M ${at(joints[n - 1])}`;
  for (const j of joints) d += ` A ${r} ${r} 0 0 1 ${at(j)}`;
  return `${d} Z`;
}

const LOBE = 54;
const CLOUD = cloudPath(
  lobeCentres(BOARD_A.x - 12, BOARD_A.y - 12, BOARD_A.x + BOARD + 12, BOARD_A.y + BOARD + 12, 70),
  LOBE,
);

/** The head, in profile, facing the screen it is driving. Drawn in its own
 *  200-unit box — skull, brow, nose, lips, chin, jaw and a little neck — and
 *  then set down at the scale the staging wants, so the profile itself stays
 *  easy to edit. */
const HEAD = `M 92 8
  C 130 10, 156 30, 160 58
  L 158 70
  L 171 93
  L 177 99
  C 172 103, 166 103, 160 104
  C 165 109, 165 113, 158 116
  C 164 120, 162 127, 153 130
  C 160 137, 154 149, 139 153
  C 125 161, 110 161, 100 157
  C 103 171, 106 183, 116 199
  L 40 199
  C 48 184, 52 169, 55 156
  C 31 147, 12 118, 12 82
  C 12 40, 50 8, 92 8 Z`;

/** the ear, and the eye */
const EAR = "M 66 90 C 85 91, 87 112, 70 115";

const HEAD_AT = "translate(0 500) scale(0.62)";

/** the thought rising off the back of the crown into the bubble */
const TRAIL = [
  { x: 60, y: 496, r: 3.5 },
  { x: 67, y: 486, r: 6 },
  { x: 77, y: 473, r: 9 },
];

/** the signal, leaving the array itself and running to the computer */
const WIRE = "M 86 512 C 200 530, 330 524, 500 456";

type Pt = { x: number; y: number };

function gauss() {
  const u = Math.random() || 1e-9;
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

/** fire the population for a movement direction, then read the vote back */
function decode(cells: Neuron[], theta: number, noise: number) {
  const rates = cells.map((c) => Math.max(0, tuningResponse(theta, c) + gauss() * noise));
  return { rates, phi: vecAngle(populationVector(cells, rates)) };
}

/** rough angular spread of the decode, in degrees — the 1/sqrt(N) law again */
function spreadDeg(n: number, noise: number) {
  return (Math.atan((noise / REF_NOISE) * Math.sqrt(2 / n)) * 180) / Math.PI;
}

export function DecodeScene() {
  const { T } = useTiming();
  const [n, setN] = useState(24);
  const nRef = useRef(n);
  nRef.current = n;
  const [snr, setSnr] = useState(0.7);
  const noiseRef = useRef(REF_NOISE);
  noiseRef.current = REF_NOISE / snr;

  const boardRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const predRef = useRef<HTMLCanvasElement>(null);

  /** finished strokes, in board fractions, so a resize can replay them */
  const strokes = useRef<{ real: Pt[]; pred: Pt[] }[]>([]);
  const live = useRef<{ real: Pt[]; pred: Pt[] } | null>(null);
  const pending = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sinceBin = useRef(0);
  const lastAt = useRef(0);

  const [view, setView] = useState<{ theta: number; phi: number; rates: number[] } | null>(null);
  const viewDue = useRef(0);

  // --- painting -----------------------------------------------------------
  const paint = () => {
    for (const [canvas, key, colour, width] of [
      [inkRef.current, "real", INK, 2.6],
      [predRef.current, "pred", PRED, 2.6],
    ] as const) {
      if (!canvas) continue;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(rect.width * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#f4f2ee";
      ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const all = live.current ? [...strokes.current, live.current] : strokes.current;
      for (const s of all) {
        const pts = s[key];
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x * rect.width, pts[0].y * rect.height);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * rect.width, pts[i].y * rect.height);
        ctx.stroke();
      }
    }
  };

  useEffect(() => {
    paint();
    const ro = new ResizeObserver(paint);
    if (inkRef.current) ro.observe(inkRef.current);
    return () => ro.disconnect();
  }, []);

  // --- the loop that turns movement into spikes and back again ------------
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      sinceBin.current += dt;

      // the pen is lifted if the cursor has not moved for a moment
      if (live.current && now - lastAt.current > 420) {
        strokes.current.push(live.current);
        live.current = null;
      }

      if (sinceBin.current >= BIN_MS) {
        sinceBin.current = 0;
        const p = pending.current;
        const travel = Math.hypot(p.x, p.y);
        if (travel > MIN_TRAVEL && live.current) {
          const theta = Math.atan2(-p.y, p.x);
          const cells = POOL.slice(0, nRef.current);
          const { rates, phi } = decode(cells, theta, noiseRef.current);

          const s = live.current;
          const tip = s.pred[s.pred.length - 1];
          s.pred.push({
            x: Math.min(0.985, Math.max(0.015, tip.x + travel * Math.cos(phi))),
            y: Math.min(0.985, Math.max(0.015, tip.y - travel * Math.sin(phi))),
          });

          if (now >= viewDue.current) {
            viewDue.current = now + 70;
            setView({ theta, phi, rates });
          }
        }
        pending.current = { x: 0, y: 0 };
      }

      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // the clock only refreshes on a decode bin, so moving a slider while the pen
  // is up used to leave the extra neurons out of the picture entirely
  useEffect(() => {
    setView((v) =>
      v ? { ...v, ...decode(POOL.slice(0, n), v.theta, REF_NOISE / snr) } : v,
    );
  }, [n, snr]);

  const onMove = (e: React.PointerEvent) => {
    const box = boardRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    lastAt.current = performance.now();
    if (!live.current) {
      // a new stroke: both pens start from the same place, so the two boards
      // can be read against each other
      live.current = { real: [{ x, y }], pred: [{ x, y }] };
      return;
    }
    const prev = live.current.real[live.current.real.length - 1];
    pending.current = { x: pending.current.x + (x - prev.x), y: pending.current.y + (y - prev.y) };
    live.current.real.push({ x, y });
  };

  const onLeave = () => {
    if (live.current) {
      strokes.current.push(live.current);
      live.current = null;
    }
  };

  const clear = () => {
    strokes.current = [];
    live.current = null;
    paint();
  };

  const cells = POOL.slice(0, n);
  const tip = (a: number, r: number) => ({
    x: CK.x + r * Math.cos(a),
    y: CK.y - r * Math.sin(a),
  });

  const board =
    "keep-colour absolute overflow-hidden rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.35)]";

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-5 pb-8 md:px-7">
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(0.3, 1.1)}
        className="font-serif-display max-w-[980px] text-center text-[15px] font-light leading-[1.5] text-white/85 md:text-[21px]"
      >
        Draw on the left board. This represents your{" "}
        <em className="font-normal italic text-white">imagined</em> cursor movements.
        <br />
        The drawing on the right is produced from the predicted cursor movements, from the brain
        signals alone.
      </motion.p>

      {/* ---------------- the staged scene ---------------- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(0.9, 1.2)}
        className="relative mt-2"
        style={{
          width: `min(1420px, 100%, calc(76dvh * ${VB.w / VB.h}))`,
          aspectRatio: `${VB.w} / ${VB.h}`,
        }}
      >
        <svg
          viewBox={`0 0 ${VB.w} ${VB.h}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          {/* the head, with the array still in it */}
          <g transform={HEAD_AT}>
            <path d={HEAD} stroke={LINE} strokeWidth="4.3" strokeLinejoin="round" fill="#000" />
            <path d={EAR} stroke={LINE} strokeWidth="3.4" strokeLinecap="round" fill="none" />
            <circle cx="138" cy="74" r="5" fill={LINE} />
            {/* the implant on the crown, over the strip they chose earlier */}
            <g transform="translate(116 12) rotate(14)">
              <rect
                x="-24"
                y="-9"
                width="48"
                height="16"
                rx="3"
                fill="#000"
                stroke={LINE}
                strokeWidth="3.4"
              />
              {[-16, -8, 0, 8, 16].map((x) => (
                <circle key={x} cx={x} cy={-1} r="2.6" fill={SKY} />
              ))}
            </g>
          </g>

          {/* what they are picturing, rising into the bubble */}
          {TRAIL.map((c) => (
            <circle
              key={c.r}
              cx={c.x}
              cy={c.y}
              r={c.r}
              stroke={LINE}
              strokeWidth="2.4"
              fill="#000"
            />
          ))}
          <path d={CLOUD} stroke={LINE} strokeWidth="2.8" fill="#000" />

          {/* the signal on its way out */}
          <path d={WIRE} stroke={SKY} strokeWidth="2.6" strokeLinecap="round" strokeOpacity="0.75" />
          <path
            d="M 0 -9 L 18 0 L 0 9 Z"
            fill={SKY}
            fillOpacity="0.75"
            transform="translate(500 456) rotate(-21)"
          />

          {/* the monitor */}
          <rect
            x={BEZEL.x}
            y={BEZEL.y}
            width={BEZEL.s}
            height={BEZEL.s}
            rx="12"
            fill="#000"
            stroke={LINE}
            strokeWidth="3.2"
          />
          <path d="M 698 444 L 688 482 M 738 444 L 748 482" stroke={LINE} strokeWidth="3.2" />
          <rect
            x="650"
            y="482"
            width="136"
            height="14"
            rx="7"
            fill="#000"
            stroke={LINE}
            strokeWidth="2.8"
          />

          {/* the votes, as they happen */}
          <circle cx={CK.x} cy={CK.y} r={CK.r} stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />
          {view &&
            cells.map((cell, i) => {
              // the slider can add cells between two decode bins, and those
              // have no rate in this frame's vote yet
              if (view.rates[i] === undefined) return null;
              const w = (view.rates[i] - cell.b0) / cell.b1;
              const e = tip(cell.pd, w * CK.r * 0.56);
              return (
                <line
                  key={cell.id}
                  x1={CK.x}
                  y1={CK.y}
                  x2={e.x}
                  y2={e.y}
                  stroke="#fff"
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                />
              );
            })}
          {view && (
            <>
              <line
                x1={CK.x}
                y1={CK.y}
                x2={tip(view.theta, CK.r).x}
                y2={tip(view.theta, CK.r).y}
                stroke={DATA}
                strokeWidth="2.4"
                strokeDasharray="7 6"
              />
              <line
                x1={CK.x}
                y1={CK.y}
                x2={tip(view.phi, CK.r).x}
                y2={tip(view.phi, CK.r).y}
                stroke={SKY}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </>
          )}
          <circle cx={CK.x} cy={CK.y} r="3.6" fill="rgba(255,255,255,0.8)" />

          {/* captions, placed in the same space so they never drift */}
          <text
            x={BOARD_A.x + BOARD / 2}
            y="556"
            textAnchor="middle"
            fontSize="18"
            letterSpacing="2.6"
            fill="rgba(255,255,255,0.55)"
          >
            WHAT YOU IMAGINE
          </text>
          <text
            x={BOARD_B.x + BOARD / 2 - 14}
            y="556"
            textAnchor="middle"
            fontSize="15"
            letterSpacing="1.9"
            fill={PRED}
          >
            PREDICTED FROM NEURONAL SIGNALS ALONE
          </text>
          <text x={CK.x} y={CK.y + CK.r + 42} textAnchor="middle" fontSize="15" fill={DATA}>
            your imagined movement direction
          </text>
          <text x={CK.x} y={CK.y + CK.r + 65} textAnchor="middle" fontSize="15" fill={SKY}>
            predicted movement direction
          </text>
        </svg>

        {/* the board they draw on, inside the thought */}
        <div
          ref={boardRef}
          className={board}
          style={{ ...boardBox(BOARD_A), background: "#f4f2ee", cursor: "crosshair" }}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
        >
          <canvas ref={inkRef} className="absolute inset-0 h-full w-full" />
        </div>

        {/* and the one the population draws, on the screen */}
        <div className={board} style={{ ...boardBox(BOARD_B), background: "#f4f2ee" }}>
          <canvas ref={predRef} className="absolute inset-0 h-full w-full" />
        </div>

        {/* the controls live under the clock, out of the boards' way. They sit
            in the same coordinate space as the drawing, and their type is tied
            to the scene's height so the column scales with it. */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={T(1.6, 1.1)}
          className="absolute"
          style={{
            left: pct(CK.x - 148, VB.w),
            top: pct(398, VB.h),
            width: pct(292, VB.w),
            fontSize: "clamp(8.5px, 1.32vh, 13px)",
          }}
        >
          <label className="block">
            <span className="flex items-baseline justify-between">
              <span className="text-white/55">neurons being recorded</span>
              <span className="tabular-nums text-white/85">{n}</span>
            </span>
            <input
              type="range"
              min={1}
              max={MAX_N}
              value={n}
              onChange={(e) => setN(Number(e.target.value))}
              className="mt-[0.2em] w-full"
              style={{ accentColor: SKY }}
            />
          </label>

          <label className="mt-[0.5em] block">
            <span className="flex items-baseline justify-between">
              <span className="text-white/55">signal-to-noise ratio (SNR)</span>
              <span className="tabular-nums text-white/85">{snr.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={SNR_MIN * 100}
              max={SNR_MAX * 100}
              value={Math.round(snr * 100)}
              onChange={(e) => setSnr(Number(e.target.value) / 100)}
              className="mt-[0.2em] w-full"
              style={{ accentColor: DATA }}
            />
          </label>

          <p className="mt-[0.9em] text-[0.92em] leading-[1.55] text-white/45">
            Measuring neurons always involves some noisiness. The lower our signal-to-noise ratio
            (SNR), the more noise is in our neuron recordings, making it harder to accurately
            predict movement. The more neurons we record though, the better the prediction will
            tend to be — right now each bin lands within about{" "}
            <span className="tabular-nums text-white/75">
              ±{spreadDeg(n, REF_NOISE / snr).toFixed(0)}°
            </span>
            .
          </p>
        </motion.div>

        {/* and the one control that belongs to the boards, under the boards */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={T(1.6, 1.1)}
          className="absolute flex -translate-x-1/2 justify-center"
          style={{
            left: pct(BOARD_A.x + BOARD + (BOARD_B.x - BOARD_A.x - BOARD) / 2, VB.w),
            top: pct(596, VB.h),
            fontSize: "clamp(10px, 1.6vh, 15px)",
          }}
        >
          <button
            type="button"
            onClick={clear}
            className="rounded-full border-[1.5px] border-white/35 px-[1.8em] py-[0.42em] text-[1em] tracking-[0.16em] text-white/85 transition hover:border-white/70 hover:text-white"
          >
            CLEAR
          </button>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(3.2, 1)}
        className="absolute bottom-3 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
