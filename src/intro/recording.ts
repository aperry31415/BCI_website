/**
 * The one cell the viewer records from, and the data they collect.
 *
 * The recording slide writes here and the slides after it read back, so the
 * curve that gets fitted is genuinely the viewer's own data. If they skipped
 * ahead, `ensureSamples` stands in a synthetic session so nothing is empty.
 */

export const CELL = {
  /** preferred direction, degrees */
  pd: 75,
  /** baseline rate, spikes/s */
  b0: 28,
  /** modulation depth, spikes/s */
  b1: 17,
  /** s.d. of the trial-to-trial noise */
  noise: 4.2,
};

export const RATE_MAX = 55;

export interface Sample {
  deg: number;
  rate: number;
}

export const RECORDING: { samples: Sample[]; real: boolean } = {
  samples: [],
  real: false,
};

/** mean rate for a direction, before noise */
export function meanRate(deg: number) {
  return CELL.b0 + CELL.b1 * Math.cos(((deg - CELL.pd) * Math.PI) / 180);
}

/** Box–Muller, so the same direction gives a different rate every time */
export function noisyRate(deg: number) {
  const u = Math.random() || 1e-9;
  const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  return Math.max(0, meanRate(deg) + g * CELL.noise);
}

/** a stand-in session, for anyone who jumped straight to the later slides */
export function ensureSamples(n = 190) {
  if (RECORDING.samples.length >= 40) return RECORDING.samples;
  const out: Sample[] = [];
  for (let i = 0; i < n; i++) {
    const deg = (i / n) * 360 + (Math.random() - 0.5) * 9;
    out.push({ deg: (deg + 360) % 360, rate: noisyRate(deg) });
  }
  RECORDING.samples = out;
  return out;
}
