import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useTiming } from "./instant";
import { ambience } from "./ambience";

/**
 * Drop the clip at `public/neuralink-gta6.mp4` and it plays here, opening at
 * START_AT with the scrubber free to go back. Without that file the scene falls
 * back to a card linking out to the original post.
 */
const VIDEO_SRC = `${import.meta.env.BASE_URL}neuralink-gta6.mp4`;
const POST_URL = "https://x.com/neuralink/status/2123890949029818800";
const START_AT = 62; // 1:02

export function VideoScene() {
  const { T } = useTiming();
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // the clip has its own sound; leaving the slide lets the music back up
  useEffect(() => () => ambience.setDucked(false), []);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6">
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(0.5, 1.3)}
        className="font-serif-display mb-7 max-w-[820px] text-center text-[19px] font-light leading-[1.5] text-white/85 md:text-[25px]"
      >
        Like this:
        <br />
        this is a paralyzed man playing a video game{" "}
        <em className="font-normal italic text-white">with his mind</em>
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={T(1, 1.4)}
        className="w-full max-w-[860px]"
      >
        <div
          className="overflow-hidden rounded-xl"
          style={{
            border: "1px solid rgba(255,255,255,0.14)",
            boxShadow: "0 0 70px rgba(120,160,255,0.09)",
          }}
        >
          {failed ? (
            <a
              href={POST_URL}
              target="_blank"
              rel="noreferrer"
              className="flex aspect-video w-full flex-col items-center justify-center gap-5 bg-white/[0.03] transition hover:bg-white/[0.06]"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full border border-white/30">
                <svg width="20" height="24" viewBox="0 0 20 24" fill="none" aria-hidden="true">
                  <path d="M3 2 L18 12 L3 22 Z" fill="rgba(255,255,255,0.85)" />
                </svg>
              </span>
              <span className="px-8 text-center text-[14.5px] leading-[1.6] text-white/60">
                Clip not bundled with the site yet — watch it on X
                <span className="ml-1 text-white/90">&#8599;</span>
              </span>
            </a>
          ) : (
            <video
              ref={videoRef}
              className="keep-colour block aspect-video w-full bg-black"
              controls
              playsInline
              preload="metadata"
              src={VIDEO_SRC}
              onError={() => setFailed(true)}
              onPlay={() => ambience.setDucked(true)}
              onPause={() => ambience.setDucked(false)}
              onEnded={() => ambience.setDucked(false)}
              onLoadedMetadata={() => {
                const el = videoRef.current;
                if (el && el.duration > START_AT) el.currentTime = START_AT;
              }}
            />
          )}
        </div>

        <p className="mt-4 text-center text-[13px] leading-[1.6] text-white/40">
          A Neuralink trial participant, paralyzed by a spinal cord injury, playing Grand Theft
          Auto VI with his thoughts.{" "}
          <a href={POST_URL} target="_blank" rel="noreferrer" className="text-white/60 underline-offset-2 hover:underline">
            Neuralink, November 2026
          </a>
          . The device is investigational and not approved by the FDA.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={T(3, 1.2)}
        className="absolute bottom-10 left-0 right-0 flex justify-center"
      >
        <span className="breathe text-[12.5px] tracking-[0.22em] text-white">
          [press SPACE to continue]
        </span>
      </motion.div>
    </div>
  );
}
