import { motion } from "framer-motion";
import { InlineMath } from "react-katex";
import "katex/dist/katex.min.css";
import { useTiming } from "./instant";

const SKY = "#6cc5ff";

/**
 * A breath between the curve and the algebra: the whole move, in two lines,
 * with the translation each one promises built underneath it — left side
 * first, then the arrow, then what it turns into.
 */
/** one piece of a translation, arriving in its turn. Module level on purpose:
 *  a component declared inside a render is a new type every render. */
function Piece({
  at,
  instant,
  T,
  children,
}: {
  at: number;
  instant: boolean;
  T: (at: number, duration: number) => object;
  children: React.ReactNode;
}) {
  return (
    <motion.span
      initial={instant ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={T(at, 0.8)}
      className="inline-block"
    >
      {children}
    </motion.span>
  );
}

export function VectorFormScene() {
  const { instant, T } = useTiming();
  const P = { instant, T };

  const line =
    "font-serif-display max-w-[1000px] text-center text-[22px] font-light leading-[1.35] text-white md:text-[34px] lg:text-[40px]";

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-12 px-8 pb-14 md:gap-16">
      <div className="flex flex-col items-center gap-5 md:gap-7">
        <motion.p
          initial={instant ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(0.4, 1.3)}
          className={line}
        >
          Let's turn that cosine law into vector form.
        </motion.p>

        <div
          className="flex items-center gap-4 text-[22px] md:gap-6 md:text-[32px]"
          style={{ color: SKY }}
        >
          <Piece at={1.5} {...P}>
            <InlineMath math={String.raw`\cos\theta`} />
          </Piece>
          <Piece at={2.1} {...P}>
            <InlineMath math={String.raw`\longrightarrow`} />
          </Piece>
          <Piece at={2.6} {...P}>
            <InlineMath math={String.raw`\overrightarrow{v}`} />
          </Piece>
        </div>
      </div>

      <div className="flex flex-col items-center gap-5 md:gap-7">
        <motion.p
          initial={instant ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(3.4, 1.3)}
          className={line}
        >
          This will allow us to predict movement from the neurons' firing rates alone.
        </motion.p>

        <div
          className="flex items-center gap-3 text-[19px] md:gap-5 md:text-[28px]"
          style={{ color: SKY }}
        >
          <Piece at={4.5} {...P}>
            <InlineMath math={String.raw`\text{firing rate}`} />
          </Piece>
          <Piece at={5.1} {...P}>
            {/* KaTeX's sizing commands reset against the base size, so the
                label under the arrow is plain text instead */}
            <span className="relative inline-block">
              <InlineMath math={String.raw`\xrightarrow{\hspace{1.6em}}`} />
              <span className="absolute left-1/2 top-full mt-[-2px] -translate-x-1/2 text-[0.52em] leading-none tracking-wide">
                decode
              </span>
            </span>
          </Piece>
          <Piece at={5.6} {...P}>
            <InlineMath math={String.raw`\text{predicted movement}`} />
          </Piece>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(6.6, 1.3)}
        className="absolute bottom-10 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
