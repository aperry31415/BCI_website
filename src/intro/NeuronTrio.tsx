import { motion } from "framer-motion";

/**
 * Three neurons passing a signal down the chain: soma flashes, a pulse runs the
 * myelinated axon, and the next cell's dendrites catch it.
 *
 * Geometry is drawn in a local frame with the soma at the origin, then each cell
 * is translated into place. The firing itself is CSS (see `.axon-pulse` and
 * `.soma-fire` in index.css) so the timing stays rock steady.
 */

const INK = "rgba(255,255,255,0.72)";
const SPARK = "#9fd4ff";

const SOMA_R = 15;
const SPACING = 240;
/** one trip down the whole chain */
const CHAIN = 3.6;
/** how long after the chain starts each cell fires */
const STAGGER = 0.78;

const AXON = "M 15 1 C 70 -8, 124 12, 186 5";
const DENDRITE_ANGLES = [116, 160, 200, 244];

/** a trunk out of the soma at `angle`, splitting into two tips */
function dendrite(angle: number, len = 31) {
  const a = (angle * Math.PI) / 180;
  const [x0, y0] = [Math.cos(a) * SOMA_R, Math.sin(a) * SOMA_R];
  const [x1, y1] = [Math.cos(a) * (SOMA_R + len), Math.sin(a) * (SOMA_R + len)];
  const fork = (spread: number) => {
    const b = a + (spread * Math.PI) / 180;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${(x1 + Math.cos(b) * 15).toFixed(1)} ${(
      y1 + Math.sin(b) * 15
    ).toFixed(1)}`;
  };
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} ${fork(-32)} ${fork(32)}`;
}

const TERMINALS = [
  { d: "M 186 5 C 200 2, 206 -8, 214 -14", cx: 217, cy: -16 },
  { d: "M 186 5 C 202 5, 210 4, 219 4", cx: 222, cy: 4 },
  { d: "M 186 5 C 200 8, 206 17, 214 23", cx: 217, cy: 25 },
];

function Neuron({ index }: { index: number }) {
  const fireAt = `${(index * STAGGER).toFixed(2)}s`;
  const vars = { "--chain": `${CHAIN}s`, "--fire-at": fireAt } as React.CSSProperties;

  return (
    <g transform={`translate(${80 + index * SPACING} 56)`}>
      {/* dendrites */}
      {DENDRITE_ANGLES.map((angle) => (
        <path
          key={angle}
          d={dendrite(angle)}
          stroke={INK}
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      ))}

      {/* axon, drawn in segments so it reads as myelinated */}
      <path
        d={AXON}
        stroke={INK}
        strokeWidth="4.5"
        strokeDasharray="21 7"
        strokeLinecap="round"
        fill="none"
      />
      {TERMINALS.map((t) => (
        <g key={t.d}>
          <path d={t.d} stroke={INK} strokeWidth="1.5" fill="none" />
          <circle cx={t.cx} cy={t.cy} r="3.6" fill={INK} />
        </g>
      ))}

      {/* soma */}
      <circle cx="0" cy="0" r={SOMA_R} stroke={INK} strokeWidth="1.8" fill="#000" />
      <circle cx="0" cy="0" r="5.6" fill="rgba(255,255,255,0.3)" />

      {/* --- the firing --- */}
      <circle
        className="soma-fire"
        style={vars}
        cx="0"
        cy="0"
        r={SOMA_R}
        fill={SPARK}
        fillOpacity="0.55"
        stroke={SPARK}
        strokeWidth="2.4"
      />
      <path
        className="axon-pulse"
        style={vars}
        d={AXON}
        pathLength="100"
        stroke={SPARK}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

export function NeuronTrio() {
  return (
    <motion.svg
      viewBox="0 0 800 112"
      className="mx-auto block w-full max-w-[760px]"
      fill="none"
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.6, ease: "easeOut" }}
    >
      <defs>
        {/* the chain runs off the right edge rather than stopping dead */}
        <linearGradient id="chainFade" x1="0" x2="1">
          <stop offset="0.82" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="chainMask">
          <rect x="0" y="0" width="800" height="112" fill="url(#chainFade)" />
        </mask>
      </defs>
      <g mask="url(#chainMask)">
        {[0, 1, 2].map((i) => (
          <Neuron key={i} index={i} />
        ))}
      </g>
    </motion.svg>
  );
}
