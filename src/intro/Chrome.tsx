import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ambience } from "./ambience";

const THEME_KEY = "bci-theme";

function readTheme(): "dark" | "light" {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyStoredTheme() {
  document.documentElement.dataset.theme = readTheme();
}

/* ------------------------------------------------------------------ icons */

/** A real cog: teeth that sit on the rim, not rays that float off it. */
function cogPath(teeth = 8, rIn = 6.9, rOut = 10.1, duty = 0.44) {
  const step = (Math.PI * 2) / teeth;
  const p = (a: number, r: number) =>
    `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const s = a - (duty * step) / 2;
    const e = a + (duty * step) / 2;
    const nextS = a + step - (duty * step) / 2;
    d += `${i === 0 ? `M ${p(s, rIn)}` : `L ${p(s, rIn)}`}`;
    d += ` L ${p(s, rOut)} A ${rOut} ${rOut} 0 0 1 ${p(e, rOut)} L ${p(e, rIn)}`;
    d += ` A ${rIn} ${rIn} 0 0 1 ${p(nextS, rIn)}`;
  }
  return `${d} Z`;
}
const COG = cogPath();

function Cog() {
  return (
    <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" aria-hidden="true">
      <path d={COG} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Sun() {
  return (
    <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 2.2v3M12 18.8v3M21.8 12h-3M5.2 12h-3M18.93 5.07l-2.12 2.12M7.19 16.81l-2.12 2.12M18.93 18.93l-2.12-2.12M7.19 7.19 5.07 5.07"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Moon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" aria-hidden="true">
      <path
        d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** a ring that chases its own tail while the track downloads */
function Spinner() {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      className="absolute h-[30px] w-[30px]"
      fill="none"
      aria-hidden="true"
      animate={{ rotate: 360 }}
      transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
    >
      <circle
        cx="12"
        cy="12"
        r="10.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="17 49"
        opacity="0.85"
      />
    </motion.svg>
  );
}

function Speaker({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" aria-hidden="true">
      <path
        d="M4 9.2h3.3L12 5.4v13.2l-4.7-3.8H4z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="m16 9.5 4 5M20 9.5l-4 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      ) : (
        <path
          d="M15.6 9.1a4 4 0 0 1 0 5.8M18.2 6.8a7.5 7.5 0 0 1 0 10.4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ chrome */

/** the control strip in the top-left: sound, and everything behind the cog */
export function Chrome() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(readTheme);
  const prefs = useSyncExternalStore(
    (fn) => ambience.subscribe(fn),
    () => ambience.prefs,
  );
  const loading = useSyncExternalStore(
    (fn) => ambience.subscribe(fn),
    () => ambience.loading,
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* nothing to do */
    }
  }, [theme]);

  // the first touch of the page is the gesture the audio context needs
  useEffect(() => {
    const wake = () => {
      if (!ambience.prefs.muted) ambience.start();
    };
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  // escape closes the panel as well as a click outside it
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const btn =
    "relative grid h-[34px] w-[34px] place-items-center rounded-full border-[1.6px] border-white/35 text-white/75 transition-colors hover:border-white/70 hover:text-white";
  const bulge = { scale: 1.14 };
  const press = { scale: 0.95 };
  const springy = { type: "spring" as const, stiffness: 420, damping: 24 };

  const light = theme === "light";

  return (
    <>
      {/* clicking anywhere else puts the panel away */}
      {open && (
        <div className="fixed inset-0 z-40" onPointerDown={() => setOpen(false)} aria-hidden="true" />
      )}

      <div className="pointer-events-none absolute left-4 top-4 z-50 select-none md:left-6 md:top-5">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <motion.button
            type="button"
            aria-label="Settings"
            className={btn}
            whileHover={bulge}
            whileTap={press}
            transition={springy}
            onClick={() => setOpen((o) => !o)}
          >
            <Cog />
          </motion.button>

          <motion.button
            type="button"
            aria-label={prefs.muted ? "Unmute" : "Mute"}
            className={btn}
            whileHover={bulge}
            whileTap={press}
            transition={springy}
            onClick={() => ambience.setMuted(!prefs.muted)}
          >
            {loading && <Spinner />}
            <Speaker muted={prefs.muted} />
          </motion.button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              style={{ transformOrigin: "top left" }}
              className="pointer-events-auto mt-2.5 w-[290px] rounded-lg border-[1.5px] border-white/20 bg-black/90 px-5 py-4.5 backdrop-blur"
            >
              <p className="text-[10.5px] tracking-[0.24em] text-white/40">SETTINGS</p>

              <label className="mt-4 block">
                <div className="flex justify-between text-[13px] text-white/65">
                  <span>volume</span>
                  <span className="tabular-nums text-white/85">
                    {Math.round(prefs.volume * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(prefs.volume * 100)}
                  onChange={(e) => ambience.setVolume(Number(e.target.value) / 100)}
                  className="mt-2 w-full"
                  style={{ accentColor: "#6cc5ff" }}
                />
              </label>

              <motion.button
                type="button"
                onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                whileHover={{ x: 1 }}
                className="mt-4 flex w-full items-center justify-between rounded-md border-[1.5px] border-white/20 px-3 py-2.5 text-[13px] text-white/65 transition-colors hover:border-white/45 hover:text-white"
              >
                <span>{light ? "light mode" : "dark mode"}</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={light ? "sun" : "moon"}
                    initial={{ opacity: 0, rotate: -70, scale: 0.6 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 70, scale: 0.6 }}
                    transition={{ duration: 0.22 }}
                    className="grid place-items-center"
                    style={{ color: light ? "#ffd27a" : "#9fc4ff" }}
                  >
                    {light ? <Sun /> : <Moon />}
                  </motion.span>
                </AnimatePresence>
              </motion.button>

              <p className="mt-4 text-[11.5px] leading-[1.65] text-white/35">
                ← → or SPACE moves between slides.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
