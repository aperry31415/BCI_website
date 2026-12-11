import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { Transition } from "framer-motion";
import type { Phase } from "./stages";
import { useTiming } from "./instant";

const SKY = "#6cc5ff";
const MAROON = "#c7576a";
const BULB = "#ffd27a";
const OUTLINE = "rgba(255,255,255,0.78)";

/** timings, in seconds after the scene mounts */
const T_BULB = 1.3;
const T_BRAIN = 2.9;
const T_HEAD = 3.8;
const T_HINT = 5.6;

/** elbow the forearm pivots around, in viewBox units */
const ELBOW = { x: 590, y: 460 };
const BULB_AT = { x: 118, y: 250 };
const WEIGHT_AT = { x: 612, y: 455 };

/** curl cycle length in seconds: resting pace, and the fastest the cursor can drive it */
const CURL_SLOW = 3;
const CURL_FAST = 1.5;
const CURL_MAX = -155; // degrees at the top of the lift

/** halo around the bulb: resting radius, and how much the cursor can add */
const GLOW_MIN = 118;
const GLOW_GROWTH = 92;

const drawInAt = (delay: number, duration = 1.1): Transition => ({
  pathLength: { delay, duration, ease: "easeInOut" },
  opacity: { delay, duration: 0.35 },
});

const fadeInAt = (delay: number, duration = 1.1): Transition => ({
  delay,
  duration,
  ease: "easeOut",
});

/** 1 right on top of the target, easing to 0 by `far` — a gradient, not a switch */
function proximity(distance: number, near: number, far: number) {
  const t = Math.min(1, Math.max(0, (far - distance) / (far - near)));
  return t * t * (3 - 2 * t);
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** one curl: lift, hold at the top, lower, hold at the bottom */
function curlAngle(p: number) {
  if (p < 0.4) return CURL_MAX * easeInOut(p / 0.4);
  if (p < 0.5) return CURL_MAX;
  if (p < 0.9) return CURL_MAX * (1 - easeInOut((p - 0.5) / 0.4));
  return 0;
}

export function AnatomyScene({ phase }: { phase: Phase }) {
  const { instant } = useTiming();
  const none: Transition = { duration: 0 };
  const fadeIn = (d: number, dur = 1.1) => (instant ? none : fadeInAt(d, dur));
  const drawIn = (d: number, dur = 1.1) => (instant ? none : drawInAt(d, dur));
  const motorOn = phase === "motor";
  const boxRef = useRef<HTMLDivElement>(null);
  const armRef = useRef<SVGGElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);
  /** both read by the animation loop every frame, so a change never jumps anything */
  const bulbK = useRef(0);
  const weightK = useRef(0);

  // One loop drives the curl and the glow. Both are advanced by phase rather
  // than restarted, so the cursor can change their targets mid-motion without
  // anything teleporting — and framer-motion never sees these two properties,
  // which is deliberate: it folds an SVG attribute tween into whatever repeating
  // transition is already on the element.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let last = performance.now();
    let p = 0;
    let glow = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (motorOn && armRef.current) {
        const cycle = CURL_SLOW + (CURL_FAST - CURL_SLOW) * weightK.current;
        p = (p + dt / cycle) % 1;
        armRef.current.style.transform = `rotate(${curlAngle(p).toFixed(2)}deg)`;
      }

      // ease toward the cursor's distance rather than snapping to it
      glow += (bulbK.current - glow) * Math.min(1, dt * 7);
      glowRef.current?.setAttribute("r", (GLOW_MIN + GLOW_GROWTH * glow).toFixed(1));

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [motorOn]);

  const onPointerMove = (e: React.PointerEvent) => {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1000;
    const y = ((e.clientY - rect.top) / rect.height) * 620;
    bulbK.current = proximity(Math.hypot(x - BULB_AT.x, y - BULB_AT.y), 55, 290);
    weightK.current = motorOn
      ? proximity(Math.hypot(x - WEIGHT_AT.x, y - WEIGHT_AT.y), 50, 270)
      : 0;
  };

  const onPointerLeave = () => {
    bulbK.current = 0;
    weightK.current = 0;
  };

  return (
    <div
      className="relative flex h-full w-full items-center justify-center px-5"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div
        ref={boxRef}
        className="relative"
        style={{ width: "min(1120px, 100%, calc(84dvh * 1.6129))", aspectRatio: "1000 / 620" }}
      >
        {/* the bulb sits near the left edge and its halo is wider than the frame,
            so the drawing is allowed to paint outside its box */}
        <svg
          viewBox="0 0 1000 620"
          className="absolute inset-0 h-full w-full"
          style={{ overflow: "visible" }}
          fill="none"
        >
          <defs>
            <radialGradient id="bulbGlow">
              <stop offset="0%" stopColor={BULB} stopOpacity="0.5" />
              <stop offset="45%" stopColor={BULB} stopOpacity="0.14" />
              <stop offset="100%" stopColor={BULB} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* ---------- lightbulb on a string, dropping in from off screen ---------- */}
          <motion.g
            initial={{ y: -620 }}
            animate={{ y: 0 }}
            transition={
              instant
                ? none
                : { delay: T_BULB, type: "spring", stiffness: 105, damping: 8, mass: 1.1 }
            }
          >
            <line
              x1={BULB_AT.x}
              y1="-700"
              x2={BULB_AT.x}
              y2="196"
              stroke={OUTLINE}
              strokeWidth="1.5"
            />
            <path
              d="M 108 196 L 128 196 L 126 214 L 110 214 Z"
              stroke={OUTLINE}
              strokeWidth="1.6"
              fill="#000"
            />
            {/* the halo breathes via framer, but its radius is written by the
                loop above — keep the two off the same element */}
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.75, 1, 0.85, 1] }}
              transition={{
                delay: T_BULB + 0.9,
                duration: 5,
                repeat: Infinity,
                repeatType: "mirror",
              }}
            >
              <circle
                ref={glowRef}
                cx={BULB_AT.x}
                cy={BULB_AT.y}
                r={GLOW_MIN}
                fill="url(#bulbGlow)"
              />
            </motion.g>
            <circle
              cx={BULB_AT.x}
              cy={BULB_AT.y}
              r="38"
              fill="#120d02"
              stroke={BULB}
              strokeWidth="2"
            />
            <path
              d="M 106 262 C 104 246, 112 242, 112 230 M 130 262 C 132 246, 124 242, 124 230"
              stroke={BULB}
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path d="M 112 262 L 124 262" stroke={BULB} strokeWidth="1.8" strokeLinecap="round" />
          </motion.g>

          {/* ---------- brain ---------- */}
          <motion.g
            initial={{ opacity: 0, scale: 0.84 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={fadeIn(T_BRAIN, 1.2)}
            style={{ transformOrigin: "500px 212px" }}
          >
            <motion.g
              animate={{ opacity: [0.88, 1, 0.88] }}
              transition={{
                delay: T_BRAIN + 1.2,
                duration: 4.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <g transform="translate(3 2)">
                <path
                  d="M 453 212 C 453 193, 466 180, 482 182 C 490 173, 506 173, 513 182
                     C 530 179, 543 191, 540 207 C 548 215, 545 230, 533 235
                     C 528 244, 512 245, 504 238 C 492 245, 474 243, 468 233
                     C 456 231, 450 222, 453 212 Z"
                  stroke={OUTLINE}
                  strokeWidth="1.7"
                  fill="rgba(255,255,255,0.05)"
                />
                <path
                  d="M 468 197 C 478 193, 486 201, 480 209 M 492 189 C 503 187, 509 197, 500 205
                     M 515 195 C 526 195, 530 207, 520 213 M 478 221 C 490 217, 500 225, 492 231
                     M 506 219 C 518 217, 525 227, 515 231"
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </g>
            </motion.g>
          </motion.g>

          {/* ---------- head: a capsule, with a nose and a mouth notch on the front ---------- */}
          <motion.path
            d="M 504 158 C 470 158, 443 179, 441 209
               L 441 222 L 428 245 L 442 251 L 442 263
               L 456 267 L 456 277 L 442 281 L 443 290
               C 446 304, 462 313, 482 313
               L 518 313 C 549 313, 568 293, 568 263
               L 568 211 C 568 180, 549 158, 518 158 Z"
            stroke={OUTLINE}
            strokeWidth="2"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={drawIn(T_HEAD, 1.5)}
          />
          {/* eye, looking left toward the bulb */}
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={fadeIn(T_HEAD + 1.1, 0.7)}
          >
            <ellipse cx="465" cy="215" rx="8.5" ry="6" stroke={OUTLINE} strokeWidth="1.6" />
            <circle cx="459" cy="215" r="3.1" fill={OUTLINE} />
          </motion.g>
          {/* neck */}
          <motion.path
            d="M 482 313 L 480 356 M 518 313 L 522 356"
            stroke={OUTLINE}
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={drawIn(T_HEAD + 0.8, 0.7)}
          />

          {/* ---------- light travelling from bulb to eye ---------- */}
          <motion.path
            d="M 158 247 L 452 218"
            stroke={BULB}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="4 11"
            className="dash-travel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.95 }}
            transition={fadeIn(T_HEAD + 0.3, 1)}
          />

          {/* ---------- body, arms, dumbbell (motor stage) ---------- */}
          {motorOn && (
            <>
              {/* torso: two open sides running down past the hips, no closing line */}
              <motion.path
                d="M 480 354 C 456 358, 434 368, 429 386 L 437 508
                   M 522 354 C 546 358, 568 368, 573 386 L 565 508"
                stroke={OUTLINE}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={drawIn(0.15, 1.2)}
              />
              {/* left arm, hanging */}
              <motion.path
                d="M 429 388 L 417 450 L 412 512"
                stroke={OUTLINE}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={drawIn(0.9, 0.8)}
              />
              <motion.circle
                cx="411"
                cy="524"
                r="11"
                stroke={OUTLINE}
                strokeWidth="2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={fadeIn(1.6, 0.5)}
              />
              {/* right upper arm, fixed */}
              <motion.path
                d={`M 573 388 L ${ELBOW.x} ${ELBOW.y}`}
                stroke={OUTLINE}
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={drawIn(0.9, 0.8)}
              />
              {/* forearm + hand + dumbbell, swinging about the elbow.
                  The rotation is a plain style the loop above writes, not a motion
                  prop — framer-motion overrides transform-origin on SVG and would
                  swing the arm about the centre of the viewBox instead. */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={fadeIn(1.4, 0.6)}
              >
                <g
                  ref={armRef}
                  style={{
                    transformBox: "view-box",
                    transformOrigin: `${ELBOW.x}px ${ELBOW.y}px`,
                  }}
                >
                  <path
                    d={`M ${ELBOW.x} ${ELBOW.y} L 596 528`}
                    stroke={OUTLINE}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="597" cy="536" r="11" stroke={OUTLINE} strokeWidth="2" />
                  <path
                    d="M 574 536 L 620 536"
                    stroke={OUTLINE}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="568"
                    y="520"
                    width="8"
                    height="32"
                    rx="3"
                    stroke={OUTLINE}
                    strokeWidth="2"
                  />
                  <rect
                    x="618"
                    y="520"
                    width="8"
                    height="32"
                    rx="3"
                    stroke={OUTLINE}
                    strokeWidth="2"
                  />
                </g>
              </motion.g>
              {/* motor command travelling brain -> arm */}
              <motion.path
                d="M 512 242 C 530 302, 552 354, 586 430"
                stroke={MAROON}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="4 11"
                className="dash-travel"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.95 }}
                transition={fadeIn(1.9, 1)}
              />
            </>
          )}
        </svg>
      </div>

      <PathwayCopy
        side="left"
        color={SKY}
        label="SENSORY"
        body="processes carry information — such as from our environment — toward the brain."
        from="ENVIRONMENT"
        to="BRAIN"
        delay={T_HEAD}
      />

      {motorOn && (
        <PathwayCopy
          side="right"
          color={MAROON}
          label="MOTOR"
          body="processes carry information from the brain out to our muscles, letting us act on our environment."
          from="BRAIN"
          to="ENVIRONMENT"
          delay={0.2}
        />
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={fadeIn(T_HINT, 1.2)}
        className="absolute bottom-5 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}

function Arrow({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 70 20"
      className="inline-block h-[0.8em] w-[2.9em] shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path d="M 2 10 L 58 10" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M 50 2.5 L 67 10 L 50 17.5"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PathwayCopy({
  side,
  color,
  label,
  body,
  from,
  to,
  delay,
}: {
  side: "left" | "right";
  color: string;
  label: string;
  body: string;
  from: string;
  to: string;
  delay: number;
}) {
  const { T } = useTiming();
  return (
    <motion.div
      className="absolute text-center"
      style={
        { [side]: "1.5%", top: "51%", width: "min(30%, 460px)" } as React.CSSProperties
      }
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={T(delay, 1.2)}
    >
      {/* fixed height of four lines, so both columns line up whatever they say */}
      <p
        className="leading-[1.55] text-white/80"
        style={{ fontSize: "clamp(12.5px, 1.85vw, 22px)", minHeight: "6.2em" }}
      >
        <span className="font-semibold tracking-[0.14em]" style={{ color }}>
          {label}
        </span>{" "}
        {body}
      </p>
      <div
        className="mt-7 flex items-center justify-center gap-[0.5em] font-bold tracking-[0.1em] text-white md:mt-9"
        style={{ fontSize: "clamp(13px, 2.1vw, 26px)" }}
      >
        <span>{from}</span>
        <Arrow color={color} />
        <span>{to}</span>
      </div>
    </motion.div>
  );
}
