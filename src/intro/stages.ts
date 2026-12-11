export interface Line {
  text: string;
  /** seconds after the stage mounts that this line begins to appear */
  at: number;
  /** brighter, set apart from the line above */
  emphasis?: boolean;
  /** larger type — for a line that should land hard */
  grand?: boolean;
}

export type Phase = "sensory" | "motor";

export interface Stage {
  id: string;
  kind:
    | "begin"
    | "narrative"
    | "anatomy"
    | "video"
    | "define"
    | "array"
    | "record"
    | "vectorform"
    | "project"
    | "population"
    | "decode"
    | "outro";
  lines?: Line[];
  phase?: Phase;
  /** which half of the recording scene: collecting the data, or fitting it */
  recPhase?: "record" | "fit";
  /** an illustration dropped in after the line at this index */
  visual?: "neurons";
  visualAfter?: number;
  /** stages sharing a sceneKey stay mounted across the transition between them */
  sceneKey?: string;
  /** some slides only work on black — light mode leaves these alone */
  forceDark?: boolean;
  /** faint maths drifting behind the words */
  backdrop?: "math";
}

export const STAGES: Stage[] = [
  { id: "begin", kind: "begin" },
  {
    id: "dark",
    kind: "narrative",
    forceDark: true,
    lines: [
      { text: "This is what the world looks like to your brain.", at: 0.9 },
      { text: "Complete darkness.", at: 3.2, emphasis: true },
    ],
  },
  {
    id: "locked",
    kind: "narrative",
    forceDark: true,
    lines: [
      {
        text: "Your brain is locked away inside the plating of your skull, where no light can enter.",
        at: 0.9,
      },
      { text: "Yet, it sees.", at: 3.6, emphasis: true, grand: true },
    ],
  },
  { id: "sensory", kind: "anatomy", phase: "sensory", sceneKey: "anatomy" },
  { id: "motor", kind: "anatomy", phase: "motor", sceneKey: "anatomy" },
  {
    id: "challenge",
    kind: "narrative",
    visual: "neurons",
    visualAfter: 1,
    lines: [
      {
        text: "Therefore, your brain is constantly interfacing with the world — taking it in, acting on it.",
        at: 0.9,
      },
      {
        text: "That flow of information is written in the firing of brain cells, sealed inside your cranium.",
        at: 3.6,
        emphasis: true,
      },
      { text: "So how do we tap into that information?", at: 7.4, emphasis: true, grand: true },
    ],
  },
  { id: "neuralink", kind: "video" },
  { id: "define", kind: "define" },
  {
    id: "math-ahead",
    kind: "narrative",
    backdrop: "math",
    lines: [
      {
        text: "BCIs take highly specialized neurosurgery, and an understanding of both engineering and biology. But none of it would be possible without *math*.",
        at: 0.9,
      },
      {
        text: "We'll now dive into some of the early mathematical ideas that BCIs are built on — and how we think about information carried by whole populations of neurons.",
        at: 4.6,
        emphasis: true,
      },
      { text: "Buckle your mathematical seatbelts.", at: 9, emphasis: true, grand: true },
    ],
  },
  { id: "array", kind: "array" },
  { id: "record", kind: "record", recPhase: "record", sceneKey: "record" },
  { id: "fit", kind: "record", recPhase: "fit", sceneKey: "record" },
  { id: "vector-form", kind: "vectorform" },
  { id: "project", kind: "project", sceneKey: "pvector" },
  { id: "population", kind: "population", sceneKey: "pvector" },
  {
    id: "apply",
    kind: "narrative",
    lines: [
      {
        text: "We'll now apply that math to our goal of predicting cursor movement.",
        at: 0.9,
      },
      { text: "Ready?", at: 3.2, emphasis: true, grand: true },
    ],
  },
  { id: "decode", kind: "decode" },
  { id: "outro", kind: "outro" },
];
