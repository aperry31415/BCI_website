import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { useTiming } from "./instant";
import { handoff } from "./handoff";
import {
  angularErrorDeg,
  gaussian,
  makeStablePopulation,
  mulberry32,
  populationVector,
  tuningResponse,
  vecAngle,
} from "../lib/neuro";

const SKY = "#6cc5ff";
const DATA = "#ff9a3c";

const SIZE = 420;
const C = SIZE / 2;
const R = SIZE * 0.4;
const SPOKE = R * 0.62;

const MAX_N = 100;
/** one pool for the whole slide: the slider takes a prefix of it */
const POOL = makeStablePopulation(MAX_N, 7);

const deg = (rad: number) => ((((rad * 180) / Math.PI) % 360) + 360) % 360;

export function PopulationScene() {
  const { instant, T } = useTiming();
  const [trueTheta, setTrueTheta] = useState(Math.PI / 3);
  const [n, setN] = useState(16);
  const [trial, setTrial] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);

  /* The formula is not re-introduced here: it is the very box the last slide
     ended on, picked up from where it stood and carried across — growing as
     it comes. The two stages share a sceneKey, so nothing fades in between. */
  const sumRef = useRef<HTMLDivElement>(null);
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const ss = useMotionValue(1);
  useLayoutEffect(() => {
    const el = sumRef.current;
    const from = handoff.pBox;
    if (!el || !from || instant) return;
    const r = el.getBoundingClientRect();
    sx.set(from.x - (r.left + r.width / 2));
    sy.set(from.y - (r.top + r.height / 2));
    ss.set(Math.min(1, Math.max(0.35, from.width / r.width)));
    const ease = [0.32, 0.04, 0.2, 1] as [number, number, number, number];
    const runs = [
      animate(sx, 0, { duration: 1.6, delay: 0.35, ease }),
      animate(sy, 0, { duration: 1.6, delay: 0.35, ease }),
      animate(ss, 1, { duration: 1.6, delay: 0.35, ease }),
    ];
    return () => runs.forEach((r) => r.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const neurons = useMemo(() => POOL.slice(0, n), [n]);
  // drawn for the whole pool, so the cells already on screen keep the very
  // same noisy rate when the slider adds one more
  const poolNoise = useMemo(() => {
    const rand = mulberry32(1000 + trial * 37);
    return POOL.map(() => gaussian(rand, 0, 7));
  }, [trial]);
  const noise = poolNoise;

  const rates = neurons.map((cell, i) => Math.max(0, tuningResponse(trueTheta, cell) + noise[i]));

  // A single trial is too noisy to show the trend — one lucky draw with two
  // neurons can beat a hundred. So alongside it, the error this population size
  // gives *typically*, over a few hundred resamples.
  const typical = useMemo(() => {
    const rand = mulberry32(77);
    const TRIALS = 240;
    let sumSq = 0;
    for (let t = 0; t < TRIALS; t++) {
      const theta = rand() * Math.PI * 2;
      const r = neurons.map((cell) =>
        Math.max(0, tuningResponse(theta, cell) + gaussian(rand, 0, 7)),
      );
      const e = angularErrorDeg(vecAngle(populationVector(neurons, r)), theta);
      sumSq += e * e;
    }
    return Math.sqrt(sumSq / TRIALS);
  }, [neurons]);
  const pv = populationVector(neurons, rates);
  const decoded = vecAngle(pv);
  const error = angularErrorDeg(decoded, trueTheta);

  const drag = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const set = (cx: number, cy: number) => {
      const rect = svg.getBoundingClientRect();
      const x = ((cx - rect.left) / rect.width) * SIZE - C;
      const y = ((cy - rect.top) / rect.height) * SIZE - C;
      setTrueTheta(Math.atan2(-y, x));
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

  const tip = (angle: number, radius: number) => ({
    x: C + radius * Math.cos(angle),
    y: C - radius * Math.sin(angle),
  });
  const trueTip = tip(trueTheta, R * 0.98);
  const decodedTip = tip(decoded, R * 0.98);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 pb-10 pt-[62px] md:px-10">
      {/* ---------------- why we are here ---------------- */}
      <motion.p
        initial={instant ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(2.1, 1.2)}
        className="font-serif-display mb-3 max-w-[1120px] text-center text-[18px] font-light leading-[1.4] text-white/90 md:text-[26px]"
      >
        Why is the <em className="font-semibold italic text-white">population vector</em>{" "}
        special? It closely predicts the actual direction of intended movement. Let's visualize
        this!
      </motion.p>

      <div className="flex w-full flex-1 items-center justify-center gap-4 md:gap-7">
      {/* ---------------- the sum, carried over from the last slide ---------------- */}
      <motion.div
        style={{ x: sx, y: sy, scale: ss, marginBottom: "13vh" }}
        className="shrink-0 text-[16px] text-white md:text-[22px]"
      >
        <div ref={sumRef} className="rounded-md border border-white/30 px-[1em] py-[0.1em]">
          <BlockMath
            math={String.raw`\mathbf{P}(\mathbf{M}) \;=\; \sum_{i=1}^{N} \mathbf{N}_i(\mathbf{M})`}
          />
        </div>
      </motion.div>

      {/* ---------------- the wheel ---------------- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(2.1, 1.2)}
        className="shrink-0"
        style={{ width: "min(60dvh, 43%)" }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full touch-none select-none"
          fill="none"
          onPointerDown={drag}
          style={{ cursor: "crosshair" }}
        >
          <circle cx={C} cy={C} r={R} stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
          <circle cx={C} cy={C} r={R * 0.5} stroke="rgba(255,255,255,0.07)" strokeWidth="1" />

          {/* one thin spoke per neuron: its preferred direction, scaled by how
              far its noisy rate sits above or below baseline */}
          {neurons.map((cell, i) => {
            const w = (rates[i] - cell.b0) / cell.b1;
            const end = tip(cell.pd, w * SPOKE);
            return (
              <line
                key={cell.id}
                x1={C}
                y1={C}
                x2={end.x}
                y2={end.y}
                stroke="#ffffff"
                strokeOpacity={0.42}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            );
          })}

          {/* what the person actually intended */}
          <line
            x1={C}
            y1={C}
            x2={trueTip.x}
            y2={trueTip.y}
            stroke={DATA}
            strokeWidth="2.4"
            strokeDasharray="7 6"
            strokeLinecap="round"
          />
          <circle
            cx={trueTip.x}
            cy={trueTip.y}
            r="11"
            fill={DATA}
            stroke="#000"
            strokeWidth="2.5"
            style={{ cursor: "grab" }}
          />

          {/* what the population says */}
          <line
            x1={C}
            y1={C}
            x2={decodedTip.x}
            y2={decodedTip.y}
            stroke={SKY}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx={decodedTip.x} cy={decodedTip.y} r="6.5" fill={SKY} />
          <circle cx={C} cy={C} r="4" fill="rgba(255,255,255,0.85)" />
        </svg>
        <p className="mt-2 text-center text-[11px] tracking-[0.14em] text-white/35 md:text-[12px]">
          DRAG THE ORANGE HANDLE TO CHANGE THE INTENDED DIRECTION
        </p>
      </motion.div>

      {/* ---------------- the controls and the point ---------------- */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(2.5, 1.2)}
        className="flex max-w-[430px] flex-1 flex-col"
      >
        <p className="font-serif-display text-[15px] font-light leading-[1.45] text-white/90 md:text-[20px]">
          Each neuron contributes a (likely noisy) prediction along its own preferred
          direction. Add all the predictions up.
        </p>

        {/* one line per colour, always: letting these wrap made the block
            jump between two and three lines as the angle changed */}
        <div className="mt-4 flex flex-col gap-y-1 text-[12px] text-white/50 md:text-[13.5px]">
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-block h-[2px] w-5" style={{ background: "#ffffff", opacity: 0.45 }} />
            one neuron's vector contribution
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-block h-[2px] w-5" style={{ background: DATA }} />
            intended movement direction <span className="inline-block w-[3.2em] tabular-nums">{Math.round(deg(trueTheta))}°</span>
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-block h-[3px] w-5" style={{ background: SKY }} />
            population vector <span className="inline-block w-[3.2em] tabular-nums">{Math.round(deg(decoded))}°</span>
          </span>
        </div>

        <div className="mt-5">
          <div className="flex items-baseline gap-3">
            <span className="text-[11.5px] tracking-[0.16em] text-white/40">THIS TRIAL</span>
            <span
              className="tabular-nums text-[30px] font-light md:text-[38px]"
              style={{ color: SKY }}
            >
              {error.toFixed(1)}°
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-white/40 md:text-[13px]">
            typical error at {n} neuron{n === 1 ? "" : "s"}:{" "}
            <span className="tabular-nums text-white/70">{typical.toFixed(1)}°</span>
          </p>
        </div>

        <label className="mt-5 block">
          <div className="mb-2 flex justify-between text-[12.5px] text-white/60 md:text-[14px]">
            <span>neurons in the population</span>
            <span className="tabular-nums text-white/85">{n}</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full"
            style={{ accentColor: SKY }}
          />
        </label>

        <button
          type="button"
          onClick={() => setTrial((t) => t + 1)}
          className="mt-5 self-start rounded-full border border-white/20 px-4 py-1.5 text-[12px] tracking-[0.1em] text-white/75 transition hover:border-white/45 hover:text-white md:text-[13px]"
        >
          NEW TRIAL
        </button>

        <p className="mt-5 text-[12.5px] leading-[1.7] text-white/55 md:text-[14.5px]">
          The vector that each individual neuron contributes is often far from the true
          intended direction. But add up the vectors from increasingly many neurons, and the
          sum — the <em className="font-semibold not-italic text-white/85">population
          vector</em> — will tend to become closer and closer to the true intended direction.
        </p>
      </motion.div>

      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(4.2, 1)}
        className="absolute bottom-3 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
