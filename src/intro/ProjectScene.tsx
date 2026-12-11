import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { useTiming } from "./instant";
import { stepGate } from "./steps";
import { CELL } from "./recording";
import { handoff } from "./handoff";

const SKY = "#6cc5ff";
const DATA = "#ff9a3c";

const SIZE = 440;
const O = SIZE / 2;
const R = SIZE * 0.38;

const rad = (d: number) => (d * Math.PI) / 180;
/** SVG point at a maths angle (0° right, 90° up) */
const at = (a: number, r: number) => ({ x: O + r * Math.cos(a), y: O - r * Math.sin(a) });

const thetaC = rad(CELL.pd);
const b = CELL.b0;
const k = CELL.b1;

/** a piece of the picture, faded in when its step arrives. Declared out here
 *  on purpose: a component defined inside the render is a new type on every
 *  render, so React unmounts and remounts it and every entrance plays again —
 *  which is what made the text flicker while M was being dragged. */
function Layer({
  from,
  step,
  instant,
  children,
}: {
  from: number;
  step: number;
  instant: boolean;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {step >= from && (
        <motion.g
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          {children}
        </motion.g>
      )}
    </AnimatePresence>
  );
}

/** one block of the argument, arriving when the viewer asks for it */
function Beat({
  from,
  step,
  instant,
  children,
}: {
  from: number;
  step: number;
  instant: boolean;
  children: React.ReactNode;
}) {
  if (step < from) return null;
  return (
    <motion.div
      initial={instant ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
      className="text-[1em] leading-[1.55]"
    >
      {children}
    </motion.div>
  );
}

/** a display equation, centred under the prose it belongs to */
function Eq({
  math,
  big,
  boxed,
  boxRef,
}: {
  math: string;
  big?: boolean;
  boxed?: boolean;
  boxRef?: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      className="mt-1 flex justify-center text-white"
      style={{ fontSize: big ? "1.06em" : "1.0em" }}
    >
      <div
        ref={boxRef}
        className={boxed ? "rounded-md border border-white/30 px-[1.1em] pb-[0.1em] pt-[0.1em]" : ""}
      >
        <BlockMath math={math} />
      </div>
    </div>
  );
}

/** how much of the picture each step has earned */
const STEP_C = 0;
const STEP_M = 1;
const STEP_LAW = 2;
const STEP_VOTE = 3;
const STEP_VECTOR = 4;
const STEP_SUM = 5;
const LAST = STEP_SUM;

export function ProjectScene() {
  const { instant, T } = useTiming();
  // arriving backwards means the slide has already been given: show all of it
  const [step, setStep] = useState(() => (instant ? LAST : STEP_C));
  const [thetaM, setThetaM] = useState(rad(8));
  const svgRef = useRef<SVGSVGElement>(null);
  /** the population vector box, which the next slide picks up and carries off */
  const sumRef = useRef<HTMLDivElement>(null);

  // the forward key builds this slide before it leaves it. The gate needs a
  // yes/no back on the spot, and a setState updater does not run in time for
  // that, so the step is kept in a ref as well.
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(
    () =>
      stepGate.register(() => {
        if (stepRef.current >= LAST) return false;
        stepRef.current += 1;
        setStep(stepRef.current);
        return true;
      }),
    [],
  );

  // leave the box where the next slide can find it
  useEffect(() => {
    const el = sumRef.current;
    if (step < LAST || !el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      handoff.pBox = { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width };
    };
    const id = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", measure);
    };
  }, [step]);

  const drag = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg || step < STEP_M) return;
    const set = (cx: number, cy: number) => {
      const rect = svg.getBoundingClientRect();
      const x = ((cx - rect.left) / rect.width) * SIZE - O;
      const y = ((cy - rect.top) / rect.height) * SIZE - O;
      setThetaM(Math.atan2(-y, x));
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

  // signed angle from C to M, in (-180, 180]
  let delta = ((thetaM - thetaC) * 180) / Math.PI;
  delta = ((((delta + 180) % 360) + 360) % 360) - 180;
  const cosCM = Math.cos(rad(delta));
  const d = b + k * cosCM;
  const w = k * cosCM;

  const cTip = at(thetaC, R);
  const mTip = at(thetaM, R);
  const foot = at(thetaC, cosCM * R);
  // the other movement that fires this cell exactly as hard
  const thetaMirror = 2 * thetaC - thetaM;
  const mirrorTip = at(thetaMirror, R);

  // the vote itself: along C when the rate is above baseline, against it when below
  const nAngle = cosCM >= 0 ? thetaC : thetaC + Math.PI;
  const nLen = Math.abs(cosCM) * R;

  /* the grey |___| that measures the projection, laid alongside it on the
     side M is *not* on, so the shadow line never crosses it */
  const ux = Math.cos(thetaC);
  const uy = -Math.sin(thetaC);
  let px = -uy;
  let py = ux;
  if (px * Math.cos(thetaM) + py * -Math.sin(thetaM) > 0) {
    px = -px;
    py = -py;
  }
  const OFF = 21;
  const TICK = 8;
  const off = (p: { x: number; y: number }, amount: number) => ({
    x: p.x + px * amount,
    y: p.y + py * amount,
  });
  const xy = (p: { x: number; y: number }) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  const bracket = [
    `M ${xy(off({ x: O, y: O }, OFF - TICK))}`,
    `L ${xy(off({ x: O, y: O }, OFF))}`,
    `L ${xy(off(foot, OFF))}`,
    `L ${xy(off(foot, OFF - TICK))}`,
  ].join(" ");
  const bracketLabel = off(
    { x: (O + foot.x) / 2, y: (O + foot.y) / 2 },
    OFF + 17,
  );

  const arcR = 54;
  const arcA = at(thetaC, arcR);
  const arcB = at(thetaM, arcR);
  const arc = `M ${arcA.x.toFixed(1)} ${arcA.y.toFixed(1)} A ${arcR} ${arcR} 0 0 ${
    delta > 0 ? 0 : 1
  } ${arcB.x.toFixed(1)} ${arcB.y.toFixed(1)}`;
  const arcMid = at(thetaC + rad(delta / 2), arcR + 20);

  const head = (a: number, r: number, color: string) => {
    const p = at(a, r);
    return (
      <path
        d="M 0 -7 L 14 0 L 0 7 Z"
        fill={color}
        transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(
          (-a * 180) / Math.PI
        ).toFixed(1)}) translate(-14 0)`}
      />
    );
  };

  const L = { step, instant };

  return (
    <div className="flex h-full w-full items-start gap-5 pb-10 pl-6 pr-8 pt-[56px] md:gap-8 md:pl-9 md:pr-10">
      {/* ---------------- the picture, and what it currently reads ---------------- */}
      <div className="shrink-0" style={{ width: "min(44dvh, 31%)" }}>
        <motion.div
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={T(0.3, 1.1)}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="h-full w-full touch-none select-none"
            fill="none"
            onPointerDown={drag}
            style={{ cursor: step >= STEP_M ? "crosshair" : "default" }}
          >
            <circle cx={O} cy={O} r={R} stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />

            {/* the line the projection lands on */}
            <Layer from={STEP_VOTE} {...L}>
              <line
                x1={at(thetaC, -R * 1.05).x}
                y1={at(thetaC, -R * 1.05).y}
                x2={at(thetaC, R * 1.05).x}
                y2={at(thetaC, R * 1.05).y}
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            </Layer>

            {/* the movement that fires this cell exactly as hard */}
            <Layer from={STEP_VECTOR} {...L}>
              <g opacity="0.26">
                <line
                  x1={O}
                  y1={O}
                  x2={mirrorTip.x}
                  y2={mirrorTip.y}
                  stroke={DATA}
                  strokeWidth="2"
                  strokeDasharray="5 6"
                />
                {head(thetaMirror, R, DATA)}
              </g>
            </Layer>

            {/* M's shadow falling onto C, and the measure of it */}
            <Layer from={STEP_VOTE} {...L}>
              <line
                x1={mTip.x}
                y1={mTip.y}
                x2={foot.x}
                y2={foot.y}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="1.4"
                strokeDasharray="4 5"
              />
              {nLen > 30 && (
                <>
                  <path d={bracket} stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" fill="none" />
                  <text
                    x={bracketLabel.x}
                    y={bracketLabel.y + 5}
                    textAnchor="middle"
                    fontSize="16"
                    fill="rgba(255,255,255,0.6)"
                  >
                    <tspan fontWeight="700">C</tspan>
                    <tspan fontSize="11" dy="4">
                      i
                    </tspan>
                    <tspan dy="-4"> · </tspan>
                    <tspan fontWeight="700">M</tspan>
                  </text>
                </>
              )}
            </Layer>

            {/* N(M): the cell's vote — the projection, in the preferred direction */}
            <Layer from={STEP_VECTOR} {...L}>
              <line
                x1={O}
                y1={O}
                x2={foot.x}
                y2={foot.y}
                stroke={SKY}
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.92"
              />
              {nLen > 20 && head(nAngle, nLen, SKY)}
              {Math.abs(cosCM) > 0.18 && (
                <text
                  x={at(thetaC, (cosCM * R) / 2).x + 24 * Math.sin(thetaC)}
                  y={at(thetaC, (cosCM * R) / 2).y + 24 * Math.cos(thetaC) + 6}
                  textAnchor="middle"
                  fontSize="17"
                  fontWeight="700"
                  fill={SKY}
                >
                  N
                  <tspan fontSize="11" dy="4" fontWeight="400">
                    i
                  </tspan>
                </text>
              )}
            </Layer>

            {/* C, the preferred direction — the one thing on screen to begin with.
                It breathes until the movement vector arrives to share the stage. */}
            <motion.g
              animate={step === STEP_C && !instant ? { opacity: [0.55, 1, 0.55] } : { opacity: 1 }}
              transition={
                step === STEP_C && !instant
                  ? { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.4 }
              }
            >
              <line x1={O} y1={O} x2={cTip.x} y2={cTip.y} stroke="#fff" strokeWidth="2.6" />
              {head(thetaC, R, "#fff")}
              <text
                x={cTip.x + (Math.cos(thetaC) > 0 ? 16 : -16)}
                y={cTip.y - 12}
                textAnchor={Math.cos(thetaC) > 0 ? "start" : "end"}
                fontSize="18"
                fontWeight="700"
                fill="#fff"
              >
                C
                <tspan fontSize="12" dy="5" fontWeight="400">
                  i
                </tspan>
              </text>
            </motion.g>

            {/* M, the movement */}
            <Layer from={STEP_M} {...L}>
              <line x1={O} y1={O} x2={mTip.x} y2={mTip.y} stroke={DATA} strokeWidth="2.8" />
              {head(thetaM, R, DATA)}
              <circle cx={mTip.x} cy={mTip.y} r="12" fill={DATA} fillOpacity="0.16" />
              <text
                x={mTip.x + (Math.cos(thetaM) > 0 ? 16 : -16)}
                y={mTip.y + (Math.sin(thetaM) > 0 ? -12 : 24)}
                textAnchor={Math.cos(thetaM) > 0 ? "start" : "end"}
                fontSize="18"
                fontWeight="700"
                fill={DATA}
              >
                M
              </text>
            </Layer>

            {/* the angle between them — introduced together with M */}
            <Layer from={STEP_M} {...L}>
              <path d={arc} stroke="rgba(255,255,255,0.5)" strokeWidth="1.3" />
              <text
                x={arcMid.x}
                y={arcMid.y + 5}
                textAnchor="middle"
                fontSize="17"
                fill="rgba(255,255,255,0.72)"
                fontStyle="italic"
              >
                θ
                <tspan fontSize="11" dy="4" fontStyle="normal">
                  CM
                </tspan>
              </text>
            </Layer>

            <circle cx={O} cy={O} r="4" fill="#fff" />
          </svg>

          <p className="mt-1 text-center text-[11px] tracking-[0.14em] text-white/35 md:text-[12px]">
            {step >= STEP_M ? (
              <>
                DRAG <span style={{ color: DATA }}>M</span> — THE MOVEMENT DIRECTION
              </>
            ) : (
              <>
                <span className="text-white/55">C</span>
                <span className="text-white/35">ᵢ</span> — THE PREFERRED DIRECTION
              </>
            )}
          </p>

          {/* what the picture reads, right now */}
          {step >= STEP_M && (
            <div className="mt-2.5 text-[12.5px] leading-[1.8] text-white/60 md:text-[14.5px]">
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-0.5 tabular-nums">
                <span>
                  <InlineMath math={String.raw`\theta_{CM}`} />{" "}
                  <span className="text-white/90">{Math.abs(delta).toFixed(0)}°</span>
                </span>
                {step >= STEP_LAW && (
                  <span>
                    <InlineMath math={String.raw`d_i`} />{" "}
                    <span style={{ color: DATA }}>{d.toFixed(1)} spikes/s</span>
                  </span>
                )}
                {step >= STEP_VOTE && (
                  <>
                    <span>
                      <InlineMath math={String.raw`\mathbf{C}_i\cdot\mathbf{M}`} />{" "}
                      <span className="text-white/90">{cosCM.toFixed(2)}</span>
                    </span>
                    <span>
                      <InlineMath math={String.raw`w_i`} />{" "}
                      <span style={{ color: SKY }}>{w.toFixed(1)}</span>
                    </span>
                  </>
                )}
              </div>
              {step >= STEP_LAW && (
                <p className="mt-0.5 text-center text-white/45">
                  (<InlineMath math={String.raw`b_i`} /> {b} spikes/s ·{" "}
                  <InlineMath math={String.raw`k_i`} /> {k} spikes/s)
                </p>
              )}
            </div>
          )}

          {/* the one thing the picture cannot show to scale, said once */}
          {step >= STEP_VECTOR && (
            <p className="mt-3 text-[11.5px] leading-[1.65] text-white/55 md:text-[13px]">
              A few observations: when the firing rate is below baseline, that neuron's weighted
              vectorial contribution, <InlineMath math={String.raw`\mathbf{N}_i(\mathbf{M})`} />,
              points <em className="font-semibold italic text-white/80">away from</em> the
              preferred direction. The faint arrow is the other movement vector that would make
              this neuron fire just as hard as{" "}
              <InlineMath math={String.raw`\mathbf{M}`} /> does.
            </p>
          )}
        </motion.div>
      </div>

      {/* ---------------- the argument, a beat at a time ---------------- */}
      <div
        className="flex min-w-0 flex-1 flex-col gap-[0.7em] text-white/75"
        style={{ fontSize: "clamp(11px, 1.95dvh, 17px)" }}
      >
        <Beat from={STEP_C} {...L}>
          <p>
            Say we have <InlineMath math={String.raw`N`} /> neurons, labeled{" "}
            <InlineMath math={String.raw`1, 2, 3, \dots, N`} />. For a given neuron{" "}
            <em className="not-italic text-white">i</em>, let{" "}
            <InlineMath math={String.raw`\mathbf{C}_i`} /> be the{" "}
            <em className="not-italic text-white">unit vector</em> pointing along its preferred
            direction — the direction it fires hardest for; the direction it “knows.”
          </p>
        </Beat>

        <Beat from={STEP_M} {...L}>
          <p>
            Let <InlineMath math={String.raw`\mathbf{M}`} /> be the unit vector in the direction
            the person wants to move — the{" "}
            <em className="font-semibold italic text-white">direction of intended movement</em>.
            The angle between <InlineMath math={String.raw`\mathbf{C}_i`} /> and{" "}
            <InlineMath math={String.raw`\mathbf{M}`} /> can be called{" "}
            <InlineMath math={String.raw`\theta_{CM}`} />.
          </p>
        </Beat>

        <Beat from={STEP_LAW} {...L}>
          <p>Our cosine law from before now reads:</p>
          <Eq math={String.raw`d_i(\mathbf{M}) \;=\; b_i + k_i\cos\theta_{CM}`} />
          <p className="mt-1">
            where — again — <InlineMath math={String.raw`d_i`} /> is the firing rate,{" "}
            <InlineMath math={String.raw`b_i`} /> is the baseline rate, and{" "}
            <InlineMath math={String.raw`k_i`} /> is the modulation depth (a scaling constant).
          </p>
        </Beat>

        <Beat from={STEP_VOTE} {...L}>
          <p>
            <InlineMath math={String.raw`\mathbf{M}`} /> and{" "}
            <InlineMath math={String.raw`\mathbf{C}_i`} /> are both unit vectors, so the cosine of
            the angle between them is simply equal to their dot product:{" "}
            <InlineMath math={String.raw`\cos\theta_{CM} = \mathbf{C}_i\cdot\mathbf{M}`} />. This
            is the length of the{" "}
            <em className="font-semibold italic text-white">projection</em>, or shadow, of{" "}
            <InlineMath math={String.raw`\mathbf{M}`} /> onto the preferred direction vector,{" "}
            <InlineMath math={String.raw`\mathbf{C}_i`} />. Subtracting off this neuron's baseline
            firing rate <InlineMath math={String.raw`b_i`} />, we get its “contribution,”{" "}
            <InlineMath math={String.raw`w_i(\mathbf{M})`} />.
          </p>
          <Eq
            math={String.raw`w_i(\mathbf{M}) \;=\; d_i(\mathbf{M}) - b_i \;=\; k_i\,(\mathbf{C}_i\cdot\mathbf{M})`}
          />
        </Beat>

        <Beat from={STEP_VECTOR} {...L}>
          <p>
            Now, we want that contribution to be in a direction — specifically, in that neuron's
            preferred direction. So we simply multiply the contribution value,{" "}
            <InlineMath math={String.raw`w_i(\mathbf{M})`} />, by the preferred direction vector.
            This is that neuron's weighted vectorial contribution,{" "}
            <InlineMath math={String.raw`\mathbf{N}_i(\mathbf{M})`} />.
          </p>
          <Eq math={String.raw`\mathbf{N}_i(\mathbf{M}) \;=\; w_i(\mathbf{M})\,\mathbf{C}_i`} />
        </Beat>

        <Beat from={STEP_SUM} {...L}>
          <p>
            Finally, we sum the vector contributions of all the neurons. We call this sum the{" "}
            <em className="font-semibold italic text-white">population vector</em>.
          </p>
          <Eq big boxed boxRef={sumRef} math={String.raw`\mathbf{P}(\mathbf{M}) \;=\; \sum_{i=1}^{N} \mathbf{N}_i(\mathbf{M})`} />
        </Beat>
      </div>

      {/* ---------------- how far through the build we are ---------------- */}
      <motion.div
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(1.4, 1)}
        className="absolute bottom-3 left-0 right-0 flex flex-col items-center gap-2"
      >
        <div className="flex gap-1.5">
          {Array.from({ length: LAST + 1 }, (_, i) => (
            <span
              key={i}
              className="h-[5px] w-[5px] rounded-full transition-colors duration-300"
              style={{ background: i <= step ? SKY : "rgba(255,255,255,0.22)" }}
            />
          ))}
        </div>
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          {step < LAST ? "[press SPACE for the next step]" : "[press SPACE to continue]"}
        </span>
      </motion.div>
    </div>
  );
}
