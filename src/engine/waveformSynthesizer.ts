import { EvaluatedVitals } from '../types/vital';
import { POST_SHOCK_PAUSE_SEC } from './scenarioEvaluator';

export interface WaveformSample {
  ecg: number; // mV, roughly -1.0 to +2.0
  abp: number; // mmHg, 0 to 200
  pleth: number; // normalized 0.0 to 1.0
  resp: number; // normalized -1.0 to +1.0
  etco2: number; // mmHg, 0 to 60
  rPeak: boolean; // true on heartbeat R-peak sample
  pulsePeak: boolean; // true on mechanical peripheral pulse peak
}

function gaussian(x: number, mu: number, sigma: number, amp: number): number {
  const z = (x - mu) / sigma;
  return amp * Math.exp(-0.5 * z * z);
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

export class WaveformSynthesizer {
  private cardiacPhase = 0; // 0..1 per beat
  private atrialPhase = 0; // 0..1 independent atrial P-wave clock for 3rd-deg AV block
  private respPhase = 0; // 0..1 per breath
  private cprPhase = 0; // 0..1 per chest compression
  private cprCount = 0;
  private cprRateFactor = 1.0;
  private cprAmpFactor = 1.0;
  private cprPeakPos = 0.32;
  private cprNotchAmp = 0.15;
  private cprBaseline = 0;
  private cprBaselineTarget = 0;
  private afibFactor = 1.0;
  private beatIntervalFactor = 1.0;
  private currentBeatIsPvc = false;
  private postPvcPotentiation = false;
  private beatCounter = 0;
  private prevCardiacPhase = 0;
  private prevPulsePhase = 0;

  public reset(seedTimeSec = 0): void {
    this.cardiacPhase = (seedTimeSec * 1.2) % 1;
    this.atrialPhase = (seedTimeSec * 1.25) % 1;
    this.respPhase = (seedTimeSec * 0.25) % 1;
    this.cprPhase = 0;
    this.cprCount = Math.floor(seedTimeSec * 2);
    this.cprRateFactor = 1.0;
    this.cprAmpFactor = 1.0;
    this.cprPeakPos = 0.32;
    this.cprNotchAmp = 0.12;
    this.cprBaseline = 0;
    this.cprBaselineTarget = 0;
    this.afibFactor = 1.0;
    this.beatIntervalFactor = 1.0;
    this.currentBeatIsPvc = false;
    this.postPvcPotentiation = false;
    this.beatCounter = Math.floor(seedTimeSec * 2);
    this.prevCardiacPhase = this.cardiacPhase;
    this.prevPulsePhase = this.cardiacPhase;
  }

  public step(vitals: EvaluatedVitals, dt: number): WaveformSample {
    const t = vitals.timeSec;
    const rhythm = vitals.rhythm;

    // 1. Advance cardiac beat phase
    // Right after a defibrillation shock, global depolarization + amplifier recovery
    // produces a ~1.9s electrical stunning isoelectric pause before the first organized beat (~2.0s).
    const inPostShockPause =
      vitals.shockElapsedSec !== null &&
      vitals.shockElapsedSec < POST_SHOCK_PAUSE_SEC;

    const effectiveHr =
      inPostShockPause || rhythm === 'VFIB' || rhythm === 'ASYSTOLE'
        ? 0
        : Math.max(20, vitals.hr || 60);

    // First 1-2 beats right after the ~2s post-shock stunning pause start slightly slower
    // as the SA node re-establishes automaticity, then accelerate smoothly to target HR.
    const postShockRateScale =
      vitals.shockElapsedSec !== null &&
      vitals.shockElapsedSec >= POST_SHOCK_PAUSE_SEC &&
      vitals.shockElapsedSec < POST_SHOCK_PAUSE_SEC + 1.6
        ? 0.72 +
          0.28 * ((vitals.shockElapsedSec - POST_SHOCK_PAUSE_SEC) / 1.6)
        : 1.0;

    const intervalFactor =
      rhythm === 'AFIB'
        ? this.afibFactor
        : rhythm === 'PVC' || vitals.artifacts.pvcActive
          ? this.beatIntervalFactor
          : 1.0;

    const beatsPerSec =
      effectiveHr > 0
        ? ((effectiveHr / 60) * postShockRateScale) / intervalFactor
        : 0;

    this.prevCardiacPhase = this.cardiacPhase;
    let rPeak = false;

    if (inPostShockPause) {
      // Park phase just before P-wave (0.16) & R-peak (0.30) so Beat #1 fires cleanly at ~2.0s post-shock
      this.cardiacPhase = 0.08;
      this.prevCardiacPhase = 0.08;
      this.currentBeatIsPvc = false;
      this.postPvcPotentiation = false;
      this.beatIntervalFactor = 1.0;
    } else {
      this.cardiacPhase += beatsPerSec * dt;

      if (this.cardiacPhase >= 1) {
        this.cardiacPhase -= Math.floor(this.cardiacPhase);
        this.beatCounter += 1;
        const wasPvc = this.currentBeatIsPvc;
        this.postPvcPotentiation = wasPvc;

        // Deterministically vary next R-R interval in Atrial Fibrillation or PVC ectopy
        if (rhythm === 'AFIB') {
          const hash = Math.sin(this.beatCounter * 12.9898 + 4.1414) * 43758.5453;
          const frac = hash - Math.floor(hash);
          this.afibFactor = 0.68 + frac * 0.72; // irregularly irregular
          this.currentBeatIsPvc =
            Boolean(vitals.artifacts.pvcActive) && this.beatCounter % 5 === 2;
          this.beatIntervalFactor = 1.0;
        } else if (rhythm === 'PVC') {
          this.afibFactor = 1.0;
          // Classic ventricular bigeminy/trigeminy cadence:
          // Normal beat -> premature wide PVC (0.66x) -> full compensatory pause (1.34x)
          const cyclePos = this.beatCounter % 3;
          if (cyclePos === 1) {
            this.currentBeatIsPvc = true;
            this.beatIntervalFactor = 0.66;
          } else if (cyclePos === 2) {
            this.currentBeatIsPvc = false;
            this.beatIntervalFactor = 1.34;
          } else {
            this.currentBeatIsPvc = false;
            this.beatIntervalFactor = 1.0;
          }
        } else if (
          vitals.artifacts.pvcActive &&
          rhythm !== 'VFIB' &&
          rhythm !== 'ASYSTOLE' &&
          rhythm !== 'VTACH' &&
          rhythm !== 'PACED'
        ) {
          this.afibFactor = 1.0;
          // Occasional isolated PVC overlaid onto sinus rhythm (~every 4th beat)
          const cyclePos = this.beatCounter % 4;
          if (cyclePos === 2) {
            this.currentBeatIsPvc = true;
            this.beatIntervalFactor = 0.68;
          } else if (cyclePos === 3) {
            this.currentBeatIsPvc = false;
            this.beatIntervalFactor = 1.32;
          } else {
            this.currentBeatIsPvc = false;
            this.beatIntervalFactor = 1.0;
          }
        } else {
          this.afibFactor = 1.0;
          this.currentBeatIsPvc = false;
          this.beatIntervalFactor = 1.0;
        }
      }

      // Trigger R-peak event as cardiac phase crosses 0.30 (where R spike occurs)
      if (
        effectiveHr > 0 &&
        !vitals.artifacts.ecgLeadOff &&
        this.prevCardiacPhase < 0.3 &&
        this.cardiacPhase >= 0.3
      ) {
        rPeak = true;
      }
    }

    // Independent atrial P-wave clock for Complete Heart Block (3rd degree AVB)
    this.atrialPhase = (this.atrialPhase + (76 / 60) * dt) % 1;

    // 2. Advance respiratory phase
    const breathsPerSec = vitals.rr > 0 ? vitals.rr / 60 : 0;
    this.respPhase = (this.respPhase + breathsPerSec * dt) % 1;

    // 3. Advance manual CPR compression phase with human cadence & depth variability
    const baseCprFreq = vitals.artifacts.cprActive
      ? Math.max(60, vitals.artifacts.cprRate) / 60
      : 0;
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

    // 4. Synthesize ECG
    let ecg = this.computeEcg(vitals, t);

    // 5. Add realistic manual human-hand CPR chest compression artifact onto ECG
    if (vitals.artifacts.cprActive && !vitals.artifacts.ecgLeadOff) {
      const cp = this.cprPhase;
      const pushPeak = gaussian(cp, this.cprPeakPos, 0.11, 1.05 * this.cprAmpFactor);
      const recoilDip = gaussian(
        cp,
        Math.min(0.86, this.cprPeakPos + 0.27),
        0.13,
        -0.78 * this.cprAmpFactor
      );
      const handShift = gaussian(
        cp,
        Math.min(0.92, this.cprPeakPos + 0.45),
        0.09,
        this.cprNotchAmp
      );
      // High-frequency skin/electrode friction bursts strongest right during chest compression
      const forceEnvelope = 0.25 + 0.75 * gaussian(cp, this.cprPeakPos, 0.18, 1.0);
      const frictionNoise =
        roughFrictionNoise(t) * 0.24 * forceEnvelope +
        smoothNoise(t, 9.1) * 0.18;
      const slowSway = Math.sin(t * 1.15) * 0.16;

      const cprWave =
        pushPeak + recoilDip + handShift + this.cprBaseline + slowSway + frictionNoise;
      ecg = ecg * 0.38 + cprWave;
    }

    // 6. Defibrillation shock spike + ECG amplifier recovery + ~1.9s post-shock stunning isoelectric pause
    if (vitals.shockElapsedSec !== null && !vitals.artifacts.ecgLeadOff) {
      const s = vitals.shockElapsedSec;
      if (s < 0.028) {
        ecg = 2.0; // narrow high-voltage discharge spike (~28ms)
      } else if (s < 0.068) {
        ecg = -1.1; // brief negative capacitor rebound (~40ms)
      } else if (s < POST_SHOCK_PAUSE_SEC) {
        // Exponential amplifier saturation recovery settling onto tense isoelectric baseline
        const dtShock = s - 0.068;
        const ampRecovery =
          0.38 * Math.exp(-dtShock * 5.0) * Math.cos(dtShock * 2.2);
        const subtleWander =
          Math.sin(t * 1.1) * 0.015 + smoothNoise(t, 2.9) * 0.01;
        ecg = ampRecovery + subtleWander;
      }
    }

    // 7. Synthesize ABP & SpO2 Pleth (phase-delayed relative to ECG R-peak)
    // Arterial wave peaks ~0.16 cycle after R; peripheral pleth ~0.26 cycle after R
    const pulsePhase = (this.cardiacPhase - 0.16 + 1) % 1;
    const plethPhase = (this.cardiacPhase - 0.26 + 1) % 1;

    let pulsePeak = false;
    if (
      !vitals.pulseless &&
      effectiveHr > 0 &&
      !vitals.artifacts.spo2SensorOff &&
      this.prevPulsePhase < 0.12 &&
      plethPhase >= 0.12
    ) {
      pulsePeak = true;
    }
    this.prevPulsePhase = plethPhase;

    const abp = this.computeAbp(vitals, pulsePhase, t);
    const pleth = this.computePleth(vitals, plethPhase, t);
    const resp = this.computeResp(vitals, t);
    const etco2 = this.computeEtco2(vitals);

    return {
      ecg,
      abp,
      pleth,
      resp,
      etco2,
      rPeak,
      pulsePeak,
    };
  }

  private computeEcg(vitals: EvaluatedVitals, t: number): number {
    if (vitals.artifacts.ecgLeadOff) {
      return 0;
    }

    const rhythm = vitals.rhythm;
    const p = this.cardiacPhase;
    const noise = smoothNoise(t, 1.7) * (0.015 + vitals.artifacts.motionNoise * 0.18);

    if (rhythm === 'ASYSTOLE') {
      // Realistic subtle baseline wander, never a sterile dead 0 line
      const wander = Math.sin(t * 0.9) * 0.018 + Math.sin(t * 2.3) * 0.008;
      return wander + noise * 0.35;
    }

    if (rhythm === 'VFIB') {
      // Coarse-to-medium chaotic ventricular fibrillation with waxing/waning spindle
      const spindle = 0.65 + 0.35 * Math.sin(t * 1.45);
      const wave =
        Math.sin(t * 26.4 + Math.sin(t * 4.3) * 1.7) * 0.42 +
        Math.sin(t * 37.8 + Math.cos(t * 6.1) * 1.4) * 0.28 +
        Math.sin(t * 19.2 - Math.sin(t * 2.7) * 2.0) * 0.24 +
        Math.sin(t * 49.5) * 0.1;
      return wave * spindle + noise * 0.4;
    }

    if (rhythm === 'VTACH') {
      // Monomorphic wide-QRS Ventricular Tachycardia
      const qrs =
        gaussian(p, 0.3, 0.068, 1.35) -
        gaussian(p, 0.44, 0.075, 0.68) -
        gaussian(p, 0.19, 0.035, 0.18);
      const tWave = gaussian(p, 0.66, 0.095, -0.34);
      return qrs + tWave + noise;
    }

    if (rhythm === 'SVT') {
      // Very fast narrow QRS, hidden P wave, compact T wave
      const q = gaussian(p, 0.25, 0.012, -0.14);
      const r = gaussian(p, 0.3, 0.017, 1.38);
      const s = gaussian(p, 0.345, 0.015, -0.26);
      const tWave = gaussian(p, 0.6, 0.065, 0.28);
      return q + r + s + tWave + noise;
    }

    if (rhythm === 'AFIB') {
      // No P-wave; continuous fine f-waves + narrow QRS + T wave
      const fWaves =
        Math.sin(t * 39.0) * 0.045 +
        Math.sin(t * 53.7 + 1.2) * 0.035 +
        Math.sin(t * 28.4 + 2.5) * 0.025;
      const q = gaussian(p, 0.265, 0.011, -0.12);
      const r = gaussian(p, 0.3, 0.015, 1.32);
      const s = gaussian(p, 0.335, 0.013, -0.22);
      const tWave = gaussian(p, 0.57, 0.055, 0.28);
      return fWaves + q + r + s + tWave + noise;
    }

    if (rhythm === 'AV_BLOCK_3') {
      // Independent P waves (atrialPhase) + slow wide ventricular escape beat (cardiacPhase)
      const pWave = gaussian(this.atrialPhase, 0.16, 0.028, 0.17);
      const q = gaussian(p, 0.24, 0.022, -0.16);
      const r = gaussian(p, 0.3, 0.038, 1.15);
      const s = gaussian(p, 0.37, 0.032, -0.34);
      const tWave = gaussian(p, 0.58, 0.07, -0.26);
      return pWave + q + r + s + tWave + noise;
    }

    // Premature Ventricular Contraction (PVC): no P-wave, wide bizarre QRS, discordant T-wave
    if (this.currentBeatIsPvc) {
      const initial = gaussian(p, 0.245, 0.024, 0.22);
      const wideR = gaussian(p, 0.308, 0.036, 1.48);
      const deepS = gaussian(p, 0.398, 0.044, -0.94);
      const discT = gaussian(p, 0.59, 0.068, -0.44);
      return initial + wideR + deepS + discT + noise;
    }

    // Ventricular Paced Rhythm: razor-sharp vertical pacer spike + wide LBBB-like QRS + discordant T
    if (rhythm === 'PACED') {
      const spikePos = gaussian(p, 0.212, 0.0036, 1.64);
      const spikeNeg = gaussian(p, 0.222, 0.0044, -0.34);
      const pacedUp = gaussian(p, 0.275, 0.024, 0.34);
      const pacedR = gaussian(p, 0.325, 0.037, 1.16);
      const pacedS = gaussian(p, 0.405, 0.039, -0.78);
      const discT = gaussian(p, 0.595, 0.072, -0.38);
      return spikePos + spikeNeg + pacedUp + pacedR + pacedS + discT + noise;
    }

    // Severe Hyperkalemia: flattened P-wave, widened QRS, iconic tall narrow tented Peaked T-wave
    if (rhythm === 'HYPERKALEMIA') {
      const flatP = gaussian(p, 0.145, 0.035, 0.055);
      const q = gaussian(p, 0.248, 0.017, -0.18);
      const r = gaussian(p, 0.3, 0.025, 1.24);
      const s = gaussian(p, 0.358, 0.024, -0.34);
      const tentBase = gaussian(p, 0.535, 0.034, 1.06);
      const tentTip = gaussian(p, 0.535, 0.014, 0.3);
      const respMod = Math.sin(this.respPhase * Math.PI * 2) * 0.02;
      return flatP + q + r + s + tentBase + tentTip + respMod + noise;
    }

    // Standard Sinus-based morphology: NSR, SINUS_TACHY, SINUS_BRADY, STEMI, PEA
    const pWave = gaussian(p, 0.16, 0.026, 0.16);
    const q = gaussian(p, 0.265, 0.011, -0.14);
    const r = gaussian(p, 0.3, 0.0145, rhythm === 'PEA' ? 0.85 : 1.38);
    const s = gaussian(p, 0.335, 0.013, -0.26);

    // ST-segment elevation (especially prominent in STEMI tombstone morphology)
    const stAmp =
      rhythm === 'STEMI'
        ? Math.max(0.32, vitals.stElevation)
        : vitals.stElevation;
    const stSegment =
      Math.abs(stAmp) > 0.02 ? gaussian(p, 0.42, 0.068, stAmp) : 0;

    const tWave = gaussian(
      p,
      0.56,
      0.058,
      rhythm === 'STEMI' ? 0.44 : 0.32
    );

    // Subtle baseline respiration modulation
    const respMod = Math.sin(this.respPhase * Math.PI * 2) * 0.025;

    return pWave + q + r + s + stSegment + tWave + respMod + noise;
  }

  private computeAbp(
    vitals: EvaluatedVitals,
    pulsePhase: number,
    t: number
  ): number {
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

    // Pulseless without CPR: flat venous pressure baseline
    if (vitals.pulseless || vitals.abpSys <= 22) {
      return Math.max(0, vitals.abpDia + smoothNoise(t, 4.3) * 0.8);
    }

    const dia = vitals.abpDia;
    const pulsePressure = Math.max(5, vitals.abpSys - vitals.abpDia);

    // Authentic arterial waveform:
    // 0.00 - 0.14: steep systolic upstroke
    // 0.14 - 0.32: systolic fall into dicrotic notch
    // 0.32 - 0.42: dicrotic wave (aortic valve closure)
    // 0.42 - 1.00: exponential diastolic runoff
    let shape = 0;
    if (pulsePhase < 0.14) {
      const u = pulsePhase / 0.14;
      shape = Math.sin(u * (Math.PI / 2));
    } else if (pulsePhase < 0.33) {
      const u = (pulsePhase - 0.14) / 0.19;
      shape = 1.0 - 0.48 * (u * u);
    } else if (pulsePhase < 0.43) {
      const u = (pulsePhase - 0.33) / 0.1;
      shape = 0.52 + 0.13 * Math.sin(u * Math.PI);
    } else {
      const u = (pulsePhase - 0.43) / 0.57;
      shape = 0.52 * Math.exp(-2.35 * u);
    }

    // Subtle respiratory variation (pulse pressure variation) + authentic PVC diminished beat / post-PVC potentiation
    const pvcPulseScale = this.currentBeatIsPvc
      ? 0.56
      : this.postPvcPotentiation
        ? 1.09
        : 1.0;
    const respVar = 1 + Math.sin(this.respPhase * Math.PI * 2) * 0.03;
    return dia + pulsePressure * shape * respVar * pvcPulseScale;
  }

  private computePleth(
    vitals: EvaluatedVitals,
    plethPhase: number,
    t: number
  ): number {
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
      return 0.06 + smoothNoise(t, 6.2) * 0.015;
    }

    // Smooth mountain-like plethysmogram with subtle dicrotic shoulder
    const primary = gaussian(plethPhase, 0.2, 0.11, 0.92);
    const dicrotic = gaussian(plethPhase, 0.46, 0.11, 0.34);
    const tail = gaussian(plethPhase, 0.68, 0.14, 0.08);
    const raw = Math.min(1, primary + dicrotic + tail);

    // Smooth continuous amplitude ramp from 0 so peripheral Pleth never shows an abrupt step jump after ROSC
    const pi = Math.max(0, Math.min(1, vitals.perfusionIndex));
    const pvcPlethScale = this.currentBeatIsPvc
      ? 0.52
      : this.postPvcPotentiation
        ? 1.08
        : 1.0;
    const amp =
      (pi < 0.18 ? (pi / 0.18) * 0.32 : 0.18 + pi * 0.78) * pvcPlethScale;
    const motion = smoothNoise(t, 7.7) * vitals.artifacts.motionNoise * 0.08;
    return Math.max(0.03, Math.min(0.98, 0.06 + raw * amp + motion));
  }

  private computeResp(vitals: EvaluatedVitals, t: number): number {
    if (vitals.rr <= 0) {
      return smoothNoise(t, 3.3) * 0.02;
    }
    // Natural respiratory curve: inspiration slightly faster (~40%), expiration (~60%)
    const p = this.respPhase;
    let val: number;
    if (p < 0.4) {
      val = Math.sin((p / 0.4) * Math.PI - Math.PI / 2);
    } else {
      val = Math.sin(((p - 0.4) / 0.6) * Math.PI + Math.PI / 2);
    }
    return val * 0.82 + smoothNoise(t, 3.3) * 0.025;
  }

  private computeEtco2(vitals: EvaluatedVitals): number {
    if (vitals.etco2 <= 0 || vitals.rr <= 0) {
      return 0;
    }
    const p = this.respPhase;
    const peak = vitals.etco2;

    // Obstructive / Bronchospasm "Shark-Fin" Capnogram (Anaphylaxis, Asthma, COPD):
    // Sluggish rounded Phase II merging into a continuously upsloping Phase III with NO flat plateau,
    // culminating in a sharp dorsal peak just before the steep Phase 0 inspiratory drop.
    if (vitals.artifacts.etco2SharkFin) {
      if (p < 0.3 || p >= 0.92) {
        return 0;
      }
      if (p < 0.87) {
        const u = (p - 0.3) / 0.57; // 0..1 across prolonged expiratory slope
        const liftEase = u < 0.08 ? (u / 0.08) * (u / 0.08) * (3 - 2 * (u / 0.08)) : 1;
        const finCurve = Math.pow(u, 0.72);
        return peak * finCurve * (0.25 + 0.75 * liftEase);
      }
      const u = (p - 0.87) / 0.05;
      return peak * (1 - u * u * (3 - 2 * u));
    }

    // Standard 4-phase rectangular Capnogram:
    // 0.00 - 0.36: Phase I (inspiratory baseline = 0)
    // 0.36 - 0.44: Phase II (rapid expiratory upstroke)
    // 0.44 - 0.84: Phase III (alveolar plateau, slight upward slope to EtCO2)
    // 0.84 - 0.91: Phase 0 (sharp inspiratory downstroke)
    // 0.91 - 1.00: baseline = 0
    if (p < 0.36 || p >= 0.91) {
      return 0;
    }
    if (p < 0.44) {
      const u = (p - 0.36) / 0.08;
      // Smooth steep S-curve upstroke
      return peak * 0.88 * (u * u * (3 - 2 * u));
    }
    if (p < 0.84) {
      const u = (p - 0.44) / 0.4;
      return peak * (0.88 + 0.12 * u);
    }
    const u = (p - 0.84) / 0.07;
    return peak * (1 - u * u * (3 - 2 * u));
  }
}
