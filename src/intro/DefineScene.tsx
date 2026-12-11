import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useTiming } from "./instant";

const SKY = "#6cc5ff";
const MAROON = "#c7576a";
const INK = "rgba(255,255,255,0.78)";
const FAINT = "rgba(255,255,255,0.45)";

/** a mini version of the chain from two slides back, spiking in time */
function FiringNeurons() {
  const cell = (x: number, delay: string) => (
    <g transform={`translate(${x} 36)`} key={x}>
      <path
        d="M -12 -9 L -22 -17 M -12 -9 L -24 -7 M -12 7 L -22 15"
        stroke={INK}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M 11 0 C 24 -4, 34 4, 46 0" stroke={INK} strokeWidth="2.6" strokeDasharray="8 4" />
      <circle cx="0" cy="0" r="11" stroke={INK} strokeWidth="1.5" fill="#000" />
      <circle
        className="soma-fire"
        style={{ "--chain": "1.9s", "--fire-at": delay } as React.CSSProperties}
        cx="0"
        cy="0"
        r="11"
        fill={SKY}
        fillOpacity="0.55"
        stroke={SKY}
        strokeWidth="2"
      />
      <path
        className="axon-pulse"
        style={{ "--chain": "1.9s", "--fire-at": delay } as React.CSSProperties}
        d="M 11 0 C 24 -4, 34 4, 46 0"
        pathLength="100"
        stroke={SKY}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
  return (
    <>
      {cell(22, "0s")}
      {cell(79, "0.42s")}
    </>
  );
}

/** a spike train scrolling past, like a monitor trace */
function SpikeTrain() {
  // two copies of the same stretch, so the loop seam is invisible
  const stretch = "l 7 0 l 3 -17 l 3 22 l 3 -12 l 5 7 l 13 0 l 4 -9 l 3 11 l 4 -2 l 10 0";
  return (
    <g>
      <rect x="20" y="18" width="52" height="40" rx="4" stroke={INK} strokeWidth="1.6" />
      {[30, 46, 62].map((x) => (
        <line key={`t${x}`} x1={x} y1="11" x2={x} y2="18" stroke={INK} strokeWidth="1.4" />
      ))}
      {[30, 46, 62].map((x) => (
        <line key={`b${x}`} x1={x} y1="58" x2={x} y2="65" stroke={INK} strokeWidth="1.4" />
      ))}
      <clipPath id="screenClip">
        <rect x="23" y="21" width="46" height="34" rx="3" />
      </clipPath>
      <g clipPath="url(#screenClip)">
        <g className="trace-scroll">
          <path
            d={`M 23 38 ${stretch} ${stretch} ${stretch}`}
            stroke={SKY}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      </g>
    </g>
  );
}

/** an articulated arm closing its gripper on something */
function RoboticArm() {
  return (
    <g>
      <path d="M 16 62 L 34 62" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M 25 62 L 25 46" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="25" cy="46" r="3.4" stroke={INK} strokeWidth="1.6" fill="#000" />
      <g className="arm-reach" style={{ transformOrigin: "25px 46px" }}>
        <path d="M 25 46 L 50 30" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="50" cy="30" r="3.2" stroke={INK} strokeWidth="1.6" fill="#000" />
        <path d="M 50 30 L 68 24" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        {/* gripper */}
        <path
          className="grip-top"
          style={{ transformOrigin: "68px 24px" }}
          d="M 68 24 L 79 17"
          stroke={MAROON}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          className="grip-bottom"
          style={{ transformOrigin: "68px 24px" }}
          d="M 68 24 L 79 31"
          stroke={MAROON}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

const STEPS: { label: string; caption: string; icon: ReactNode }[] = [
  {
    label: "NEURONS FIRE",
    caption: "They process and transmit information through electrical voltage spikes.",
    icon: <FiringNeurons />,
  },
  {
    label: "ELECTRODES RECORD",
    caption: "Microelectrode arrays embedded in the brain tissue record these spikes.",
    icon: (
      <>
        <rect x="24" y="14" width="44" height="12" rx="2.5" stroke={INK} strokeWidth="1.7" />
        {[30, 39, 48, 57, 66].map((x, i) => (
          <g key={x}>
            <line x1={x} y1="26" x2={x} y2="50" stroke={INK} strokeWidth="1.5" />
            <circle
              className="tip-blink"
              style={{ "--fire-at": `${i * 0.26}s` } as React.CSSProperties}
              cx={x}
              cy="53"
              r="3"
              fill={SKY}
            />
          </g>
        ))}
      </>
    ),
  },
  {
    label: "COMPUTER DECODES",
    caption: "Math transforms the neural signals into an estimate of the person's intention.",
    icon: <SpikeTrain />,
  },
  {
    label: "PRODUCES OUTPUT",
    caption:
      "The decoded information moves a cursor, controls a robotic arm, or outputs words the person only imagined.",
    icon: <RoboticArm />,
  },
];

export function DefineScene() {
  const { T } = useTiming();
  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-4 pb-10 md:px-7">
      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(0.5, 1.4)}
        className="font-serif-display max-w-[1120px] text-center text-[20px] font-light leading-[1.42] text-white/90 md:text-[29px] lg:text-[35px]"
      >
        A <em className="font-semibold italic text-white">brain–computer interface</em> (BCI) is a
        system that measures brain activity and, using a computer, translates it into outputs such
        as movement or language.
      </motion.h2>

      <div className="mt-9 flex w-full max-w-[1380px] items-start justify-center gap-0 md:mt-16">
        {STEPS.map((step, i) => (
          <motion.div
            key={step.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={T(1.8 + i * 0.55, 0.9)}
            className="flex flex-1 items-start"
          >
            <div className="flex flex-1 flex-col items-center px-1 text-center">
              <svg
                viewBox="0 0 92 72"
                className="h-[58px] w-[74px] md:h-[84px] md:w-[108px]"
                fill="none"
              >
                {step.icon}
              </svg>
              <p className="mt-3 min-h-[2.3em] text-[11.5px] font-semibold tracking-[0.14em] text-white/90 md:text-[14.5px]">
                {step.label}
              </p>
              <p className="mt-2.5 text-[12px] leading-[1.55] text-white/55 md:text-[16px]">
                {step.caption}
              </p>
            </div>

            {i < STEPS.length - 1 && (
              <svg
                viewBox="0 0 40 20"
                className="mt-[20px] h-[16px] w-[20px] shrink-0 md:mt-[28px] md:w-[30px]"
                fill="none"
              >
                <path d="M 2 10 L 30 10" stroke={FAINT} strokeWidth="1.8" strokeLinecap="round" />
                <path
                  d="M 24 4.5 L 31 10 L 24 15.5"
                  stroke={FAINT}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(4.6, 1.2)}
        className="absolute bottom-6 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
