import {
  ActiveAlarm,
  AlarmLevel,
  AlarmLimits,
  DEFAULT_ALARM_LIMITS,
  EvaluatedVitals,
  PatientMode,
  RHYTHM_CATALOG,
  Scenario,
  ScenarioStage,
  getScenarioDuration,
  resolveEtco2Pattern,
} from '../types/vital';

export interface EvaluateOptions {
  patientMode?: PatientMode;
  alarmLimits?: AlarmLimits;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

const ALARM_RANK: Record<AlarmLevel, number> = {
  NONE: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

/**
 * Post-defibrillation myocardial stunning / ECG amplifier recovery pause (~1.9s)
 * before the first organized QRS beat appears (~2.0s after shock delivery).
 */
export const POST_SHOCK_PAUSE_SEC = 1.9;

/**
 * Synchronized cardioversion on a perfusing rhythm recovers far faster (~0.65s)
 * than cardiac-arrest defibrillation.
 */
export const SYNC_SHOCK_PAUSE_SEC = 0.65;

export interface StageSpan {
  stage: ScenarioStage;
  index: number;
  startSec: number;
  endSec: number;
}

export function getStageSpans(scenario: Scenario): StageSpan[] {
  const spans: StageSpan[] = [];
  let cursor = 0;
  for (let i = 0; i < scenario.stages.length; i++) {
    const stage = scenario.stages[i];
    const dur = Math.max(1, stage.durationSec);
    spans.push({
      stage,
      index: i,
      startSec: cursor,
      endSec: cursor + dur,
    });
    cursor += dur;
  }
  return spans;
}

export function evaluateScenarioAtTime(
  scenario: Scenario,
  rawTimeSec: number,
  options?: EvaluateOptions
): EvaluatedVitals {
  const patientMode: PatientMode = options?.patientMode ?? 'adult';
  const limits: AlarmLimits =
    options?.alarmLimits ?? DEFAULT_ALARM_LIMITS[patientMode];
  const totalDuration = Math.max(1, getScenarioDuration(scenario));
  const timeSec = clamp(rawTimeSec, 0, totalDuration);
  const spans = getStageSpans(scenario);

  let activeSpan = spans[spans.length - 1];
  for (const span of spans) {
    if (timeSec < span.endSec || span.index === spans.length - 1) {
      activeSpan = span;
      break;
    }
  }

  const stage = activeSpan.stage;
  const prevStage = activeSpan.index > 0 ? spans[activeSpan.index - 1].stage : stage;
  const stageElapsedSec = Math.max(0, timeSec - activeSpan.startSec);

  // First scan discrete events up to timeSec so shock timing can accurately drive
  // the ~2s post-shock electrical stunning pause and hemodynamic recovery ramp.
  let shockElapsedSec: number | null = null;
  let shockEnergyJ: number | null = null;
  let chargingProgress: number | null = null;
  let chargingEnergyJ: number | null = null;
  let activeEventBanner: { labelKo: string; labelEn: string } | null = null;

  // NIBP state: holds last completed NIBP value, updates after NIBP_MEASURE event finishes
  let nibpSys = spans[0].stage.vitals.nibpSys;
  let nibpDia = spans[0].stage.vitals.nibpDia;
  let nibpLastTimestampSec = 0;
  let nibpMeasuring = false;
  let nibpCuffPressure = 0;

  for (const span of spans) {
    if (span.startSec > timeSec) break;

    const hasExplicitNibp = span.stage.events.some((e) => e.type === 'NIBP_MEASURE');
    if (!hasExplicitNibp && span.index <= activeSpan.index && span.index > 0) {
      if (span.index < activeSpan.index || stageElapsedSec >= span.stage.transitionSec) {
        if (span.stage.vitals.nibpSys > 0) {
          nibpSys = span.stage.vitals.nibpSys;
          nibpDia = span.stage.vitals.nibpDia;
        }
      }
    }

    for (const ev of span.stage.events) {
      const evAbs = span.startSec + ev.offsetSec;
      const since = timeSec - evAbs;
      if (since < 0) continue;

      if (ev.type === 'DEFIB_CHARGE') {
        const chargeDur = 3.5;
        if (since <= chargeDur) {
          chargingProgress = clamp(since / chargeDur, 0, 1);
          chargingEnergyJ = ev.energyJ ?? 200;
          activeEventBanner = { labelKo: ev.labelKo, labelEn: ev.labelEn };
        }
      } else if (ev.type === 'DEFIB_SHOCK') {
        if (since <= 4.5) {
          if (shockElapsedSec === null || since < shockElapsedSec) {
            shockElapsedSec = since;
            shockEnergyJ = ev.energyJ ?? 200;
          }
        }
        if (since <= 3.5) {
          activeEventBanner = { labelKo: ev.labelKo, labelEn: ev.labelEn };
        }
      } else if (ev.type === 'NIBP_MEASURE') {
        const measureDur = 6.5;
        if (since <= measureDur) {
          nibpMeasuring = true;
          const peakPressure = Math.max(150, span.stage.vitals.nibpSys + 32);
          if (since < 2.2) {
            nibpCuffPressure = Math.round(lerp(0, peakPressure, since / 2.2));
          } else {
            nibpCuffPressure = Math.round(
              lerp(peakPressure, 18, (since - 2.2) / (measureDur - 2.2))
            );
          }
        } else {
          nibpSys = span.stage.vitals.nibpSys;
          nibpDia = span.stage.vitals.nibpDia;
          nibpLastTimestampSec = evAbs + measureDur;
        }
      } else if (
        ev.type === 'MEDICATION' ||
        ev.type === 'OXYGEN' ||
        ev.type === 'INTUBATION'
      ) {
        if (since <= 4.2) {
          activeEventBanner = { labelKo: ev.labelKo, labelEn: ev.labelEn };
        }
      }
    }
  }

  // If this stage transitions rhythm via a DEFIB_SHOCK event at offsetSec > 0,
  // hold the previous arrest rhythm (with hands-off "Clear!" flatline ABP/Pleth)
  // right up until the shock discharges, then observe a ~1.9s post-shock stunning
  // pause before organized beats & arterial pulse pressure ramp back up.
  const stageShockEvents = stage.events
    .filter((e) => e.type === 'DEFIB_SHOCK')
    .sort((a, b) => a.offsetSec - b.offsetSec);
  const conversionShock =
    activeSpan.index > 0 &&
    stageShockEvents.length > 0 &&
    stageShockEvents[0].offsetSec > 0 &&
    stage.vitals.rhythm !== prevStage.vitals.rhythm
      ? stageShockEvents[0]
      : null;

  const prevRhythmInfo = RHYTHM_CATALOG[prevStage.vitals.rhythm];
  const prevPulseless = Boolean(
    prevStage.vitals.pulseless ?? prevRhythmInfo.pulseless
  );

  const shockPauseSec =
    stage.artifacts.syncCardioversion && !prevPulseless
      ? SYNC_SHOCK_PAUSE_SEC
      : POST_SHOCK_PAUSE_SEC;

  const inPreShockWindow =
    conversionShock !== null && stageElapsedSec < conversionShock.offsetSec;
  const inPostShockPause =
    shockElapsedSec !== null && shockElapsedSec < shockPauseSec;

  const effectiveElapsedSec =
    conversionShock !== null
      ? Math.max(
          0,
          stageElapsedSec - conversionShock.offsetSec - shockPauseSec
        )
      : stageElapsedSec;

  const transitionSec = Math.max(0.1, stage.transitionSec);
  const rawProgress =
    inPreShockWindow || inPostShockPause
      ? 0
      : clamp(effectiveElapsedSec / transitionSec, 0, 1);
  const ease = smoothstep(rawProgress);

  const rhythm = inPreShockWindow
    ? prevStage.vitals.rhythm
    : stage.vitals.rhythm;
  const rhythmInfo = RHYTHM_CATALOG[rhythm];
  const stagePulseless = Boolean(stage.vitals.pulseless ?? rhythmInfo.pulseless);
  const isPulseless = inPreShockWindow
    ? prevPulseless
    : inPostShockPause
      ? prevPulseless || stagePulseless
      : stagePulseless;

  // Baseline vitals at the start of the post-shock/stage transition:
  // during hands-off "Clear!" pause before a shock, pulseless ABP/Pleth collapse to flat baseline
  const startVitals =
    conversionShock !== null && prevPulseless
      ? {
          ...prevStage.vitals,
          abpSys: 18,
          abpDia: 14,
          perfusionIndex: 0,
        }
      : prevStage.vitals;

  // Physiological coupling speeds:
  // - Cardiac arrest causes arterial blood pressure to collapse rapidly (~1.2s)
  // - SpO2 lags behind arrest because of residual arterial oxygen (~2.2x slower transition)
  const bpEase =
    inPreShockWindow || inPostShockPause
      ? 0
      : isPulseless && !prevPulseless
        ? smoothstep(
            clamp(effectiveElapsedSec / Math.min(1.4, transitionSec), 0, 1)
          )
        : ease;
  const spo2Ease =
    inPreShockWindow || inPostShockPause
      ? 0
      : stage.vitals.spo2 < startVitals.spo2
        ? smoothstep(
            clamp(effectiveElapsedSec / Math.max(transitionSec * 1.8, 3.5), 0, 1)
          )
        : ease;

  // Deterministic subtle natural biological drift so numbers feel alive
  const microHr = Math.sin(timeSec * 0.7) * 1.2 + Math.cos(timeSec * 1.3) * 0.6;
  const microBp = Math.sin(timeSec * 0.5 + 1.1) * 1.5;
  const microRr = Math.sin(timeSec * 0.35 + 0.4) * 0.6;

  const agonalProgress =
    rhythm === 'AGONAL'
      ? clamp(stageElapsedSec / Math.max(1, stage.durationSec), 0, 1)
      : 0;

  const hrRaw = inPreShockWindow
    ? startVitals.hr
    : startVitals.hr === 0 && stage.vitals.hr > 0
      ? stage.vitals.hr
      : lerp(startVitals.hr, stage.vitals.hr, ease);
  const hr =
    rhythm === 'VFIB' || rhythm === 'FINE_VFIB' || rhythm === 'ASYSTOLE'
      ? 0
      : rhythm === 'AGONAL'
        ? agonalProgress > 0.86
          ? 0
          : Math.max(8, Math.round(Math.max(14, hrRaw) * (1 - 0.65 * agonalProgress)))
        : rhythm === 'PACED'
          ? Math.max(0, Math.round(hrRaw))
          : rhythm === 'TORSADES'
            ? Math.max(180, Math.round(hrRaw || 225))
            : Math.max(0, Math.round(hrRaw + (hrRaw > 0 ? microHr : 0)));

  const spo2Raw = lerp(startVitals.spo2, stage.vitals.spo2, spo2Ease);
  const spo2 = clamp(Math.round(spo2Raw), 0, 100);

  const abpSysRaw = lerp(startVitals.abpSys, stage.vitals.abpSys, bpEase);
  const abpDiaRaw = lerp(startVitals.abpDia, stage.vitals.abpDia, bpEase);
  const abpSys = Math.max(
    0,
    Math.round(abpSysRaw + (abpSysRaw > 30 ? microBp : 0))
  );
  const abpDia = Math.max(
    0,
    Math.round(Math.min(abpSys, abpDiaRaw + (abpDiaRaw > 20 ? microBp * 0.6 : 0)))
  );
  const abpMap = Math.round((abpSys + 2 * abpDia) / 3);

  const rrRaw = lerp(startVitals.rr, stage.vitals.rr, ease);
  const rr = rrRaw <= 0.5 ? 0 : Math.max(0, Math.round(rrRaw + microRr));

  // Hands must be off the chest ("Clear!") right before shock and during the post-shock stunning/rhythm check
  const handsOffForShock = inPreShockWindow || inPostShockPause;
  const artifacts = handsOffForShock
    ? { ...stage.artifacts, cprActive: false }
    : stage.artifacts;

  const etco2Pattern = resolveEtco2Pattern(artifacts);
  let etco2Raw = lerp(startVitals.etco2, stage.vitals.etco2, ease);
  if (etco2Pattern === 'esophageal') {
    // Esophageal intubation: previous breath decays over ~0.6s, then tiny fading gastric-gas bumps for ~4s, then flatline 0
    if (stageElapsedSec >= 4.2) {
      etco2Raw = 0;
    } else {
      const fade = Math.max(0, 1 - stageElapsedSec / 4.2);
      const gastricTarget = Math.min(etco2Raw, Math.max(8, stage.vitals.etco2)) * 0.35 * fade;
      const enterBlend = smoothstep(clamp(stageElapsedSec / 0.65, 0, 1));
      etco2Raw = lerp(startVitals.etco2, gastricTarget, enterBlend);
    }
  } else if (etco2Pattern === 'rosc_surge' && !inPreShockWindow && !inPostShockPause) {
    // Classic ROSC pulmonary-circulation washout: brisk rise + transient overshoot (~+20% around 4-7s)
    const washoutT = effectiveElapsedSec;
    const rapidRise = smoothstep(clamp(washoutT / Math.max(1.5, Math.min(3.5, transitionSec)), 0, 1));
    const baseSurge = lerp(startVitals.etco2, stage.vitals.etco2, rapidRise);
    const overshoot =
      stage.vitals.etco2 *
      0.2 *
      Math.exp(-Math.pow((washoutT - 4.8) / 3.2, 2)) *
      smoothstep(clamp(washoutT / 2.2, 0, 1));
    etco2Raw = baseSurge + overshoot;
  }
  const etco2 = clamp(Math.round(etco2Raw), 0, 99);

  const temp = Number(
    lerp(startVitals.temp, stage.vitals.temp, ease).toFixed(1)
  );
  const stElevation = lerp(
    startVitals.stElevation,
    stage.vitals.stElevation,
    ease
  );
  const perfusionIndex = clamp(
    lerp(startVitals.perfusionIndex, stage.vitals.perfusionIndex, bpEase),
    0,
    1
  );

  // If complete arrest with 0 NIBP target at final stage
  if (stage.vitals.nibpSys === 0 && stageElapsedSec >= transitionSec) {
    nibpSys = 0;
    nibpDia = 0;
  }

  const nibpMap = nibpSys > 0 ? Math.round((nibpSys + 2 * nibpDia) / 3) : 0;

  // Display validity (null renders as '---' on monitor)
  // HR remains '---' across the post-shock pause plus brief first-beat R-R acquisition
  const shockReacquiring =
    shockElapsedSec !== null && shockElapsedSec < shockPauseSec + (shockPauseSec < 1 ? 0.35 : 0.65);
  const pacedCaptureHr =
    rhythm === 'PACED' && artifacts.pacingNoCapture ? Math.max(18, Math.round(hr / 3)) : hr;
  const displayHr =
    artifacts.ecgLeadOff ||
    rhythm === 'VFIB' ||
    rhythm === 'FINE_VFIB' ||
    rhythm === 'ASYSTOLE' ||
    (rhythm === 'TORSADES' && isPulseless) ||
    (rhythm === 'AGONAL' && agonalProgress > 0.86) ||
    shockReacquiring
      ? null
      : pacedCaptureHr;
  const displaySpo2 =
    artifacts.spo2SensorOff ||
    spo2 <= 0 ||
    (isPulseless && !artifacts.cprActive && stageElapsedSec > 6)
      ? null
      : spo2;
  const displayAbp = abpSys > 8 || artifacts.cprActive;
  const displayRr = artifacts.ecgLeadOff && rr > 0 ? rr : rr;
  const displayEtco2 = etco2 > 0 ? etco2 : null;

  // Evaluate IEC 60601-1-8 Alarms
  const alarms: ActiveAlarm[] = [];

  if (stage.alarmOverride) {
    if (stage.alarmOverride.level !== 'NONE') {
      alarms.push({
        level: stage.alarmOverride.level,
        category: 'physiological',
        messageEn: stage.alarmOverride.messageEn,
        messageKo: stage.alarmOverride.messageKo,
      });
    }
  } else {
    // Physiological high-priority alarms
    if (rhythm === 'ASYSTOLE' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** ASYSTOLE',
        messageKo: '*** 무수축 (심정지)',
      });
    } else if (rhythm === 'AGONAL' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** AGONAL RHYTHM / ARREST',
        messageKo: '*** 임종 리듬 (심정지 임박)',
      });
    } else if (rhythm === 'TORSADES' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** TORSADES DE POINTES',
        messageKo: '*** 다형성 심실빈맥 (TdP)',
      });
    } else if (rhythm === 'FINE_VFIB' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** FINE V-FIB / ARREST',
        messageKo: '*** 미세 심실세동 (FINE VF)',
      });
    } else if (rhythm === 'VFIB' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** V-FIB / V-TACH',
        messageKo: '*** 심실세동 (V-FIB)',
      });
    } else if (rhythm === 'VTACH' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** V-TACH',
        messageKo: '*** 심실빈맥 (V-TACH)',
      });
    } else if (rhythm === 'PEA' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** PULSELESS / ABP LOW',
        messageKo: '*** 무맥성 전기활동 (PEA)',
      });
    }

    if (artifacts.pacingNoCapture && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** PACER NON-CAPTURE',
        messageKo: '*** 심박동기 포착 실패',
      });
    }

    if (etco2Pattern === 'esophageal' && stageElapsedSec >= 3.5) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** NO EtCO2 / CHECK TUBE',
        messageKo: '*** EtCO₂ 소실 (식도삽관 확인)',
      });
    }

    // Age-calibrated critical thresholds derived from patientMode + user alarmLimits
    const spo2Desat = Math.min(
      limits.spo2Low - 7,
      patientMode === 'neonate' ? 80 : 85
    );
    const hrExtremeHigh = Math.max(
      limits.hrHigh + (patientMode === 'neonate' ? 30 : patientMode === 'pediatric' ? 35 : 45),
      patientMode === 'neonate' ? 210 : patientMode === 'pediatric' ? 195 : 165
    );
    const hrExtremeLow = Math.max(
      20,
      Math.min(
        limits.hrLow - (patientMode === 'neonate' ? 20 : patientMode === 'pediatric' ? 15 : 10),
        patientMode === 'neonate' ? 80 : patientMode === 'pediatric' ? 55 : 40
      )
    );
    const abpCritLow = Math.max(
      20,
      Math.min(
        limits.abpSysLow - 15,
        patientMode === 'neonate' ? 38 : patientMode === 'pediatric' ? 65 : 75
      )
    );
    const mapCritLow = Math.min(
      Math.round(limits.abpSysLow * 0.62),
      patientMode === 'neonate' ? 30 : patientMode === 'pediatric' ? 45 : 55
    );
    const abpCritHigh = limits.abpSysHigh + 30;

    if (displaySpo2 !== null && displaySpo2 < spo2Desat) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: `*** SpO2 DESAT (${displaySpo2}%)`,
        messageKo: `*** 심각한 저산소증 (${displaySpo2}%)`,
      });
    } else if (displaySpo2 !== null && displaySpo2 < limits.spo2Low) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: `** SpO2 LOW (${displaySpo2}%)`,
        messageKo: `** 산소포화도 저하 (${displaySpo2}%)`,
      });
    } else if (
      displaySpo2 !== null &&
      limits.spo2High < 100 &&
      displaySpo2 > limits.spo2High
    ) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: `** SpO2 HIGH (${displaySpo2}%)`,
        messageKo: `** 고산소 주의 (${displaySpo2}%)`,
      });
    }

    if (!isPulseless && displayHr !== null) {
      if (displayHr > hrExtremeHigh) {
        alarms.push({
          level: 'HIGH',
          category: 'physiological',
          messageEn: `*** EXTREME TACHY (${displayHr})`,
          messageKo: `*** 극심한 빈맥 (${displayHr} bpm)`,
        });
      } else if (displayHr < hrExtremeLow) {
        alarms.push({
          level: 'HIGH',
          category: 'physiological',
          messageEn: `*** EXTREME BRADY (${displayHr})`,
          messageKo: `*** 극심한 서맥 (${displayHr} bpm)`,
        });
      } else if (displayHr > limits.hrHigh) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** HR HIGH (${displayHr})`,
          messageKo: `** 빈맥 경고 (${displayHr} bpm)`,
        });
      } else if (displayHr < limits.hrLow) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** HR LOW (${displayHr})`,
          messageKo: `** 서맥 경고 (${displayHr} bpm)`,
        });
      }
    }

    if (!isPulseless && abpSys > 0) {
      if (abpSys < abpCritLow || abpMap < mapCritLow) {
        alarms.push({
          level: 'HIGH',
          category: 'physiological',
          messageEn: `*** ABP LOW (${abpSys}/${abpDia})`,
          messageKo: `*** 중증 저혈압 (${abpSys}/${abpDia})`,
        });
      } else if (abpSys < limits.abpSysLow) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** ABP LOW (${abpSys}/${abpDia})`,
          messageKo: `** 혈압 저하 (${abpSys}/${abpDia})`,
        });
      } else if (abpSys > abpCritHigh) {
        alarms.push({
          level: 'HIGH',
          category: 'physiological',
          messageEn: `*** ABP HIGH (${abpSys}/${abpDia})`,
          messageKo: `*** 중증 고혈압 (${abpSys}/${abpDia})`,
        });
      } else if (abpSys > limits.abpSysHigh) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** ABP HIGH (${abpSys}/${abpDia})`,
          messageKo: `** 고혈압 경고 (${abpSys}/${abpDia})`,
        });
      }
    }

    if (!isPulseless && rr === 0) {
      alarms.push({
        level: 'HIGH',
        category: 'physiological',
        messageEn: '*** APNEA',
        messageKo: '*** 무호흡 (APNEA)',
      });
    } else if (!isPulseless && rr > limits.rrHigh) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: `** RR HIGH (${rr})`,
        messageKo: `** 빈호흡 (${rr} /min)`,
      });
    } else if (!isPulseless && rr > 0 && rr < limits.rrLow) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: `** RR LOW (${rr})`,
        messageKo: `** 서호흡 (${rr} /min)`,
      });
    }

    if (!isPulseless && displayEtco2 !== null) {
      if (displayEtco2 > limits.etco2High + 12) {
        alarms.push({
          level: 'HIGH',
          category: 'physiological',
          messageEn: `*** EtCO2 HIGH (${displayEtco2})`,
          messageKo: `*** 고탄산혈증 (${displayEtco2} mmHg)`,
        });
      } else if (displayEtco2 > limits.etco2High) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** EtCO2 HIGH (${displayEtco2})`,
          messageKo: `** EtCO₂ 상승 (${displayEtco2})`,
        });
      } else if (displayEtco2 < Math.max(10, limits.etco2Low - 12)) {
        alarms.push({
          level: 'MEDIUM',
          category: 'physiological',
          messageEn: `** EtCO2 LOW (${displayEtco2})`,
          messageKo: `** EtCO₂ 저하 (${displayEtco2})`,
        });
      }
    }

    if (rhythm === 'STEMI' && alarms.length === 0) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** ST ELEVATION',
        messageKo: '** ST 분절 상승 (심근허혈)',
      });
    } else if (rhythm === 'HYPERKALEMIA' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** PEAKED T / HYPER-K',
        messageKo: '** 고칼륨혈증 (Peaked T)',
      });
    } else if (rhythm === 'PVC' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** FREQUENT PVC',
        messageKo: '** 빈발 심실조기수축 (PVC)',
      });
    } else if (rhythm === 'AV_BLOCK_2_M2' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** 2° AV BLOCK (MOBITZ II)',
        messageKo: '** 2도 방실차단 (Mobitz II)',
      });
    } else if (rhythm === 'AV_BLOCK_2_M1' && !artifacts.ecgLeadOff) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** 2° AV BLOCK (WENCKEBACH)',
        messageKo: '** 2도 방실차단 (Wenckebach)',
      });
    } else if (rhythm === 'ELECTRICAL_ALTERNANS' && !artifacts.ecgLeadOff && alarms.length === 0) {
      alarms.push({
        level: 'MEDIUM',
        category: 'physiological',
        messageEn: '** ELECTRICAL ALTERNANS',
        messageKo: '** 전기적 교대 (심낭압전 의심)',
      });
    }
  }

  // Technical alarms (Low priority, cyan)
  if (artifacts.ecgLeadOff) {
    alarms.push({
      level: 'LOW',
      category: 'technical',
      messageEn: 'ECG LEADS OFF',
      messageKo: 'ECG 전극 탈락 (LEAD OFF)',
    });
  }
  if (artifacts.spo2SensorOff) {
    alarms.push({
      level: 'LOW',
      category: 'technical',
      messageEn: 'SpO2 SENSOR OFF',
      messageKo: 'SpO2 센서 탈락',
    });
  }
  if (artifacts.seizureTremor && !artifacts.ecgLeadOff && !stage.alarmOverride) {
    alarms.push({
      level: 'LOW',
      category: 'technical',
      messageEn: 'ECG ARTIFACT / TREMOR',
      messageKo: 'ECG 떨림 잡음 (맥박 확인)',
    });
  }

  alarms.sort((a, b) => ALARM_RANK[b.level] - ALARM_RANK[a.level]);
  const highestAlarmLevel: AlarmLevel =
    alarms.length > 0 ? alarms[0].level : 'NONE';

  return {
    timeSec,
    stageIndex: activeSpan.index,
    stageElapsedSec,
    stage,
    rhythm,
    hr,
    displayHr,
    spo2,
    displaySpo2,
    abpSys,
    abpDia,
    abpMap,
    displayAbp,
    nibpSys,
    nibpDia,
    nibpMap,
    nibpMeasuring,
    nibpCuffPressure,
    nibpLastTimestampSec,
    rr,
    displayRr,
    etco2,
    displayEtco2,
    temp,
    stElevation,
    perfusionIndex,
    pulseless: isPulseless,
    artifacts,
    shockElapsedSec,
    shockPauseSec,
    shockEnergyJ,
    chargingProgress,
    chargingEnergyJ,
    activeEventBanner,
    alarms,
    highestAlarmLevel,
  };
}
