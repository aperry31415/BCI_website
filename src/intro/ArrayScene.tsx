import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { useTiming } from "./instant";
import { BRAIN_PATH, BRAIN_VB } from "./brainPath";

const SKY = "#6cc5ff";

const VB = BRAIN_VB;

/**
 * Primary motor cortex: the precentral gyrus, the strip immediately in front
 * of the central sulcus.
 *
 * Placed off the usual landmarks rather than by eye. The cerebrum runs from
 * x = 0 (frontal pole) to x = 620 (occipital pole) in this drawing, and the
 * central sulcus meets the vertex at about 53% of that length and runs down
 * and forwards at roughly 16° from vertical, ending just above the Sylvian
 * fissure — about 60% of the way down to the inferior temporal margin. The
 * gyrus itself is some 1.5 cm wide, which is a little over 60 units here.
 */
const M1 = `M 331 8
  C 314 80, 290 160, 263 241
  L 206 230
  C 232 152, 252 78, 270 24 Z`;

const GRID = [0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => [7 + c * 7, 7 + r * 7]));

function ArrayGlyph() {
  return (
    <g>
      <rect
        x="-19"
        y="-19"
        width="38"
        height="38"
        rx="4"
        fill="rgba(0,0,0,0.82)"
        stroke="rgba(255,255,255,0.95)"
        strokeWidth="1.8"
      />
      {GRID.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={(x - 17) * 1.12} cy={(y - 17) * 1.12} r="1.9" fill={SKY} />
      ))}
      {/* the cable off to the connector */}
      <path
        d="M 19 -9 C 34 -16, 45 -27, 58 -34"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="1.6"
        fill="none"
      />
    </g>
  );
}

export function ArrayScene() {
  const { T } = useTiming();
  const boxRef = useRef<HTMLDivElement>(null);
  const followRef = useRef<SVGGElement>(null);
  const [hover, setHover] = useState(false);
  const [placed, setPlaced] = useState<{ x: number; y: number } | null>(null);

  const toViewBox = (e: React.PointerEvent | React.MouseEvent) => {
    const box = boxRef.current;
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VB.w,
      y: ((e.clientY - rect.top) / rect.height) * VB.h,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (placed) return;
    const p = toViewBox(e);
    if (p && followRef.current) {
      followRef.current.setAttribute("transform", `translate(${p.x} ${p.y})`);
      followRef.current.style.opacity = "1";
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 pb-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(0.4, 1.3)}
        className="font-serif-display max-w-[980px] text-center text-[16px] font-light leading-[1.5] text-white/85 md:text-[21px] lg:text-[24px]"
      >
        <p>
          Let's imagine we're trying to predict which 2D direction someone wants to move a cursor,
          just from their thoughts.
        </p>
        <p className="mt-3">
          Our math — based on a landmark 1986 paper
          <sup className="ml-[1px] text-[0.6em] text-white/60">*</sup> — will unfold from data
          recorded from individual neurons. So let's first place a microelectrode array.
        </p>
      </motion.div>

      <motion.div
        ref={boxRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(1.4, 1.3)}
        className="relative mt-9"
        style={{
          width: `min(620px, 100%, calc(50dvh * ${VB.w / VB.h}))`,
          aspectRatio: `${VB.w} / ${VB.h}`,
          cursor: placed ? "default" : "none",
        }}
        onPointerMove={onPointerMove}
      >
        <svg viewBox={`0 0 ${VB.w} ${VB.h}`} className="h-full w-full" fill="none">
          <defs>
            <radialGradient id="m1Glow">
              <stop offset="0%" stopColor={SKY} stopOpacity="0.42" />
              <stop offset="100%" stopColor={SKY} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* the target sits *under* the line-work, so the cortex shows through
              it and the white strokes stay white */}
          {!placed && hover && <circle cx="266" cy="124" r="190" fill="url(#m1Glow)" />}
          <path
            d={M1}
            className={placed || hover ? undefined : "target-pulse"}
            fill={SKY}
            fillOpacity={placed ? 0.4 : hover ? 1 : 0.7}
            stroke={SKY}
            strokeWidth={hover && !placed ? 2.6 : 1.4}
            strokeOpacity={placed ? 0.7 : 1}
            style={{ pointerEvents: placed ? "none" : "all", cursor: "none" }}
            onPointerEnter={() => setHover(true)}
            onPointerLeave={() => setHover(false)}
            onClick={(e) => {
              const p = toViewBox(e);
              if (p) setPlaced(p);
            }}
          />

          <path
            d={BRAIN_PATH}
            fillRule="evenodd"
            fill="rgba(255,255,255,0.85)"
            style={{ pointerEvents: "none" }}
          />

          {/* the region's outline is redrawn on top of the line-work, so the
              target stays crisp even where the cortex is densely folded */}
          <path
            d={M1}
            className={placed || hover ? undefined : "target-pulse"}
            fill="none"
            stroke={SKY}
            strokeWidth={hover && !placed ? 3 : 2}
            strokeOpacity={placed ? 0.8 : 1}
            style={{ pointerEvents: "none" }}
          />

          {/* the array riding the cursor, until it is put down */}
          {!placed && (
            <g ref={followRef} style={{ opacity: 0, pointerEvents: "none" }}>
              <ArrayGlyph />
            </g>
          )}

          {/* …and where it ended up */}
          {placed && (
            <g transform={`translate(${placed.x} ${placed.y})`}>
              <motion.g
                initial={{ scale: 1.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 340, damping: 18 }}
              >
                <ArrayGlyph />
              </motion.g>
            </g>
          )}
        </svg>

        <motion.p
          animate={{ opacity: hover || placed ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none absolute text-[11px] font-semibold tracking-[0.16em] md:text-[13px]"
          style={{ color: SKY, left: "42%", top: "-5%", transform: "translateX(-50%)" }}
        >
          MOTOR CORTEX
        </motion.p>
      </motion.div>

      <div className="mt-2 flex h-[20px] items-center">
        {!placed ? (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={T(2.4, 1)}
            className="text-[12.5px] tracking-[0.14em] text-white/55"
          >
            CLICK THE HIGHLIGHTED STRIP TO IMPLANT THE ARRAY
          </motion.span>
        ) : (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-[12.5px] tracking-[0.14em]"
            style={{ color: SKY }}
          >
            ARRAY IMPLANTED — 96 ELECTRODES LISTENING IN M1
          </motion.span>
        )}
      </div>

      <div className="mt-1 flex h-[20px] items-center">
        {placed && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.7 }}
            className="breathe text-[12.5px] tracking-[0.22em] text-white"
          >
            [press SPACE to continue]
          </motion.span>
        )}
      </div>

      <p className="absolute bottom-3 left-6 max-w-[42%] text-[10.5px] leading-[1.5] text-white/30 md:text-[11.5px]">
        * Georgopoulos, A. P., Schwartz, A. B., &amp; Kettner, R. E. (1986). Neuronal population
        coding of movement direction. <em className="italic">Science</em>, 233, 1416–1419.
      </p>
    </div>
  );
}
