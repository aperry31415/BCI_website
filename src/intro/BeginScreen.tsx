import { motion } from "framer-motion";
import { NeuronField } from "./NeuronField";

export function BeginScreen({ onBegin }: { onBegin: () => void }) {
  return (
    <div className="relative h-full w-full">
      <NeuronField className="absolute inset-0 h-full w-full" />

      <motion.h1
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.8, delay: 0.4, ease: "easeOut" }}
        className="font-serif-display pointer-events-none absolute left-0 right-0 top-[11vh] z-10 px-8 text-center text-[23px] font-light leading-[1.3] tracking-[0.005em] text-white/90 md:text-[31px] lg:text-[35px]"
      >
        How Math Allows Us to Communicate With the Brain
      </motion.h1>

      <div className="pointer-events-none relative z-10 flex h-full translate-y-[7vh] flex-col items-center justify-center gap-14">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.6, delay: 1.3, ease: "easeOut" }}
          className="font-serif-display text-[34px] font-light tracking-[-0.01em] text-white md:text-[46px]"
        >
          Let's begin
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.4, delay: 2.2, ease: "easeOut" }}
          className="pointer-events-auto"
        >
          <motion.button
            type="button"
            onClick={onBegin}
            aria-label="Begin"
            className="group relative grid h-[132px] w-[132px] place-items-center rounded-full text-white outline-none"
            animate={{ y: [0, 9, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <span
              className="absolute inset-0 scale-[0.84] rounded-full border border-white/35 opacity-0 transition-all duration-500 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
              aria-hidden="true"
            />
            <span className="transition-transform duration-500 ease-out group-hover:scale-[1.22] group-focus-visible:scale-[1.22]">
              <svg width="38" height="54" viewBox="0 0 38 54" fill="none" aria-hidden="true">
                <path
                  d="M19 4 L19 43"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                <path
                  d="M6.5 31.5 L19 45 L31.5 31.5"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </motion.button>
        </motion.div>
      </div>
    </div>
  );
}
