import { Fragment } from "react";
import { motion } from "framer-motion";
import { NeuronTrio } from "./NeuronTrio";
import { MathBackdrop } from "./MathBackdrop";
import type { Stage } from "./stages";
import { useTiming } from "./instant";

/** `*word*` comes out bold italic — for the one word a line turns on */
function render(text: string) {
  return text.split(/(\*[^*]+\*)/g).map((chunk, i) =>
    chunk.startsWith("*") && chunk.endsWith("*") && chunk.length > 2 ? (
      <em key={i} className="font-semibold italic text-white">
        {chunk.slice(1, -1)}
      </em>
    ) : (
      <Fragment key={i}>{chunk}</Fragment>
    ),
  );
}

export function NarrativeScreen({ stage }: { stage: Stage }) {
  const { T } = useTiming();
  const lines = stage.lines!;
  const hintAt = lines[lines.length - 1].at + 1.8;
  const visualAfter = stage.visual ? (stage.visualAfter ?? lines.length - 1) : -1;
  // a page carrying an illustration has to give it room, so the type steps down
  const compact = Boolean(stage.visual);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center px-7 pb-12">
      {stage.backdrop === "math" && <MathBackdrop />}
      <div className="relative max-w-[900px] text-center">
        {lines.map((line, index) => (
          <Fragment key={line.text}>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={T(line.at, 1.7)}
              className={[
                "font-serif-display font-light leading-[1.45]",
                line.emphasis ? "text-white" : "text-white/80",
                line.grand
                  ? compact
                    ? "mt-8 text-[23px] md:text-[32px] lg:text-[38px]"
                    : "mt-12 text-[30px] md:text-[42px] lg:text-[48px]"
                  : compact
                    ? "text-[19px] md:text-[27px] lg:text-[32px]"
                    : "text-[26px] md:text-[36px] lg:text-[42px]",
                line.emphasis && !line.grand ? "mt-7" : "",
              ].join(" ")}
            >
              {render(line.text)}
            </motion.p>

            {index === visualAfter && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={T(line.at + 0.8, 1.4)}
                className="mx-auto mt-5 w-full max-w-[520px] md:mt-7 md:max-w-[620px]"
              >
                <NeuronTrio />
              </motion.div>
            )}
          </Fragment>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(hintAt, 1.4)}
        className="absolute bottom-10 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
