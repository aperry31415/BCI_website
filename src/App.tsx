import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BeginScreen } from "./intro/BeginScreen";
import { NarrativeScreen } from "./intro/NarrativeScreen";
import { AnatomyScene } from "./intro/AnatomyScene";
import { VideoScene } from "./intro/VideoScene";
import { DefineScene } from "./intro/DefineScene";
import { ArrayScene } from "./intro/ArrayScene";
import { RecordScene } from "./intro/RecordScene";
import { VectorFormScene } from "./intro/VectorFormScene";
import { ProjectScene } from "./intro/ProjectScene";
import { PopulationScene } from "./intro/PopulationScene";
import { DecodeScene } from "./intro/DecodeScene";
import { OutroScene } from "./intro/OutroScene";
import { Chrome } from "./intro/Chrome";
import { STAGES } from "./intro/stages";
import { InstantContext } from "./intro/instant";
import { stepGate } from "./intro/steps";

const ADVANCE_KEYS = [" ", "Spacebar", "ArrowRight", "Enter"];

export default function App() {
  const [stage, setStage] = useState(0);
  // going back is a hard cut, so you can scrub to the slide you want
  const [back, setBack] = useState(false);
  const lockUntil = useRef(0);

  const stageRef = useRef(0);

  const go = useCallback((delta: number) => {
    if (performance.now() < lockUntil.current) return;
    // a slide that builds itself in pieces gets the forward key first
    if (delta > 0 && stepGate.advance()) {
      lockUntil.current = performance.now() + 240;
      return;
    }
    const current = stageRef.current;
    const next = Math.max(0, Math.min(STAGES.length - 1, current + delta));
    if (next === current) return;
    stageRef.current = next;
    setBack(delta < 0);
    setStage(next);
    // forward transitions have to finish; the opening scroll runs longest
    lockUntil.current = performance.now() + (delta < 0 ? 140 : current === 0 ? 1400 : 900);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      // let the video's own controls keep their keyboard shortcuts
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "VIDEO" || tag === "INPUT" || tag === "TEXTAREA") return;
      if (ADVANCE_KEYS.includes(e.key)) {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const current = STAGES[stage];
  const isBegin = current.kind === "begin";
  // not zero: AnimatePresence never fires onComplete for a 0s exit, so the
  // outgoing slide would stay on screen forever
  const instant = { duration: 0.02 };

  return (
    <main
      id="shell"
      className={`relative h-dvh w-screen overflow-hidden bg-black${
        current.forceDark ? " force-dark" : ""
      }`}
    >
      <Chrome />
      {/* `custom` is how the *outgoing* slide learns we are going backwards: once a
          child is removed its props are frozen, so exit has to be a variant that
          AnimatePresence re-evaluates with the current direction. */}
      <AnimatePresence mode="wait" custom={back}>
        <motion.div
          key={current.sceneKey ?? current.id}
          className="absolute inset-0"
          custom={back}
          variants={{
            shown: (goingBack: boolean) => ({
              opacity: 1,
              transition: goingBack
                ? instant
                : { duration: 1.2, delay: 0.55, ease: "easeOut" },
            }),
            gone: (goingBack: boolean) =>
              goingBack
                ? { opacity: 0, transition: instant }
                : isBegin
                  ? { y: "-100%", transition: { duration: 1.25, ease: [0.72, 0, 0.3, 1] } }
                  : { opacity: 0, transition: { duration: 0.85, ease: "easeIn" } },
          }}
          initial={back ? { opacity: 1 } : { opacity: 0 }}
          animate="shown"
          exit="gone"
        >
          <InstantContext.Provider value={back}>
          {current.kind === "begin" && <BeginScreen onBegin={() => go(1)} />}
          {current.kind === "narrative" && <NarrativeScreen stage={current} />}
          {current.kind === "anatomy" && <AnatomyScene phase={current.phase!} />}
          {current.kind === "video" && <VideoScene />}
          {current.kind === "define" && <DefineScene />}
          {current.kind === "array" && <ArrayScene />}
          {current.kind === "record" && <RecordScene phase={current.recPhase!} />}
          {current.kind === "vectorform" && <VectorFormScene />}
          {current.kind === "project" && <ProjectScene />}
          {current.kind === "population" && <PopulationScene />}
          {current.kind === "decode" && <DecodeScene />}
          {current.kind === "outro" && <OutroScene />}
          </InstantContext.Provider>
        </motion.div>
      </AnimatePresence>
    </main>
  );
}
