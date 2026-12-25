import {
  AbpDamping,
  EcgRhythm,
  EvaluatedVitals,
  MonitorSettings,
  RespPattern,
  resolveEtco2Pattern,
} from '../types/vital';
import { POST_SHOCK_PAUSE_SEC } from './scenarioEvaluator';

export type EcgLead = MonitorSettings['ecgLeadLabel'];

export interface WaveformSample {
  ecg: number; // mV, roughly -1.0 to +2.0
  abp: number; // mmHg, 0 to 200
  pleth: number; // normalized 0.0 to 1.0
  resp: number; // normalized -1.0 to +1.0
  etco2: number; // mmHg, 0 to 60
  rPeak: boolean; // true on heartbeat R-peak sample
  pulsePeak: boolean; // true on mechanical peripheral (pleth) pulse upstroke
  syncMarker: boolean; // true on R-peak when SYNC cardioversion sensing is active
}

/**
 * Morphology family of a single ventricular beat. Each beat keeps its own kind so a
 * rhythm change swaps morphology cleanly at the next beat boundary.
 */
type BeatKind =
  | 'sinus'
  | 'svt'
  | 'afib'
  | 'aflutter'
  | 'vtach'
  | 'escape'
  | 'avb2_m1'
  | 'avb2_m2'
  | 'pvc'
  | 'paced'
  | 'hyperk'
  | 'agonal'
  | 'alternans';

interface BeatInfo {
  kind: BeatKind;
  rhythm: EcgRhythm;
  /** Mechanical stroke-volume scale for the ABP / Pleth pulse of this beat */
  pulseScale: number;
  /** Beat-specific PR interval (seconds) for 2nd-degree AV block */
  prSec?: number;
  /** Non-conducted (orphan) P-wave offset after this beat's R-peak (seconds) */
  droppedPAtSec?: number;
  /** Beat-specific QRS amplitude scale (Electrical Alternans) */
  qrsScale?: number;
  /** Stage progression 0..1 for Agonal progressive widening & fading */
  agonalProg?: number;
  /** ABP line damping locked at beat onset so stage switches never step mid-beat */
  abpDamping?: AbpDamping;
}

/**
 * Per-lead amplitude gains for each ECG component (relative to Lead II).
 * wide = whole wide ventricular complex (VT / PVC / paced / escape); negative = inverted.
 */
interface LeadGains {
  p: number;
  q: number;
  r: number;
  s: number;
  st: number;
  t: number;
  wide: number;
  fwave: number;
}

const LEAD_GAINS: Record<EcgLead, LeadGains> = {
  II: { p: 1, q: 1, r: 1, s: 1, st: 1, t: 1, wide: 1, fwave: 1 },
  I: { p: 0.7, q: 0.8, r: 0.72, s: 0.6, st: 0.5, t: 0.75, wide: 0.8, fwave: 0.7 },
  III: { p: 0.55, q: 1.1, r: 0.62, s: 0.7, st: 1.1, t: 0.5, wide: 0.9, fwave: 0.9 },
  // V1: small r, deep S (rS), small inverted T, wide complexes predominantly negative
  V1: { p: 0.6, q: 0, r: 0.22, s: 3.4, st: 0.7, t: -0.35, wide: -0.78, fwave: 1.6 },
  // V5: tall R, small S, upright T
  V5: { p: 0.8, q: 1.2, r: 1.22, s: 0.4, st: 0.8, t: 1.2, wide: 1.05, fwave: 0.6 },
};

/** R-wave → start of radial arterial upstroke (electromechanical delay + aorto-radial transit) */
const ABP_DELAY_SEC = 0.09;
/** R-wave → start of fingertip plethysmogram upstroke */
const PLETH_DELAY_SEC = 0.2;
/** Ventricular pacing spike precedes the paced R-wave peak by ~75 ms */
const PACER_SPIKE_LEAD_SEC = 0.075;
/** Independent atrial rate during complete (3rd degree) AV block */
const AVB3_ATRIAL_PERIOD_SEC = 60 / 76;
/** Default transcutaneous pacing rate when running non-capturing spikes over another rhythm */
const DEFAULT_TCP_PERIOD_SEC = 60 / 70;

/** Fraction of the respiratory cycle spent in inspiration (I:E ≈ 1:1.8) */
const INSP_FRACTION = 0.36;

function gaussian(x: number, mu: number, sigma: number, amp: number): number {
  const z = (x - mu) / sigma;
  return amp * Math.exp(-0.5 * z * z);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smooth01(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Deterministic pseudo-noise so scrubbing/replaying produces smooth, realistic artifacts
 */
function smoothNoise(t: number, seed: number): number {
  return (
    Math.sin(t * 17.3 + seed) * 0.45 +
    Math.sin(t * 31.7 + seed * 2.1) * 0.35 +
    Math.sin(t * 59.1 + seed * 3.7) * 0.2
  );
}

/**
 * Rough high-frequency electrode friction / EMG burst noise during manual chest compressions
 */
function roughFrictionNoise(t: number): number {
  return (
    Math.sin(t * 83.4) * 0.35 +
    Math.sin(t * 137.9 + 1.3) * 0.3 +
    Math.sin(t * 211.7 + 2.7) * 0.2 +
    Math.sin(t * 47.2 + Math.sin(t * 13.5) * 2.1) * 0.15
  );
}

function kindForRhythm(rhythm: EcgRhythm): BeatKind {
  switch (rhythm) {
    case 'SVT':
      return 'svt';
    case 'AFIB':
      return 'afib';
    case 'AFLUTTER':
      return 'aflutter';
    case 'VTACH':
      return 'vtach';
    case 'AV_BLOCK_2_M1':
      return 'avb2_m1';
    case 'AV_BLOCK_2_M2':
      return 'avb2_m2';
    case 'AV_BLOCK_3':
      return 'escape';
    case 'PACED':
      return 'paced';
    case 'HYPERKALEMIA':
      return 'hyperk';
    case 'AGONAL':
      return 'agonal';
    case 'ELECTRICAL_ALTERNANS':
      return 'alternans';
    default:
      // NSR, SINUS_TACHY, SINUS_BRADY, STEMI, PEA and the sinus beats of PVC
      return 'sinus';
  }
}

/** Continuous chaotic/flat rhythms that do not schedule discrete R-waves */
function isNonBeatRhythm(rhythm: EcgRhythm): boolean {
  return (
    rhythm === 'VFIB' ||
    rhythm === 'FINE_VFIB' ||
    rhythm === 'TORSADES' ||
    rhythm === 'ASYSTOLE'
  );
}

/** Rhythms onto which the optional `pvcActive` ectopy overlay may be applied */
function canOverlayPvc(rhythm: EcgRhythm): boolean {
  return (
    !isNonBeatRhythm(rhythm) &&
    rhythm !== 'VTACH' &&
    rhythm !== 'PACED' &&
    rhythm !== 'PVC' &&
    rhythm !== 'AGONAL' &&
    rhythm !== 'AV_BLOCK_2_M1' &&
    rhythm !== 'AV_BLOCK_2_M2'
  );
}

/** Systolic-time scale: ejection shortens (≈√RR) as heart rate rises */
function systolicScale(rrSec: number): number {
  return clamp(Math.sqrt(rrSec / 0.8), 0.62, 1.3);
}

export class WaveformSynthesizer {
  // --- Ventricular beat scheduler (all times in seconds) ---
  private tSinceR = 0.5; // time since the most recent R-wave
  private lastRR = 0; // R(k-1) → R(k); 0 = no previous beat
  private nextRR = Infinity; // R(k) → R(k+1) scheduled interval
  private prevBeat: BeatInfo | null = null; // beat at R(k-1)
  private lastBeat: BeatInfo | null = null; // beat at R(k)
  private nextBeat: BeatInfo | null = null; // scheduled beat at R(k+1)
  private beatCounter = 0;
  private avb2Cycle = 0;
  private pendingSpikeRebound = false;
  private pacerT = 0; // independent TCP spike clock for failure-to-capture over non-PACED rhythms
  private torsadesPhase = 0; // continuous polymorphic VT oscillator phase

  private atrialT = 0; // time since last independent P-wave (3rd degree AV block)
  private respPhase = 0; // 0..1 per breath (0 = start of inspiration)

  private cprPhase = 0; // 0..1 per chest compression
  private cprCount = 0;
  private cprRateFactor = 1.0;
  private cprAmpFactor = 1.0;
  private cprPeakPos = 0.32;
  private cprNotchAmp = 0.15;
  private cprBaseline = 0;
  private cprBaselineTarget = 0;

  private sampleIndex = 0;
  private emgState = 0;
  private lastAbp: number | null = null;
  private lastPleth: number | null = null;
  private lastEtco2: number | null = null;
  private paradoxBlend = 0;
  private overdampBlend = 0;

  public reset(seedTimeSec = 0): void {
    this.tSinceR = 0.3 + hash01(seedTimeSec * 3.7 + 1.3) * 0.4;
    this.lastRR = 0;
    this.nextRR = Infinity;
    this.prevBeat = null;
    this.lastBeat = null;
    this.nextBeat = null;
    this.beatCounter = Math.floor(seedTimeSec * 2);
    this.avb2Cycle = 0;
    this.pendingSpikeRebound = false;
    this.pacerT = (seedTimeSec % DEFAULT_TCP_PERIOD_SEC);
    this.torsadesPhase = seedTimeSec * 22;
    this.atrialT = ((seedTimeSec * 1.25) % 1) * AVB3_ATRIAL_PERIOD_SEC;
    this.respPhase = (seedTimeSec * 0.25) % 1;
    this.cprPhase = 0;
    this.cprCount = Math.floor(seedTimeSec * 2);
    this.cprRateFactor = 1.0;
    this.cprAmpFactor = 1.0;
    this.cprPeakPos = 0.32;
    this.cprNotchAmp = 0.12;
    this.cprBaseline = 0;
    this.cprBaselineTarget = 0;
    this.sampleIndex = Math.floor(seedTimeSec * 240) % 1_000_000;
    this.emgState = 0;
    this.lastAbp = null;
    this.lastPleth = null;
    this.lastEtco2 = null;
    this.paradoxBlend = 0;
    this.overdampBlend = 0;
  }

  public step(vitals: EvaluatedVitals, dt: number, lead: EcgLead = 'II'): WaveformSample {
    const t = vitals.timeSec;
    const rhythm = vitals.rhythm;
    const leadOff = vitals.artifacts.ecgLeadOff;
    const shockPauseSec = vitals.shockPauseSec ?? POST_SHOCK_PAUSE_SEC;

    // 1. Ventricular beat scheduling
    // Right after defibrillation, global depolarization + amplifier recovery produces a
    // ~1.9s stunning pause (or ~0.65s for synchronized cardioversion on a perfusing rhythm).
    const inPostShockPause =
      vitals.shockElapsedSec !== null && vitals.shockElapsedSec < shockPauseSec;

    const agonalStandstill = rhythm === 'AGONAL' && vitals.hr <= 0;
    const effectiveHr =
      inPostShockPause || isNonBeatRhythm(rhythm) || agonalStandstill
        ? 0
        : rhythm === 'AGONAL'
          ? Math.max(8, vitals.hr)
          : Math.max(20, vitals.hr || 60);

    // First 1-2 beats right after arrest post-shock pause start slightly slower
    const postShockRateScale =
      vitals.shockElapsedSec !== null &&
      shockPauseSec >= 1.2 &&
      vitals.shockElapsedSec >= shockPauseSec &&
      vitals.shockElapsedSec < shockPauseSec + 1.6
        ? 0.72 + 0.28 * ((vitals.shockElapsedSec - shockPauseSec) / 1.6)
        : 1.0;

    const baseRR = effectiveHr > 0 ? 60 / (effectiveHr * postShockRateScale) : Infinity;

    this.tSinceR += dt;
    let rPeak = false;
    let pacerSpike = false;

    if (effectiveHr <= 0) {
      // Ventricular standstill / fibrillation / polymorphic TdP: cancel any pending organized beat
      this.nextBeat = null;
      this.nextRR = Infinity;
    } else {
      if (this.nextBeat === null || !Number.isFinite(this.nextRR)) {
        // (Re)start organized activity: first R ~0.2s later so a leading P-wave can be drawn.
        this.prevBeat = null;
        this.lastRR = 0;
        if (this.tSinceR > 0.55 || vitals.shockElapsedSec !== null) {
          this.lastBeat = null;
          this.tSinceR = 0;
        }
        const initialKind = kindForRhythm(rhythm);
        this.nextBeat = this.makeBeat(initialKind, rhythm, 1.0, vitals);
        this.nextRR = this.tSinceR + 0.2;
      } else if (
        this.nextRR - this.tSinceR > baseRR * (rhythm === 'PACED' && vitals.artifacts.pacingNoCapture ? 3.5 : 1.7)
      ) {
        // Abrupt heart-rate jump (e.g. brady → tachy): don't wait out a stale long R-R interval
        this.nextRR = this.tSinceR + baseRR;
      }

      // Pacing spike emitted cleanly before each paced QRS (and at non-captured intervals if pacingNoCapture)
      if (this.nextBeat && this.nextBeat.kind === 'paced') {
        const toNext = this.nextRR - this.tSinceR;
        if (toNext + dt > PACER_SPIKE_LEAD_SEC && toNext <= PACER_SPIKE_LEAD_SEC) {
          pacerSpike = true;
        } else if (vitals.artifacts.pacingNoCapture) {
          // 2 non-captured spikes during the 3x interval before the 3rd capturing spike
          for (const k of [1, 2]) {
            const target = k * baseRR + PACER_SPIKE_LEAD_SEC;
            if (toNext + dt > target && toNext <= target) {
              pacerSpike = true;
            }
          }
        }
      }

      if (this.tSinceR >= this.nextRR) {
        this.fireBeat(vitals, baseRR);
        rPeak = !leadOff;
      }
    }

    // Complete Failure-to-Capture TCP spikes marching over any non-PACED rhythm (e.g., AVB3, Brady, Asystole)
    if (vitals.artifacts.pacingNoCapture && rhythm !== 'PACED' && !inPostShockPause) {
      const prevPacerT = this.pacerT;
      this.pacerT += dt;
      if (this.pacerT >= DEFAULT_TCP_PERIOD_SEC) {
        this.pacerT -= DEFAULT_TCP_PERIOD_SEC;
        pacerSpike = true;
      } else if (prevPacerT === 0 && this.pacerT > 0) {
        // normal advance
      }
    }

    // Advance continuous polymorphic VT (Torsades de Pointes) phase
    if (rhythm === 'TORSADES') {
      const tdRate = clamp(vitals.hr || 225, 180, 260) / 60;
      const rateWobble = 1 + 0.08 * Math.sin(t * 2.1);
      this.torsadesPhase += Math.PI * 2 * tdRate * rateWobble * dt;
    }

    // Independent atrial P-wave clock for Complete Heart Block (3rd degree AVB)
    this.atrialT += dt;
    if (this.atrialT >= AVB3_ATRIAL_PERIOD_SEC) this.atrialT -= AVB3_ATRIAL_PERIOD_SEC;

    // 2. Advance respiratory phase
    const respPattern: RespPattern = vitals.artifacts.respPattern ?? 'normal';
    const effectiveRr =
      respPattern === 'agonal_gasp'
        ? Math.min(8, Math.max(vitals.rr > 0 ? vitals.rr : 5, 4))
        : vitals.rr;
    const breathsPerSec = effectiveRr > 0 ? effectiveRr / 60 : 0;
    this.respPhase = (this.respPhase + breathsPerSec * dt) % 1;

    // 3. Advance manual CPR compression phase with human cadence & depth variability
    this.advanceCpr(vitals, t, dt);

    // 4. Synthesize ECG (noise generator is stateful: always advance it once per sample)
    const noise = this.ecgNoise(t, vitals.artifacts.motionNoise);
    let ecg = leadOff ? 0 : this.computeEcg(vitals, t, baseRR, lead, LEAD_GAINS[lead]) + noise;

    if (!leadOff) {
      if (pacerSpike) {
        ecg += 1.64;
        this.pendingSpikeRebound = true;
      } else if (this.pendingSpikeRebound) {
        ecg -= 0.34;
        this.pendingSpikeRebound = false;
      }
    } else {
      this.pendingSpikeRebound = false;
    }

    // 5a. Seizure / Rigor Shivering Tremor Artifact (Pseudo-VT on ECG while ABP & Pleth stay clean!)
    if (vitals.artifacts.seizureTremor && !leadOff) {
      const tremEnv = 0.72 + 0.28 * Math.sin(t * 2.3 + 0.8);
      const tremWave =
        (Math.sin(t * 31.8 + Math.sin(t * 2.1) * 1.4) * 0.72 +
          Math.sin(t * 63.6 - 0.6) * 0.24 +
          roughFrictionNoise(t) * 0.16) *
        tremEnv;
      ecg = ecg * 0.45 + tremWave;
    }

    // 5b. Add realistic manual human-hand CPR chest compression artifact onto ECG
    if (vitals.artifacts.cprActive && !leadOff) {
      const cp = this.cprPhase;
      const pushPeak = gaussian(cp, this.cprPeakPos, 0.11, 1.05 * this.cprAmpFactor);
      const recoilDip = gaussian(
        cp,
        Math.min(0.86, this.cprPeakPos + 0.27),
        0.13,
        -0.78 * this.cprAmpFactor
      );
      const handShift = gaussian(cp, Math.min(0.92, this.cprPeakPos + 0.45), 0.09, this.cprNotchAmp);
      // High-frequency skin/electrode friction bursts strongest right during chest compression
      const forceEnvelope = 0.25 + 0.75 * gaussian(cp, this.cprPeakPos, 0.18, 1.0);
      const frictionNoise =
        roughFrictionNoise(t) * 0.24 * forceEnvelope + smoothNoise(t, 9.1) * 0.18;
      const slowSway = Math.sin(t * 1.15) * 0.16;

      const cprWave =
        pushPeak + recoilDip + handShift + this.cprBaseline + slowSway + frictionNoise;
      ecg = ecg * 0.38 + cprWave;
    }

    // 6. Defibrillation / Cardioversion shock spike + ECG amplifier recovery
    if (vitals.shockElapsedSec !== null && !leadOff) {
      const s = vitals.shockElapsedSec;
      if (s < 0.028) {
        ecg = 2.0; // narrow high-voltage discharge spike (~28ms)
      } else if (s < 0.068) {
        ecg = -1.1; // brief negative capacitor rebound (~40ms)
      } else if (s < shockPauseSec) {
        // Exponential amplifier saturation recovery settling onto tense isoelectric baseline
        const dtShock = s - 0.068;
        const ampRecovery = 0.38 * Math.exp(-dtShock * 5.5) * Math.cos(dtShock * 2.2);
        const subtleWander = Math.sin(t * 1.1) * 0.015 + smoothNoise(t, 2.9) * 0.01;
        ecg = ampRecovery + subtleWander;
      }
    }

    // 7. Synthesize ABP & SpO2 Pleth, both time-locked AFTER the ECG R-wave:
    //    radial ABP upstroke starts ~90ms after R (systolic peak ~180ms after R),
    //    fingertip pleth upstroke starts ~200ms after R (peak ~330ms after R).
    const pulsePeak =
      !vitals.pulseless &&
      effectiveHr > 0 &&
      !vitals.artifacts.spo2SensorOff &&
      this.plethUpstrokeCrossed(dt);

    const syncMarker = Boolean(
      vitals.artifacts.syncCardioversion &&
        rPeak &&
        !vitals.pulseless &&
        !isNonBeatRhythm(rhythm) &&
        rhythm !== 'AGONAL'
    );

    const targetParadox = this.hasPulsusParadoxus(vitals) ? 1 : 0;
    this.paradoxBlend += (targetParadox - this.paradoxBlend) * Math.min(1, dt * 3.5);
    const targetOverdamp = vitals.artifacts.abpDamping === 'overdamped' ? 1 : 0;
    this.overdampBlend += (targetOverdamp - this.overdampBlend) * Math.min(1, dt * 3.5);

    const abp = this.computeAbp(vitals, t, dt);
    const pleth = this.computePleth(vitals, t, dt);
    this.lastAbp = abp;
    this.lastPleth = pleth;
    const resp = this.computeResp(vitals, t);
    const rawEtco2 = this.computeEtco2(vitals, t);
    // Gentle 45ms smoothing prevents abrupt step cliffs when switching EtCO2/RESP patterns mid-breath
    const etco2 =
      this.lastEtco2 === null
        ? rawEtco2
        : rawEtco2 + (this.lastEtco2 - rawEtco2) * Math.exp(-dt / 0.045);
    this.lastEtco2 = etco2;

    return { ecg, abp, pleth, resp, etco2, rPeak, pulsePeak, syncMarker };
  }

  // ---------------------------------------------------------------------------
  // Beat scheduling
  // ---------------------------------------------------------------------------

  private makeBeat(
    kind: BeatKind,
    rhythm: EcgRhythm,
    pulseScale: number,
    vitals: EvaluatedVitals,
    extras?: Partial<BeatInfo>
  ): BeatInfo {
    const info: BeatInfo = {
      kind,
      rhythm,
      pulseScale,
      abpDamping: vitals.artifacts.abpDamping ?? 'normal',
      ...extras,
    };
    if (kind === 'avb2_m1' && info.prSec === undefined) info.prSec = 0.16;
    if (kind === 'avb2_m2' && info.prSec === undefined) info.prSec = 0.16;
    if (kind === 'alternans' && info.qrsScale === undefined) {
      info.qrsScale = this.beatCounter % 2 === 0 ? 1.24 : 0.46;
    }
    if (kind === 'agonal' && info.agonalProg === undefined) {
      info.agonalProg = clamp(
        vitals.stageElapsedSec / Math.max(1, vitals.stage.durationSec),
        0,
        1
      );
    }
    return info;
  }

  /**
   * Promote the scheduled beat to "current" at its R-wave and plan the following one.
   * R-R intervals are planned directly in seconds so ectopic coupling, Wenckebach/Mobitz II
   * dropped beats, and compensatory pauses land exactly where they belong.
   */
  private fireBeat(vitals: EvaluatedVitals, baseRR: number): void {
    const rhythm = vitals.rhythm;
    const beat = this.nextBeat!;

    // Rhythm changed while this beat was pending: re-derive its morphology
    if (
      beat.kind !== 'pvc' ||
      !(rhythm === 'PVC' || (vitals.artifacts.pvcActive && canOverlayPvc(rhythm)))
    ) {
      if (beat.kind === 'pvc') beat.pulseScale = 1.0;
      beat.kind = kindForRhythm(rhythm);
    }
    beat.rhythm = rhythm;
    if (beat.kind === 'agonal') {
      beat.agonalProg = clamp(
        vitals.stageElapsedSec / Math.max(1, vitals.stage.durationSec),
        0,
        1
      );
    }

    const overshoot = this.tSinceR - this.nextRR;
    this.prevBeat = this.lastBeat;
    this.lastRR = this.lastBeat ? this.nextRR : baseRR;
    this.lastBeat = beat;
    this.tSinceR = overshoot;
    this.beatCounter += 1;

    // Plan R(k+1)
    const wasPvc = beat.kind === 'pvc';
    // Post-extrasystolic potentiation: the beat after a PVC ejects a slightly larger stroke volume
    const normalScale = wasPvc ? 1.09 : 1.0;
    const normalKind = kindForRhythm(rhythm);
    let nextKind: BeatKind = normalKind;
    let nextScale = normalScale;
    let nextRR = baseRR;
    const nextExtras: Partial<BeatInfo> = {};

    if (rhythm === 'AFIB') {
      // Irregularly irregular ventricular response
      const frac = hash01(this.beatCounter * 1.0 + 4.1414);
      let factor = 0.68 + frac * 0.72;
      if (vitals.artifacts.pvcActive && !wasPvc && this.beatCounter % 5 === 2) {
        nextKind = 'pvc';
        nextScale = 0.55;
        factor = 0.6;
      }
      nextRR = baseRR * factor;
    } else if (rhythm === 'PVC') {
      // Ventricular bigeminy: sinus → premature PVC (coupling 0.6×RR) → full compensatory
      // pause (1.4×RR) so the sinus-to-sinus interval spanning the PVC is exactly 2×RR.
      if (wasPvc) {
        nextRR = baseRR * 1.4;
      } else {
        nextKind = 'pvc';
        nextScale = 0.55;
        nextRR = baseRR * 0.6;
      }
    } else if (rhythm === 'AV_BLOCK_2_M1') {
      // 4:3 Mobitz Type I (Wenckebach): constant P-P = 0.75 * baseRR, PR lengthens 160 -> 240 -> 310ms, then dropped QRS!
      // Sum of 3 ventricular R-R intervals = (pP+0.08) + (pP+0.07) + (2*pP-0.15) = 4*pP = 3*baseRR (zero P-wave drift).
      const pP = Math.max(0.45, baseRR * 0.75);
      const pos = this.avb2Cycle % 3;
      this.avb2Cycle += 1;
      if (pos === 0) {
        nextExtras.prSec = 0.24;
        nextRR = pP + 0.08;
      } else if (pos === 1) {
        nextExtras.prSec = 0.31;
        nextRR = pP + 0.07;
      } else {
        // Dropped beat after beat #2: place orphan non-conducted P-wave cleanly inside the pause
        beat.droppedPAtSec = pP - 0.31;
        nextExtras.prSec = 0.16;
        nextRR = Math.max(pP * 1.45, 2 * pP - 0.15);
      }
    } else if (rhythm === 'AV_BLOCK_2_M2') {
      // 3:2 Mobitz Type II: constant P-P = (2/3) * baseRR, constant PR = 160ms, sudden dropped QRS!
      const pP = Math.max(0.5, baseRR * (2 / 3));
      const pos = this.avb2Cycle % 2;
      this.avb2Cycle += 1;
      nextExtras.prSec = 0.16;
      if (pos === 0) {
        nextRR = pP;
      } else {
        beat.droppedPAtSec = pP - 0.16;
        nextRR = 2 * pP;
      }
    } else if (rhythm === 'PACED' && vitals.artifacts.pacingNoCapture) {
      // Intermittent Failure to Capture: 1 of 3 pacing spikes captures a QRS; 2 spikes fire without capture
      nextRR = baseRR * 3;
      nextScale = 0.85;
    } else if (rhythm === 'ELECTRICAL_ALTERNANS') {
      nextExtras.qrsScale = this.beatCounter % 2 === 0 ? 1.24 : 0.46;
      nextRR = baseRR;
    } else if (vitals.artifacts.pvcActive && canOverlayPvc(rhythm)) {
      // Occasional isolated PVC overlaid onto the underlying rhythm (~every 4th beat)
      if (wasPvc) {
        nextRR = baseRR * 1.38;
      } else if (this.beatCounter % 4 === 0) {
        nextKind = 'pvc';
        nextScale = 0.55;
        nextRR = baseRR * 0.62;
      }
    }

    this.nextBeat = this.makeBeat(nextKind, rhythm, nextScale, vitals, nextExtras);
    this.nextRR = Math.max(0.22, nextRR);
  }

  // ---------------------------------------------------------------------------
  // ECG
  // ---------------------------------------------------------------------------

  /**
   * ECG morphology of one beat as a function of τ = seconds relative to its R-wave peak.
   * Intervals are physiological constants (QRS ≈ 80–100ms, PR ≈ 140–165ms); only the
   * T-wave position follows the R-R interval (Bazett-like √RR QT adaptation).
   */
  private beatEcg(
    tau: number,
    beat: BeatInfo,
    rrSec: number,
    g: LeadGains,
    stElevation: number
  ): number {
    if (tau < -0.45 || tau > 1.6) return 0;
    const rr = clamp(rrSec, 0.27, 2.0);
    const tT = 0.29 * Math.sqrt(rr); // R-peak → T-peak

    switch (beat.kind) {
      case 'sinus': {
        const pr = 0.12 + 0.045 * Math.min(1, rr); // P-peak → R-peak
        const isPea = beat.rhythm === 'PEA';
        const isStemi = beat.rhythm === 'STEMI';
        const stAmp = isStemi ? Math.max(0.32, stElevation) : stElevation;
        let v =
          g.p * gaussian(tau, -pr, 0.022, 0.16) +
          g.q * gaussian(tau, -0.027, 0.0088, -0.14) +
          g.r * gaussian(tau, 0, 0.0116, isPea ? 0.85 : 1.38) +
          g.s * gaussian(tau, 0.028, 0.0104, -0.26);
        // ST-segment elevation (tombstone morphology in STEMI) bridging J-point into T
        if (Math.abs(stAmp) > 0.02) v += g.st * gaussian(tau, 0.42 * tT, 0.21 * tT, stAmp);
        v += g.t * gaussian(tau, tT, 0.18 * tT, isStemi ? 0.44 : 0.32);
        return v;
      }
      case 'alternans': {
        // Cardiac Tamponade Electrical Alternans: beat-to-beat alternating QRS amplitude
        const qs = beat.qrsScale ?? 1.0;
        const ts = 0.72 + 0.28 * qs;
        const pr = 0.12 + 0.04 * Math.min(1, rr);
        let v =
          g.p * gaussian(tau, -pr, 0.02, 0.14 * ts) +
          g.q * gaussian(tau, -0.025, 0.0085, -0.12 * qs) +
          g.r * gaussian(tau, 0, 0.0114, 1.32 * qs) +
          g.s * gaussian(tau, 0.027, 0.01, -0.24 * qs);
        if (Math.abs(stElevation) > 0.02) {
          v += g.st * gaussian(tau, 0.42 * tT, 0.2 * tT, stElevation);
        }
        v += g.t * gaussian(tau, tT, 0.17 * tT, 0.28 * ts);
        return v;
      }
      case 'svt': {
        // Narrow QRS, P-wave buried in the preceding T
        return (
          g.q * gaussian(tau, -0.022, 0.008, -0.14) +
          g.r * gaussian(tau, 0, 0.0105, 1.38) +
          g.s * gaussian(tau, 0.024, 0.009, -0.26) +
          g.t * gaussian(tau, tT, 0.17 * tT, 0.28)
        );
      }
      case 'afib': {
        return (
          g.q * gaussian(tau, -0.028, 0.0088, -0.12) +
          g.r * gaussian(tau, 0, 0.012, 1.32) +
          g.s * gaussian(tau, 0.028, 0.0104, -0.22) +
          g.t * gaussian(tau, tT, 0.17 * tT, 0.28)
        );
      }
      case 'aflutter': {
        // Narrow conducted QRS over continuous sawtooth F-waves (drawn in computeEcg)
        return (
          g.q * gaussian(tau, -0.024, 0.0085, -0.12) +
          g.r * gaussian(tau, 0, 0.0112, 1.34) +
          g.s * gaussian(tau, 0.026, 0.0095, -0.24) +
          g.t * gaussian(tau, tT, 0.16 * tT, 0.2)
        );
      }
      case 'avb2_m1': {
        // Wenckebach: narrow QRS preceded by beat-specific lengthening PR + optional orphan P in pause
        const pr = beat.prSec ?? 0.16;
        let v =
          g.p * gaussian(tau, -pr, 0.022, 0.17) +
          g.q * gaussian(tau, -0.026, 0.009, -0.13) +
          g.r * gaussian(tau, 0, 0.0118, 1.35) +
          g.s * gaussian(tau, 0.028, 0.0105, -0.24) +
          g.t * gaussian(tau, tT, 0.18 * tT, 0.3);
        if (beat.droppedPAtSec !== undefined) {
          v += g.p * gaussian(tau, beat.droppedPAtSec, 0.022, 0.17);
        }
        return v;
      }
      case 'avb2_m2': {
        // Mobitz II: constant PR, slightly widened QRS (~110ms) + sudden orphan P in dropped-beat pause
        const pr = beat.prSec ?? 0.16;
        let v =
          g.p * gaussian(tau, -pr, 0.022, 0.17) +
          g.q * gaussian(tau, -0.032, 0.011, -0.15) +
          g.r * gaussian(tau, 0, 0.0165, 1.28) +
          g.s * gaussian(tau, 0.036, 0.014, -0.28) +
          g.t * gaussian(tau, tT, 0.18 * tT, 0.26);
        if (beat.droppedPAtSec !== undefined) {
          v += g.p * gaussian(tau, beat.droppedPAtSec, 0.022, 0.17);
        }
        return v;
      }
      case 'vtach': {
        // Monomorphic wide-complex (~160ms) VT with discordant T
        return (
          g.wide *
          (gaussian(tau, -0.038, 0.012, -0.18) +
            gaussian(tau, 0, 0.024, 1.35) +
            gaussian(tau, 0.05, 0.026, -0.68) +
            gaussian(tau, 0.75 * tT, 0.19 * tT, -0.34))
        );
      }
      case 'escape': {
        // Slow wide ventricular escape (~140ms QRS) of complete heart block
        return (
          g.wide *
          (gaussian(tau, -0.04, 0.016, -0.16) +
            gaussian(tau, 0, 0.022, 1.15) +
            gaussian(tau, 0.048, 0.02, -0.34) +
            gaussian(tau, tT, 0.17 * tT, -0.26))
        );
      }
      case 'agonal': {
        // Terminal dying-heart rhythm: progressively wider (180 -> 320ms) and fading bizarre idioventricular wave
        const prog = beat.agonalProg ?? 0.4;
        const w = 1 + 0.75 * prog;
        const amp = 1.0 - 0.52 * prog;
        return (
          g.wide *
          amp *
          (gaussian(tau, -0.035 * w, 0.028 * w, 0.28) +
            gaussian(tau, 0.01 * w, 0.042 * w, 0.85) +
            gaussian(tau, 0.105 * w, 0.058 * w, -0.64) +
            gaussian(tau, 0.24 * w, 0.085 * w, -0.22))
        );
      }
      case 'pvc': {
        // No P-wave, wide bizarre QRS, discordant T-wave
        return (
          g.wide *
          (gaussian(tau, -0.037, 0.016, 0.22) +
            gaussian(tau, 0.005, 0.0245, 1.48) +
            gaussian(tau, 0.067, 0.03, -0.94) +
            gaussian(tau, 0.8 * tT, 0.18 * tT, -0.44))
        );
      }
      case 'paced': {
        // Wide LBBB-like paced QRS + discordant T (pacing spike is emitted separately)
        return (
          g.wide *
          (gaussian(tau, -0.021, 0.02, 0.34) +
            gaussian(tau, 0.021, 0.031, 1.16) +
            gaussian(tau, 0.09, 0.033, -0.78) +
            gaussian(tau, 0.95 * tT, 0.21 * tT, -0.38))
        );
      }
      case 'hyperk': {
        // Flattened P, widened QRS, tall narrow symmetric tented T
        const tPos = 0.78 * tT;
        const tg = Math.max(0.7, Math.abs(g.t));
        return (
          g.p * gaussian(tau, -0.145, 0.033, 0.055) +
          g.q * gaussian(tau, -0.049, 0.016, -0.18) +
          g.r * gaussian(tau, 0, 0.0234, 1.24) +
          g.s * gaussian(tau, 0.054, 0.0225, -0.34) +
          tg * (gaussian(tau, tPos, 0.032, 1.06) + gaussian(tau, tPos, 0.013, 0.3))
        );
      }
    }
  }

  private computeEcg(
    vitals: EvaluatedVitals,
    t: number,
    baseRR: number,
    lead: EcgLead,
    g: LeadGains
  ): number {
    const rhythm = vitals.rhythm;
    let v = 0;

    // Current beat (QRS / ST / T / orphan P tail) + upcoming beat (its P-wave / Q onset)
    if (this.lastBeat) {
      const rrLast = this.lastRR > 0 ? this.lastRR : Number.isFinite(baseRR) ? baseRR : 0.8;
      v += this.beatEcg(this.tSinceR, this.lastBeat, rrLast, g, vitals.stElevation);
    }
    if (this.nextBeat && Number.isFinite(this.nextRR)) {
      const rrNext = Number.isFinite(baseRR) ? baseRR : this.nextRR;
      v += this.beatEcg(this.tSinceR - this.nextRR, this.nextBeat, rrNext, g, vitals.stElevation);
    }

    if (rhythm === 'ASYSTOLE') {
      // Realistic subtle baseline wander, never a sterile dead 0 line
      v += Math.sin(t * 0.9) * 0.018 + Math.sin(t * 2.3) * 0.008;
      return v;
    }

    if (rhythm === 'VFIB') {
      // Coarse-to-medium chaotic ventricular fibrillation with waxing/waning spindle
      const spindle = 0.65 + 0.35 * Math.sin(t * 1.45);
      const wave =
        Math.sin(t * 26.4 + Math.sin(t * 4.3) * 1.7) * 0.42 +
        Math.sin(t * 37.8 + Math.cos(t * 6.1) * 1.4) * 0.28 +
        Math.sin(t * 19.2 - Math.sin(t * 2.7) * 2.0) * 0.24 +
        Math.sin(t * 49.5) * 0.1;
      return v + wave * spindle * Math.abs(g.wide);
    }

    if (rhythm === 'FINE_VFIB') {
      // Low-amplitude chaotic fine ventricular fibrillation (<2mm; slightly clearer in V5)
      const spindle = 0.65 + 0.35 * Math.sin(t * 2.1);
      const wave =
        Math.sin(t * 34.7 + Math.sin(t * 6.3) * 1.9) * 0.085 +
        Math.sin(t * 48.2 + Math.cos(t * 8.1) * 1.5) * 0.065 +
        Math.sin(t * 24.5 - Math.sin(t * 4.2) * 2.1) * 0.055 +
        Math.sin(t * 63.0) * 0.03;
      const leadScale = lead === 'V5' ? 1.35 : Math.max(0.8, Math.abs(g.wide));
      return v + wave * spindle * leadScale;
    }

    if (rhythm === 'TORSADES') {
      // Polymorphic VT ("twisting of the points"): ribbon-like sinusoidal axis inversion & waxing/waning spindles
      const twist = t * 2.45;
      const env = Math.sin(twist);
      const quad = Math.cos(twist);
      const phi = this.torsadesPhase;
      const poly =
        Math.sin(phi) + 0.34 * Math.sin(2 * phi - 0.4) + 0.13 * Math.sin(3 * phi);
      const polyQ = Math.sin(phi + 1.35) + 0.3 * Math.sin(2 * (phi + 1.35) - 0.4);
      const tdWave = 0.82 * env * poly + 0.2 * quad * polyQ;
      return v + tdWave * Math.max(0.75, Math.abs(g.wide));
    }

    if (rhythm === 'AFIB') {
      // Continuous fine fibrillatory f-waves replace P-waves
      v +=
        g.fwave *
        (Math.sin(t * 39.0) * 0.045 +
          Math.sin(t * 53.7 + 1.2) * 0.035 +
          Math.sin(t * 28.4 + 2.5) * 0.025);
    }

    if (rhythm === 'AFLUTTER') {
      // Phase-locked ~300/min sawtooth atrial F-waves (2:1 at 150 bpm, 3:1 at 100, 4:1 at 75)
      const ratio = clamp(Math.round(300 / Math.max(40, vitals.hr || 150)), 2, 5);
      const rrRef = Number.isFinite(this.nextRR) ? this.nextRR : Number.isFinite(baseRR) ? baseRR : 0.4;
      const fp = (((this.tSinceR / Math.max(0.22, rrRef)) * ratio) + 0.65) % 1;
      const sawRaw =
        fp < 0.22
          ? 0.08 - 0.3 * (fp / 0.22)
          : -0.22 + 0.3 * Math.pow((fp - 0.22) / 0.78, 0.72);
      const flutterGain = lead === 'V1' ? -0.75 : g.fwave;
      v += sawRaw * flutterGain;
    }

    if (rhythm === 'AV_BLOCK_3') {
      // Independent atrial P-waves marching through the slow escape rhythm
      v +=
        g.p *
        (gaussian(this.atrialT, 0, 0.022, 0.17) +
          gaussian(this.atrialT - AVB3_ATRIAL_PERIOD_SEC, 0, 0.022, 0.17));
    }

    // Subtle respiratory baseline modulation
    v += Math.sin(this.respPhase * Math.PI * 2) * 0.022;
    return v;
  }

  /**
   * Baseline noise: tiny broadband amplifier fuzz, slow baseline wander, and — scaled by
   * motionNoise — high-frequency EMG/tremor fuzz plus patient-movement baseline swings.
   */
  private ecgNoise(t: number, motion: number): number {
    this.sampleIndex = (this.sampleIndex + 1) % 1_000_000;
    const white = hash01(this.sampleIndex * 0.6180339 + 0.17) * 2 - 1;
    // Light low-pass so EMG looks like dense irregular fuzz rather than single-sample spikes
    this.emgState += (white - this.emgState) * 0.6;
    const m = clamp(motion, 0, 1);
    const fuzz = this.emgState * (0.006 + m * 0.12);
    const hum60 = m > 0.15 ? Math.sin(t * Math.PI * 2 * 60) * m * 0.025 : 0;
    const wander = (Math.sin(t * 0.83 + 0.4) * 0.012 + Math.sin(t * 0.31 + 1.9) * 0.01) * (1 + m * 5);
    const movement = m > 0 ? smoothNoise(t * 0.35, 1.7) * m * 0.12 : 0;
    return fuzz + hum60 + wander + movement;
  }

  // ---------------------------------------------------------------------------
  // Mechanical pulse (ABP / Pleth)
  // ---------------------------------------------------------------------------

  /**
   * Locate the mechanical pulse currently in progress for a given R → pulse delay.
   * Before the delay has elapsed after R(k), we are still in the diastolic runoff of beat k-1.
   */
  private mechanicalPulse(delay: number): { tP: number; len: number; beat: BeatInfo } | null {
    if (this.lastBeat && this.tSinceR >= delay) {
      const len = Number.isFinite(this.nextRR)
        ? this.nextRR
        : this.lastRR > 0
          ? this.lastRR
          : 0.8;
      return { tP: this.tSinceR - delay, len, beat: this.lastBeat };
    }
    if (this.prevBeat && this.lastRR > 0) {
      return { tP: this.tSinceR + this.lastRR - delay, len: this.lastRR, beat: this.prevBeat };
    }
    return null;
  }

  /** Normalized radial arterial pulse (0 = diastolic, 1 = systolic) with optional line damping */
  private abpShape(tP: number, len: number, damping: AbpDamping): number {
    if (tP < 0) return 0;

    if (damping === 'overdamped') {
      // Air bubble / clot in art-line: sluggish rounded arch, NO dicrotic notch, narrowed pulse pressure around MAP
      const peakT = Math.min(0.24 * systolicScale(len), 0.45 * len);
      let arch: number;
      if (tP < peakT) {
        arch = 0.5 - 0.5 * Math.cos((tP / peakT) * Math.PI);
      } else {
        const u = Math.min(1, (tP - peakT) / Math.max(0.05, len - peakT));
        arch = Math.exp(-2.1 * u) - u * Math.exp(-2.1);
      }
      return 0.56 * arch;
    }

    let s = systolicScale(len);
    const sysTotal = 0.09 + 0.152 + 0.08;
    if (sysTotal * s > 0.85 * len) s = (0.85 * len) / sysTotal;
    const up = (damping === 'underdamped' ? 0.072 : 0.09) * s;
    const fall = 0.152 * s;
    const dic = 0.08 * s;

    let base: number;
    if (tP < up) {
      base = Math.sin((tP / up) * (Math.PI / 2));
    } else if (tP < up + fall) {
      const u = (tP - up) / fall;
      base = 1.0 - 0.48 * u * u;
    } else if (tP < up + fall + dic) {
      const u = (tP - up - fall) / dic;
      base = 0.52 + 0.13 * Math.sin(u * Math.PI);
    } else {
      // Exponential diastolic runoff that lands exactly on the diastolic pressure at the next upstroke
      const sysEnd = up + fall + dic;
      const D = Math.max(0.02, len - sysEnd);
      const u = Math.min(1, (tP - sysEnd) / D);
      base = 0.52 * (Math.exp(-2.35 * u) - u * Math.exp(-2.35));
    }

    if (damping === 'underdamped' && tP >= up * 0.72) {
      // Catheter whip / resonance: sharp systolic overshoot (+25%) + damped 15 Hz ringing
      const tRing = tP - up * 0.72;
      const env = Math.exp(-tRing * 11.5);
      const ring = 0.28 * env * Math.sin(tRing * Math.PI * 2 * 15);
      return Math.max(-0.08, base + ring);
    }
    return base;
  }

  /** Normalized fingertip plethysmogram: fast rounded upstroke, slower decline with dicrotic shoulder */
  private plethShape(tP: number, len: number): number {
    if (tP < 0) return 0;
    const up = Math.min(0.13 * systolicScale(len), 0.4 * len);
    if (tP < up) return 0.5 - 0.5 * Math.cos((tP / up) * Math.PI);
    const L = Math.max(0.05, len - up);
    const x = Math.min(1, (tP - up) / L);
    const k = 2.4;
    const decline = Math.exp(-k * x) - x * Math.exp(-k);
    const shoulder = gaussian(x, 0.34, 0.075, 0.13) * (1 - x);
    return Math.min(1, decline + shoulder);
  }

  private plethUpstrokeCrossed(dt: number): boolean {
    const pulse = this.mechanicalPulse(PLETH_DELAY_SEC);
    if (!pulse) return false;
    const up = Math.min(0.13 * systolicScale(pulse.len), 0.4 * pulse.len);
    const threshold = up * 0.6;
    return pulse.tP - dt < threshold && pulse.tP >= threshold;
  }

  private hasPulsusParadoxus(vitals: EvaluatedVitals): boolean {
    return (
      vitals.rhythm === 'ELECTRICAL_ALTERNANS' ||
      Boolean(vitals.artifacts.pulsusParadoxus)
    );
  }

  private pulsusParadoxusScale(): number {
    // Exaggerated inspiratory drop in systolic pulse pressure (~42% reduction peaking near end-inspiration)
    const inspBell = gaussian(this.respPhase, INSP_FRACTION, 0.16, 1.0);
    return 1 - 0.42 * inspBell;
  }

  private computeAbp(vitals: EvaluatedVitals, t: number, dt: number): number {
    // Pulseless with active manual CPR: irregular hand-driven compression pressure waves
    if (vitals.pulseless && vitals.artifacts.cprActive) {
      const cp = this.cprPhase;
      const pushShape =
        gaussian(cp, this.cprPeakPos, 0.13, 1.0) +
        gaussian(cp, Math.min(0.85, this.cprPeakPos + 0.24), 0.12, 0.22 + this.cprNotchAmp * 0.35);
      const base = vitals.abpDia + Math.sin(t * 1.7) * 3.0;
      const span = Math.max(12, vitals.abpSys - vitals.abpDia) * (0.65 + this.cprAmpFactor * 0.45);
      const catheterWhip = roughFrictionNoise(t) * 2.8 * pushShape + smoothNoise(t, 4.3) * 2.2;
      return Math.max(4, base + span * Math.min(1.25, pushShape) + catheterWhip);
    }

    // Pulseless without CPR: flat venous pressure baseline. Arterial pressure in the line
    // bleeds off over ~150ms instead of snapping flat mid-beat when the heart stops.
    if (vitals.pulseless || vitals.abpSys <= vitals.abpDia + 1) {
      const flat = Math.max(0, vitals.abpDia + smoothNoise(t, 4.3) * 0.8);
      if (this.lastAbp === null) return flat;
      return flat + (this.lastAbp - flat) * Math.exp(-dt / 0.15);
    }

    const dia = vitals.abpDia;
    const pulsePressure = Math.max(0, vitals.abpSys - vitals.abpDia);
    const pulse = this.mechanicalPulse(ABP_DELAY_SEC);
    if (!pulse) return dia;

    const damping: AbpDamping = pulse.beat.abpDamping ?? 'normal';
    const normalResp = 1 + Math.sin(this.respPhase * Math.PI * 2) * 0.03;
    const respVar =
      normalResp + (this.pulsusParadoxusScale() - normalResp) * this.paradoxBlend;
    const dampFloor = pulsePressure * 0.18 * this.overdampBlend;
    return (
      dia +
      dampFloor +
      pulsePressure *
        this.abpShape(pulse.tP, pulse.len, damping) *
        respVar *
        pulse.beat.pulseScale
    );
  }

  private computePleth(vitals: EvaluatedVitals, t: number, dt: number): number {
    if (vitals.artifacts.spo2SensorOff) {
      return 0.05;
    }

    if (vitals.pulseless && vitals.artifacts.cprActive) {
      const cp = (this.cprPhase - 0.1 + 1) % 1;
      const amp = Math.max(0.14, vitals.perfusionIndex * 0.72) * (0.6 + this.cprAmpFactor * 0.5);
      const bump =
        gaussian(cp, this.cprPeakPos, 0.15, 0.95) +
        gaussian(cp, Math.min(0.88, this.cprPeakPos + 0.3), 0.13, 0.25);
      const probeShake = smoothNoise(t, 6.9) * 0.055 + roughFrictionNoise(t) * 0.025;
      return Math.max(0.03, Math.min(0.95, 0.08 + amp * bump + probeShake));
    }

    if (vitals.pulseless || vitals.perfusionIndex <= 0.02) {
      const flat = 0.06 + smoothNoise(t, 6.2) * 0.015;
      if (this.lastPleth === null) return flat;
      return flat + (this.lastPleth - flat) * Math.exp(-dt / 0.2);
    }

    const pulse = this.mechanicalPulse(PLETH_DELAY_SEC);
    const raw = pulse ? this.plethShape(pulse.tP, pulse.len) * 0.94 : 0;
    const beatScale = pulse
      ? pulse.beat.pulseScale < 1
        ? 0.52
        : pulse.beat.pulseScale > 1
          ? 1.08
          : 1
      : 1;
    const paradoxScale = 1 + (this.pulsusParadoxusScale() - 1) * this.paradoxBlend;

    // Smooth continuous amplitude ramp from 0 so peripheral Pleth never shows an abrupt step jump after ROSC
    const pi = Math.max(0, Math.min(1, vitals.perfusionIndex));
    const amp = (pi < 0.18 ? (pi / 0.18) * 0.32 : 0.18 + pi * 0.78) * beatScale * paradoxScale;
    const motion = smoothNoise(t, 7.7) * vitals.artifacts.motionNoise * 0.08;
    return Math.max(0.03, Math.min(0.98, 0.06 + raw * amp + motion));
  }

  // ---------------------------------------------------------------------------
  // CPR / Respiration / Capnography
  // ---------------------------------------------------------------------------

  private advanceCpr(vitals: EvaluatedVitals, t: number, dt: number): void {
    const baseCprFreq = vitals.artifacts.cprActive ? Math.max(60, vitals.artifacts.cprRate) / 60 : 0;
    if (baseCprFreq > 0) {
      // Slow natural human tempo drift + per-compression timing jitter
      const slowFatigueDrift = 1 + Math.sin(t * 0.45) * 0.05;
      this.cprPhase += baseCprFreq * this.cprRateFactor * slowFatigueDrift * dt;
      if (this.cprPhase >= 1) {
        this.cprPhase -= Math.floor(this.cprPhase);
        this.cprCount += 1;
        const h1 = hash01(this.cprCount * 1.13 + 3.1);
        const h2 = hash01(this.cprCount * 2.41 + 7.7);
        const h3 = hash01(this.cprCount * 3.79 + 11.3);
        const h4 = hash01(this.cprCount * 5.17 + 19.9);
        const h5 = hash01(this.cprCount * 6.83 + 23.1);

        // Human hand compressions vary beat-to-beat in tempo, force, steepness & baseline sway
        this.cprRateFactor = 0.85 + h1 * 0.3; // ~±15% interval irregularity
        this.cprAmpFactor = 0.56 + h2 * 0.76; // shallower & deeper pushes
        this.cprPeakPos = 0.22 + h3 * 0.2; // asymmetric push peak position
        this.cprNotchAmp = (h4 - 0.45) * 0.45; // uneven recoil shoulder/notch
        this.cprBaselineTarget = (h5 - 0.5) * 0.52; // chest/electrode baseline shift
      }
      // Smoothly slew electrode baseline drift
      this.cprBaseline += (this.cprBaselineTarget - this.cprBaseline) * Math.min(1, dt * 3.8);
    } else {
      this.cprPhase = 0;
      this.cprBaseline *= Math.max(0, 1 - dt * 5);
    }
  }

  /** Compression pulse shape (−0.3 .. ~1) shared by impedance & capnography CPR artifacts */
  private cprPulse(): number {
    return gaussian(this.cprPhase, this.cprPeakPos, 0.12, this.cprAmpFactor) - 0.3;
  }

  /** Cheyne-Stokes waxing-waning-apnea envelope over a ~20s drama-friendly cycle */
  private cheyneStokesEnvelope(t: number): number {
    const cyc = (t % 20) / 20;
    if (cyc >= 0.68) return 0; // ~6.4s central apnea pause
    const activeU = cyc / 0.68; // 0..1 crescendo-decrescendo
    return Math.sin(activeU * Math.PI);
  }

  private computeResp(vitals: EvaluatedVitals, t: number): number {
    // Chest compressions dominate thoracic impedance during CPR
    const cpr = vitals.artifacts.cprActive
      ? this.cprPulse() * 0.42 + roughFrictionNoise(t) * 0.04
      : 0;

    const pattern: RespPattern = vitals.artifacts.respPattern ?? 'normal';
    const p = this.respPhase;

    if (pattern === 'agonal_gasp') {
      // Sparse sharp terminal gasps separated by long flat apnea intervals
      const gasp = gaussian(p, 0.1, 0.042, 1.38) - 0.42;
      return clamp(gasp + smoothNoise(t, 3.3) * 0.02 + cpr, -1.05, 1.05);
    }

    if (vitals.rr <= 0) {
      return smoothNoise(t, 3.3) * 0.02 + cpr;
    }

    if (pattern === 'kussmaul') {
      // Deep, rapid, maximal-excursion acidotic breathing (DKA) with near-1:1 symmetry
      const raw = p < 0.48 ? -Math.cos((p / 0.48) * Math.PI) : Math.cos(((p - 0.48) / 0.52) * Math.PI);
      const deep = Math.sign(raw) * Math.pow(Math.abs(raw), 0.78);
      return clamp(deep * 1.02 + smoothNoise(t, 3.3) * 0.025 + cpr, -1.08, 1.08);
    }

    // Inspiration (~36% of the cycle) rises, slower passive expiration falls
    const val =
      p < INSP_FRACTION
        ? -Math.cos((p / INSP_FRACTION) * Math.PI)
        : Math.cos(((p - INSP_FRACTION) / (1 - INSP_FRACTION)) * Math.PI);

    const env = pattern === 'cheyne_stokes' ? this.cheyneStokesEnvelope(t) : 1;
    const ventScale = (vitals.artifacts.cprActive ? 0.6 : 0.82) * env;
    return val * ventScale + smoothNoise(t, 3.3) * 0.025 + cpr;
  }

  private computeEtco2(vitals: EvaluatedVitals, t: number): number {
    const respPattern: RespPattern = vitals.artifacts.respPattern ?? 'normal';
    const etco2Pattern = resolveEtco2Pattern(vitals.artifacts);

    if (vitals.etco2 <= 0) {
      return 0;
    }
    if (vitals.rr <= 0 && respPattern !== 'agonal_gasp') {
      return 0;
    }

    const p = this.respPhase;
    const peak = vitals.etco2;

    if (respPattern === 'agonal_gasp') {
      // Brief weak CO2 puff immediately after each sparse agonal gasp
      if (p < 0.14 || p > 0.34) return 0;
      const u = (p - 0.14) / 0.2;
      return Math.max(0, peak * 0.65 * Math.sin(u * Math.PI));
    }

    let value: number;

    // Phase 0 (inspiratory downstroke) coincides with the start of inspiration (p = 0),
    // the expiratory upstroke follows the end of inspiration (I:E ≈ 1:1.8).
    if (p < 0.05) {
      value = peak * (1 - smooth01(p / 0.05));
    } else if (etco2Pattern === 'shark_fin') {
      // Obstructive / Bronchospasm "Shark-Fin" Capnogram (Anaphylaxis, Asthma, COPD):
      // Sluggish rounded Phase II merging into a continuously upsloping Phase III with NO flat plateau,
      // culminating in a dorsal peak right before the steep Phase 0 inspiratory drop.
      if (p < INSP_FRACTION) {
        value = 0;
      } else {
        const u = (p - INSP_FRACTION) / (1 - INSP_FRACTION);
        const liftEase = u < 0.08 ? smooth01(u / 0.08) : 1;
        value = peak * Math.pow(u, 0.72) * (0.25 + 0.75 * liftEase);
      }
    } else if (etco2Pattern === 'esophageal') {
      // Rounded low-amplitude decaying gastric-CO2 bump before flatlining to 0
      if (p < INSP_FRACTION + 0.04) {
        value = 0;
      } else {
        const u = (p - INSP_FRACTION - 0.04) / (1 - INSP_FRACTION - 0.04);
        value = peak * Math.sin(u * Math.PI);
      }
    } else if (p < INSP_FRACTION + 0.02) {
      // Phase I: dead-space gas at the very start of expiration
      value = 0;
    } else if (p < INSP_FRACTION + 0.09) {
      // Phase II: rapid expiratory upstroke
      value = peak * 0.88 * smooth01((p - INSP_FRACTION - 0.02) / 0.07);
    } else {
      // Phase III: alveolar plateau with slight upward slope to EtCO2
      const u = (p - INSP_FRACTION - 0.09) / (1 - INSP_FRACTION - 0.09);
      value = peak * (0.88 + 0.12 * u);
    }

    if (respPattern === 'cheyne_stokes') {
      const env = this.cheyneStokesEnvelope(t);
      value *= smooth01(env / 0.25) * (0.45 + 0.55 * env);
    }

    // Chest compressions squeeze small CO2 oscillations onto the expiratory plateau
    if (vitals.artifacts.cprActive && value > peak * 0.3) {
      value += peak * 0.07 * this.cprPulse();
    }
    return Math.max(0, value);
  }
}
