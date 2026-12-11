import { motion } from "framer-motion";
import { useTiming } from "./instant";
import { NeuronField } from "./NeuronField";

const SKY = "#6cc5ff";

const VIDEO_URL = "https://x.com/neuralink/status/2123890949029818800";
const MUSIC_URL = "https://www.youtube.com/watch?v=-uHBYP4maWw";

function Link({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="pointer-events-auto underline decoration-white/25 underline-offset-[3px] transition hover:decoration-current"
      style={{ color: SKY }}
    >
      {children}
    </a>
  );
}

export function OutroScene() {
  const { T } = useTiming();

  const para =
    "font-serif-display max-w-[820px] text-center text-[14.5px] font-light leading-[1.65] text-white/80 md:text-[18px]";

  return (
    <div className="relative h-full w-full">
      {/* the same network the deck opened on, pushed out to the margins */}
      <NeuronField className="absolute inset-0 h-full w-full" mask="band" />

      <div className="pointer-events-none relative z-10 flex h-full flex-col items-center justify-center gap-5 px-8 pb-[152px] pt-10 md:gap-6">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(0.4, 1.4)}
          className="font-serif-display mb-1 max-w-[900px] text-center text-[24px] font-light leading-[1.35] text-white md:text-[36px]"
        >
          Congratulations — you have just decoded a thought.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(1.5, 1.3)}
          className={para}
        >
          A single neuron gives you very little information, but performing some simple
          mathematical operations and summing across a population of neurons elegantly allows us
          to predict intended movement.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(2.4, 1.3)}
          className={para}
        >
          This is just the beginning, though. More advanced techniques — Kalman filters,
          recurrent neural networks (RNNs) — allow for richer and more accurate decoding.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(3.3, 1.3)}
          className={para}
        >
          However, the core idea of population tuning underlies nearly every brain-computer
          interface, and has allowed injured or paralyzed people to move and communicate again. Who
          knows — in the future it may lead to innovations that we can only dream of now.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={T(4.2, 1.3)}
          className="font-serif-display mt-1 text-center text-[17px] font-light leading-[1.5] text-white md:text-[22px]"
        >
          Hopefully you learned something. Thanks for stopping by.
        </motion.p>
      </div>

      {/* ---------------- where it all came from ---------------- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(5.2, 1.4)}
        className="pointer-events-none absolute bottom-5 left-0 right-0 z-10 flex justify-center px-8"
      >
        <div className="w-full max-w-[880px] border-t border-white/10 pt-3">
          <p className="mb-2 text-center text-[10.5px] tracking-[0.22em] text-white/35">SOURCES</p>
          <dl className="space-y-1.5 text-[11px] leading-[1.6] text-white/45 md:text-[12.5px]">
            <div className="flex flex-col gap-x-2 sm:flex-row">
              <dt className="shrink-0 text-white/65">Foundational paper —</dt>
              <dd>
                Georgopoulos, A. P., Schwartz, A. B., &amp; Kettner, R. E. (1986). Neuronal
                population coding of movement direction. <em className="italic">Science</em>,
                233(4771), 1416–1419.
              </dd>
            </div>
            <div className="flex flex-col gap-x-2 sm:flex-row">
              <dt className="shrink-0 text-white/65">Neuralink patient video —</dt>
              <dd>
                <Link href={VIDEO_URL}>view here</Link>
              </dd>
            </div>
            <div className="flex flex-col gap-x-2 sm:flex-row">
              <dt className="shrink-0 text-white/65">Music —</dt>
              <dd>
                “We Dream” by Air Balloon Road. <Link href={MUSIC_URL}>listen here</Link>
              </dd>
            </div>
          </dl>
        </div>
      </motion.div>
    </div>
  );
}
