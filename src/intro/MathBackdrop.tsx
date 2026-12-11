import { motion } from "framer-motion";
import { InlineMath } from "react-katex";
import "katex/dist/katex.min.css";

/**
 * Maths drifting behind the "none of it would be possible without math" line.
 * A couple of the symbols are ones the viewer has not met yet — the population
 * vector sum is deliberately there, waiting.
 *
 * Everything lives in the two gutters beside the prose, never over it: the
 * text column is 900px wide, so each gutter is whatever is left of the screen
 * once that column and a little air are taken out. On a narrow screen that
 * width goes to zero and the symbols are simply clipped away.
 */
const COLUMN = 900;

type Item = {
  /** across the gutter, in percent of the gutter's width */
  x: number;
  /** down the screen, in percent */
  y: number;
  /** relative type size */
  size: number;
  /** seconds for one drift cycle, and how far it drifts */
  period: number;
  drift: number;
  delay: number;
  tex?: string;
  glyph?: "triangle";
};

const LEFT: Item[] = [
  { x: 52, y: 17, size: 2.1, period: 17, drift: 14, delay: 0.2, glyph: "triangle" },
  { x: 46, y: 45, size: 2.1, period: 24, drift: 15, delay: 1.4, tex: String.raw`\sqrt{-1}` },
  { x: 54, y: 72, size: 1.9, period: 19, drift: 16, delay: 0.6, tex: String.raw`\dfrac{dy}{dx}` },
  { x: 48, y: 90, size: 1.7, period: 20, drift: 12, delay: 2.9, tex: String.raw`\int_{0}^{2\pi}` },
];

const RIGHT: Item[] = [
  { x: 50, y: 14, size: 2.1, period: 21, drift: 17, delay: 1.1, tex: String.raw`f(x)` },
  { x: 48, y: 41, size: 1.4, period: 18, drift: 10, delay: 3.4, tex: String.raw`e^{i\pi} + 1 = 0` },
  { x: 52, y: 67, size: 2.1, period: 23, drift: 14, delay: 1.8, tex: String.raw`\alpha + \beta` },
  {
    x: 48,
    y: 89,
    size: 1.4,
    period: 26,
    drift: 13,
    delay: 2.4,
    tex: String.raw`\sum_{i=1}^{N}\mathbf{N}_i(\mathbf{M})`,
  },
];

function Triangle({ size }: { size: number }) {
  return (
    <svg
      viewBox="0 0 80 64"
      style={{ width: `${size * 46}px` }}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M 6 58 L 6 6 L 72 58 Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* the right angle */}
      <path d="M 6 46 L 18 46 L 18 58" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function Gutter({ items, side }: { items: Item[]; side: "left" | "right" }) {
  return (
    <div
      className="absolute inset-y-0 overflow-hidden"
      style={{ [side]: 0, width: `calc((100% - ${COLUMN}px) / 2)` }}
    >
      {items.map((it, i) => (
        <motion.div
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap"
          style={{ left: `${it.x}%`, top: `${it.y}%`, fontSize: `${it.size}rem` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, y: [0, -it.drift, 0], x: [0, it.drift * 0.35, 0] }}
          transition={{
            opacity: { duration: 2.4, delay: it.delay },
            y: { duration: it.period, repeat: Infinity, ease: "easeInOut" },
            x: { duration: it.period * 1.4, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          {it.glyph === "triangle" ? <Triangle size={it.size} /> : <InlineMath math={it.tex!} />}
        </motion.div>
      ))}
    </div>
  );
}

export function MathBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-white/[0.22]">
      <Gutter items={LEFT} side="left" />
      <Gutter items={RIGHT} side="right" />
    </div>
  );
}
