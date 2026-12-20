import { Scenario } from '../types/vital';

const NO_ARTIFACTS = {
  cprActive: false,
  cprRate: 110,
  ecgLeadOff: false,
  spo2SensorOff: false,
  motionNoise: 0.04,
};

export const DRAMA_PRESETS_EN: Scenario[] = [
  {
    id: 'preset-stemi-vfib-rosc',
    title: 'Acute STEMI → V-Fib Arrest → 200J Defib ROSC',
    subtitle: 'Gold-standard medical drama resuscitation sequence (63s)',
    category: 'Resuscitation',
    recommendedProfile: 'icu',
    patientDefault: {
      name: 'James Miller',
      age: 54,
      sex: 'M',
      room: 'ER-RESUS 01',
      diagnosis: 'Acute Anterior STEMI / V-Fib Arrest',
    },
    synopsis:
      'A patient presenting to the ER with acute ST-elevation myocardial infarction (STEMI) suddenly collapses into Ventricular Fibrillation (V-Fib). The team initiates immediate CPR, charges to 200J, clears the bed for defibrillation, and achieves Return of Spontaneous Circulation (ROSC).',
    directorNotes: [
      'Defibrillators treat shockable rhythms like Ventricular Fibrillation (V-Fib) or pulseless V-Tach — never a flatline (Asystole).',
      'Chest compressions run at 100–120/min and 5–6 cm depth, creating rhythmic CPR artifacts across ECG, ABP, and Pleth traces.',
      'Always call "Everyone clear!" and visually verify no one is touching the bed before pressing the shock button.',
      'Right after a 200J biphasic shock, a brief ~2-second electrical stunning pause precedes the first organized sinus complexes.',
      'An abrupt EtCO₂ jump above 40 mmHg is often the earliest real-world sign of ROSC, while BP initially recovers into the 90–105 systolic range with sinus tachycardia.',
    ],
    glossary: [
      {
        term: 'ST-Elevation MI (STEMI)',
        category: 'Rhythm',
        summary:
          'Complete coronary artery occlusion causing acute myocardial injury, visible on ECG as an elevated ST segment immediately following the QRS complex.',
        dramaTip:
          'Showing visible ST elevation while the patient clutches their chest in diaphoresis instantly sells clinical realism.',
      },
      {
        term: 'Ventricular Fibrillation (V-Fib)',
        category: 'Rhythm',
        summary:
          'Chaotic, disorganized ventricular quivering with zero effective blood pumping — a fatal cardiac arrest rhythm.',
        dramaTip:
          'The textbook shockable rhythm: erratic jagged ECG waves paired with flatlined arterial pressure and pulse oximetry traces.',
      },
      {
        term: 'Defibrillation (200J Biphasic)',
        category: 'Intervention',
        summary:
          'Delivers a high-energy shock across the myocardium to depolarize chaotic activity simultaneously so the natural pacemaker can resume.',
        dramaTip:
          'Standard adult biphasic energy is 150–200J; the monitor displays a crisp vertical shock spike followed by a brief stunning pause.',
      },
      {
        term: 'Return of Spontaneous Circulation (ROSC)',
        category: 'Metric',
        summary:
          'Restoration of a palpable pulse and perfusing blood pressure after cardiac arrest.',
        dramaTip:
          'Post-ROSC vitals rarely snap straight to 120/80 at 70 bpm — starting around 90–104 systolic with sinus tachycardia feels far more authentic.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'stemi-1',
        title: 'Acute STEMI (Chest Pain & ST Elevation)',
        durationSec: 10,
        transitionSec: 2,
        vitals: {
          rhythm: 'STEMI',
          hr: 112,
          spo2: 95,
          abpSys: 104,
          abpDia: 68,
          nibpSys: 106,
          nibpDia: 68,
          rr: 22,
          etco2: 34,
          temp: 36.6,
          stElevation: 0.42,
          perfusionIndex: 0.72,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.08 },
        events: [],
        clinicalNote:
          'Patient reports crushing chest pain with tachycardia (112 bpm), marked ST elevation, and borderline blood pressure.',
        actorCue:
          'Patient clutches chest, diaphoretic; nurse applies oxygen and checks leads.',
      },
      {
        id: 'stemi-2',
        title: 'Sudden V-Fib Arrest · Loss of Consciousness',
        durationSec: 9,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'VFIB',
          hr: 0,
          spo2: 88,
          abpSys: 18,
          abpDia: 14,
          nibpSys: 106,
          nibpDia: 68,
          rr: 4,
          etco2: 8,
          temp: 36.6,
          stElevation: 0,
          perfusionIndex: 0,
          pulseless: true,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.05 },
        events: [],
        clinicalNote:
          'Sudden onset Ventricular Fibrillation! Arterial pressure and SpO₂ pleth immediately collapse, EtCO₂ plummets, and a red high-priority *** V-FIB *** alarm fires.',
        actorCue:
          'Patient loses consciousness → Attending checks carotid pulse (<10s): "Code Blue! V-Fib — start compressions!"',
      },
      {
        id: 'stemi-3',
        title: 'CPR Compressions & Defibrillator Charging',
        durationSec: 14,
        transitionSec: 2,
        vitals: {
          rhythm: 'VFIB',
          hr: 0,
          spo2: 82,
          abpSys: 62,
          abpDia: 24,
          nibpSys: 106,
          nibpDia: 68,
          rr: 10,
          etco2: 18,
          temp: 36.5,
          stElevation: 0,
          perfusionIndex: 0.25,
          pulseless: true,
        },
        artifacts: {
          cprActive: true,
          cprRate: 112,
          ecgLeadOff: false,
          spo2SensorOff: false,
          motionNoise: 0.12,
        },
        events: [
          {
            id: 'ev-charge-1',
            type: 'DEFIB_CHARGE',
            offsetSec: 10,
            energyJ: 200,
            labelKo: '제세동기 200J 충전 중',
            labelEn: 'CHARGING 200J',
          },
        ],
        clinicalNote:
          'High-quality compressions at ~112/min generate visible CPR artifacts on ECG while maintaining partial arterial waves and EtCO₂ (18 mmHg). Charging to 200J starts at +10s.',
        actorCue:
          'Resident delivers steady compressions (~25 reps); team places pads and calls "Charge to 200 joules!"',
      },
      {
        id: 'stemi-4',
        title: 'Hands Off ("Clear!") · 200J Shock · Rhythm Conversion',
        durationSec: 12,
        transitionSec: 2.5,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 126,
          spo2: 86,
          abpSys: 78,
          abpDia: 46,
          nibpSys: 106,
          nibpDia: 68,
          rr: 12,
          etco2: 26,
          temp: 36.5,
          stElevation: 0.25,
          perfusionIndex: 0.45,
        },
        artifacts: {
          cprActive: false,
          cprRate: 110,
          ecgLeadOff: false,
          spo2SensorOff: false,
          motionNoise: 0.08,
        },
        events: [
          {
            id: 'ev-shock-1',
            type: 'DEFIB_SHOCK',
            offsetSec: 2.0,
            energyJ: 200,
            labelKo: '제세동 200J 쇼크 전달',
            labelEn: 'SHOCK DELIVERED 200J',
          },
        ],
        clinicalNote:
          'During the 2s hands-off "Clear!" pause, pure V-Fib is visible. At +2s the 200J shock spike fires, followed by ~2s of transient post-shock stunning before organized sinus tachycardia and arterial pulses emerge.',
        actorCue:
          '"Hold compressions — everybody clear! Shocking!" Press shock → watch rhythm convert after the brief pause.',
      },
      {
        id: 'stemi-5',
        title: 'Return of Spontaneous Circulation (ROSC) · Stabilization',
        durationSec: 18,
        transitionSec: 5,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 104,
          spo2: 96,
          abpSys: 102,
          abpDia: 64,
          nibpSys: 104,
          nibpDia: 65,
          rr: 16,
          etco2: 43,
          temp: 36.5,
          stElevation: 0.22,
          perfusionIndex: 0.78,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-nibp-rosc',
            type: 'NIBP_MEASURE',
            offsetSec: 5,
            labelKo: 'NIBP 혈압 재측정',
            labelEn: 'NIBP CYCLING',
          },
        ],
        clinicalNote:
          'ROSC achieved! Crisp arterial and pleth waveforms return as pulmonary perfusion drives EtCO₂ up to 43 mmHg. NIBP cycles automatically at +5s and updates to 104/65.',
        actorCue:
          '"We have a carotid pulse! ROSC confirmed — activate the cath lab!"',
      },
    ],
  },

  {
    id: 'preset-normal-baseline',
    title: 'Stable Ward Patient (Normal Baseline)',
    subtitle: 'Calm inpatient / post-op recovery monitoring (30s)',
    category: 'Baseline',
    recommendedProfile: 'ward',
    patientDefault: {
      name: 'Hannah Brooks',
      age: 34,
      sex: 'F',
      room: 'WARD-704',
      diagnosis: 'Post-op Observation (Stable)',
    },
    synopsis:
      'A calm, stable patient resting or conversing in a general ward or recovery room. Ideal for background set dressing or quiet dialogue scenes right before an unexpected clinical turn.',
    directorNotes: [
      'Normal adult resting ranges: HR 60–100 bpm, SpO₂ 95–100%, Respiratory Rate 12–20 breaths/min.',
      'For dialogue-heavy scenes, lower or mute the pulse beep in the Audio Mixer so production audio stays clean.',
    ],
    glossary: [
      {
        term: 'Normal Sinus Rhythm (NSR)',
        category: 'Rhythm',
        summary:
          'Healthy regular electrical conduction originating from the SA node with evenly spaced P-QRS-T complexes.',
      },
      {
        term: 'Plethysmograph (Pleth)',
        category: 'Metric',
        summary:
          'Optical blood-volume pulse waveform from the fingertip SpO₂ probe, showing smooth rhythmic waves with each heartbeat.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'norm-1',
        title: 'Stable Routine Monitoring',
        durationSec: 30,
        transitionSec: 2,
        vitals: {
          rhythm: 'NSR',
          hr: 74,
          spo2: 99,
          abpSys: 118,
          abpDia: 74,
          nibpSys: 118,
          nibpDia: 74,
          rr: 15,
          etco2: 38,
          temp: 36.7,
          stElevation: 0,
          perfusionIndex: 0.92,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.02 },
        events: [
          {
            id: 'ev-norm-nibp',
            type: 'NIBP_MEASURE',
            offsetSec: 12,
            labelKo: '정기 NIBP 측정',
            labelEn: 'NIBP AUTO',
          },
        ],
        clinicalNote:
          'All vital signs remain comfortably within normal limits. A scheduled automatic NIBP cuff check runs at +12s.',
        actorCue:
          'Patient rests comfortably or speaks calmly with family / clinician.',
      },
    ],
  },

  {
    id: 'preset-hemorrhagic-shock',
    title: 'Traumatic Hemorrhage & Hemorrhagic Shock',
    subtitle: 'Compensated tachycardia → BP crash → transfusion recovery (50s)',
    category: 'Trauma / Shock',
    recommendedProfile: 'icu',
    patientDefault: {
      name: 'Marcus Vance',
      age: 41,
      sex: 'M',
      room: 'TRAUMA-02',
      diagnosis: 'Blunt Abdominal Trauma / Hemorrhagic Shock',
    },
    synopsis:
      'Active internal abdominal bleeding after blunt trauma initially presents with rising heart rate while BP barely holds (compensated shock), then crashes into severe hypotension with flattened pleth waveforms before stabilizing on massive transfusion.',
    directorNotes: [
      'Early hemorrhage elevates HR above 115–130 bpm BEFORE blood pressure drops — a hallmark trauma bay detail.',
      'In decompensated shock, peripheral vasoconstriction visibly flattens the SpO₂ pleth wave alongside 68/40 BP and 144 bpm tachycardia.',
    ],
    glossary: [
      {
        term: 'Hemorrhagic Shock',
        category: 'Metric',
        summary:
          'Rapid blood loss reducing organ oxygen delivery, marked by rising tachycardia, falling blood pressure, pallor, and rapid shallow breathing.',
        dramaTip:
          'The diverging cross-pattern — heart rate climbing while blood pressure dives — is the visual signature of hemorrhagic shock.',
      },
      {
        term: 'Mean Arterial Pressure (MAP)',
        category: 'Metric',
        summary:
          'Weighted average arterial pressure driving organ perfusion; critical care typically targets MAP ≥ 65 mmHg.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'shock-1',
        title: 'Compensated Tachycardia (Early Bleed)',
        durationSec: 12,
        transitionSec: 2,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 118,
          spo2: 96,
          abpSys: 102,
          abpDia: 68,
          nibpSys: 104,
          nibpDia: 68,
          rr: 22,
          etco2: 33,
          temp: 36.2,
          stElevation: 0,
          perfusionIndex: 0.55,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.06 },
        events: [],
        clinicalNote:
          'Heart rate accelerates to 118 bpm and breathing quickens to compensate for blood loss while BP barely holds at 102/68.',
        actorCue:
          'Trauma team runs FAST ultrasound: "Free fluid in Morison’s pouch! Get two large-bore IVs now!"',
      },
      {
        id: 'shock-2',
        title: 'Decompensated Shock (BP Crash & Low Perfusion)',
        durationSec: 18,
        transitionSec: 5,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 144,
          spo2: 90,
          abpSys: 68,
          abpDia: 40,
          nibpSys: 70,
          nibpDia: 42,
          rr: 28,
          etco2: 25,
          temp: 35.8,
          stElevation: -0.1,
          perfusionIndex: 0.22,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.08 },
        events: [
          {
            id: 'ev-shock-nibp',
            type: 'NIBP_MEASURE',
            offsetSec: 4,
            labelKo: '긴급 NIBP 측정 (저혈압)',
            labelEn: 'STAT NIBP',
          },
          {
            id: 'ev-shock-transfusion',
            type: 'MEDICATION',
            offsetSec: 11,
            labelKo: 'O형 응급 수혈 및 급속 수액 투여',
            labelEn: 'MASSIVE TRANSFUSION',
          },
        ],
        clinicalNote:
          'Blood pressure crashes to 68/40 (MAP ~49) while HR spikes to 144 bpm. Peripheral vasoconstriction flattens the pleth waveform and SpO₂ dips to 90%.',
        actorCue:
          '"Pressure is below 70! Hang O-negative on the rapid infuser and call the OR!"',
      },
      {
        id: 'shock-3',
        title: 'Transfusion Response · Partial Stabilization',
        durationSec: 20,
        transitionSec: 8,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 108,
          spo2: 97,
          abpSys: 96,
          abpDia: 60,
          nibpSys: 96,
          nibpDia: 60,
          rr: 19,
          etco2: 34,
          temp: 36.1,
          stElevation: 0,
          perfusionIndex: 0.68,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-shock-nibp2',
            type: 'NIBP_MEASURE',
            offsetSec: 10,
            labelKo: '수혈 후 혈압 재측정',
            labelEn: 'NIBP RECHECK',
          },
        ],
        clinicalNote:
          'Volume resuscitation lifts BP back to 96/60, eases tachycardia to 108 bpm, and restores healthy pleth wave amplitude.',
        actorCue:
          '"Systolic’s back in the 90s — rolling straight to OR 3!"',
      },
    ],
  },

  {
    id: 'preset-anaphylaxis-hypoxia',
    title: 'Anaphylaxis / Acute Hypoxemia',
    subtitle: 'SpO₂ drop & Shark-fin EtCO₂ → IM Epi & O₂ recovery (48s)',
    category: 'Respiratory',
    recommendedProfile: 'icu',
    patientDefault: {
      name: 'Chloe Bennett',
      age: 27,
      sex: 'F',
      room: 'ER-BED 05',
      diagnosis: 'Anaphylaxis / Acute Bronchospasm',
    },
    synopsis:
      'Severe allergic bronchospasm and airway edema trigger rapidly worsening hypoxia and a textbook obstructive "Shark-fin" capnogram on the EtCO₂ trace. As SpO₂ falls toward 78%, the monitor’s variable-pitch pulse tone drops audibly lower until IM epinephrine and high-flow oxygen turn the tide.',
    directorNotes: [
      'As SpO₂ drops from 98% to 78%, real pulse oximeters progressively lower the beep pitch — letting viewers feel the danger even off-screen.',
      'During severe bronchospasm (anaphylaxis, asthma, COPD), the EtCO₂ capnogram loses its flat square plateau and slopes upward into a classic "Shark-fin" contour.',
      'First-line treatment for anaphylaxis is intramuscular (IM) epinephrine in the lateral thigh, alongside high-flow non-rebreather oxygen.',
    ],
    glossary: [
      {
        term: 'Shark-Fin Capnogram (Obstructive EtCO₂)',
        category: 'Metric',
        summary:
          'A sloped, rounded upward phase on the EtCO₂ waveform caused by uneven, delayed alveolar emptying during severe bronchospasm or airway obstruction.',
        dramaTip:
          'An instant clinical-accuracy flex in asthma, COPD, or anaphylaxis scenes — a close-up of the sloped yellow EtCO₂ trace immediately signals airway obstruction to medical viewers.',
      },
      {
        term: 'Hypoxemia',
        category: 'Metric',
        summary:
          'Abnormally low oxygen saturation in arterial blood; SpO₂ below 90% demands immediate oxygen therapy and airway management.',
      },
      {
        term: 'Variable-Pitch SpO₂ Tone',
        category: 'Equipment',
        summary:
          'Standard clinical monitor feature that shifts the pulse beep pitch downward in proportion to falling oxygen saturation.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'ana-1',
        title: 'Airway Constriction & Tachypnea',
        durationSec: 10,
        transitionSec: 2,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 116,
          spo2: 92,
          abpSys: 98,
          abpDia: 60,
          nibpSys: 98,
          nibpDia: 60,
          rr: 26,
          etco2: 31,
          temp: 36.8,
          stElevation: 0,
          perfusionIndex: 0.7,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.08 },
        events: [],
        clinicalNote:
          'Patient reports throat tightness as respiratory rate rises to 26/min and SpO₂ slips down to 92%.',
        actorCue:
          'Patient grabs throat with audible wheezing and visible air hunger.',
      },
      {
        id: 'ana-2',
        title: 'Severe Hypoxemia (SpO₂ 78%) & Hypotension',
        durationSec: 18,
        transitionSec: 6,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 138,
          spo2: 78,
          abpSys: 76,
          abpDia: 46,
          nibpSys: 78,
          nibpDia: 48,
          rr: 34,
          etco2: 48,
          temp: 36.8,
          stElevation: 0,
          perfusionIndex: 0.45,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.1, etco2SharkFin: true },
        events: [
          {
            id: 'ev-ana-epi',
            type: 'MEDICATION',
            offsetSec: 8,
            labelKo: '에피네프린 0.3mg 근육주사 (IM)',
            labelEn: 'EPINEPHRINE 0.3mg IM',
          },
          {
            id: 'ev-ana-o2',
            type: 'OXYGEN',
            offsetSec: 12,
            labelKo: '고유량 산소 마스크(NRM) 투여',
            labelEn: 'HIGH-FLOW O2 MASK (NRM)',
          },
        ],
        clinicalNote:
          'Severe bronchospasm deforms the EtCO₂ capnogram into a classic obstructive Shark-fin slope while SpO₂ plummets to 78% with audibly lower pulse pitch. IM epinephrine (0.3 mg) is given at +8s and high-flow non-rebreather O₂ at +12s.',
        actorCue:
          '"Sats are crashing into the 70s! Give 0.3 mg epi IM in the thigh and put her on 15 liters non-rebreather!"',
      },
      {
        id: 'ana-3',
        title: 'Airway Opening · SpO₂ & BP Recovery',
        durationSec: 20,
        transitionSec: 7,
        vitals: {
          rhythm: 'SINUS_TACHY',
          hr: 102,
          spo2: 98,
          abpSys: 112,
          abpDia: 70,
          nibpSys: 112,
          nibpDia: 70,
          rr: 18,
          etco2: 37,
          temp: 36.8,
          stElevation: 0,
          perfusionIndex: 0.85,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-ana-nibp',
            type: 'NIBP_MEASURE',
            offsetSec: 8,
            labelKo: '회복 후 NIBP 확인',
            labelEn: 'NIBP CHECK',
          },
        ],
        clinicalNote:
          'Bronchodilation and high-flow oxygen restore SpO₂ to 98% and bring the pulse tone back to its crisp normal pitch.',
        actorCue:
          '"Sats are up to 98%! Take slow breaths — how does your breathing feel now?"',
      },
    ],
  },

  {
    id: 'preset-pvt-to-asystole',
    title: 'Pulseless V-Tach → Asystole (Time of Death)',
    subtitle: 'Clinically accurate tragic resuscitation without shocking flatline (54s)',
    category: 'Resus / Mortality',
    recommendedProfile: 'icu',
    patientDefault: {
      name: 'Arthur Pendelton',
      age: 72,
      sex: 'M',
      room: 'ICU-08',
      diagnosis: 'Refractory Cardiac Arrest',
    },
    synopsis:
      'After an unsuccessful 200J shock for pulseless Ventricular Tachycardia (pVT), the patient deteriorates into Asystole. Rather than committing the classic TV error of shocking flatline, the team halts defibrillation, continues CPR and epinephrine, and ultimately calls time of death.',
    directorNotes: [
      'Avoids the most common medical drama trope (shocking a flatline): once Asystole appears, defibrillation stops and ACLS continues with CPR + epinephrine.',
      'Real Asystole shows slight baseline micro-drift rather than a synthetic ruler-straight line; clinicians also verify leads are connected before calling time of death.',
    ],
    glossary: [
      {
        term: 'Pulseless Ventricular Tachycardia (pVT)',
        category: 'Rhythm',
        summary:
          'Wide-complex ventricular rhythm firing too fast to fill the heart, yielding zero pulse or BP. Shockable alongside V-Fib.',
      },
      {
        term: 'Asystole (Flatline)',
        category: 'Rhythm',
        summary:
          'Complete absence of ventricular electrical activity. Non-shockable — managed with high-quality CPR, epinephrine, and treating reversible causes.',
        dramaTip:
          'Having the physician say "That’s asystole — non-shockable, continue compressions and push 1 mg epi" earns instant praise from clinicians.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'asy-1',
        title: 'Pulseless V-Tach (pVT) · Charging 200J',
        durationSec: 10,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'VTACH',
          hr: 196,
          spo2: 84,
          abpSys: 22,
          abpDia: 16,
          nibpSys: 62,
          nibpDia: 38,
          rr: 6,
          etco2: 10,
          temp: 35.9,
          stElevation: 0,
          perfusionIndex: 0,
          pulseless: true,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-asy-charge',
            type: 'DEFIB_CHARGE',
            offsetSec: 5.5,
            energyJ: 200,
            labelKo: '제세동기 200J 충전',
            labelEn: 'CHARGING 200J',
          },
        ],
        clinicalNote:
          'Rapid wide-complex V-Tach with flat arterial line (pulseless arrest). Shockable rhythm — charging defibrillator to 200J.',
        actorCue: '"Pulseless V-Tach! Charge to 200!"',
      },
      {
        id: 'asy-2',
        title: '200J Shock → Asystole · CPR & Epinephrine',
        durationSec: 24,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'ASYSTOLE',
          hr: 0,
          spo2: 72,
          abpSys: 48,
          abpDia: 18,
          nibpSys: 62,
          nibpDia: 38,
          rr: 10,
          etco2: 12,
          temp: 35.8,
          stElevation: 0,
          perfusionIndex: 0.12,
          pulseless: true,
        },
        artifacts: {
          cprActive: true,
          cprRate: 110,
          ecgLeadOff: false,
          spo2SensorOff: false,
          motionNoise: 0.1,
        },
        events: [
          {
            id: 'ev-asy-shock',
            type: 'DEFIB_SHOCK',
            offsetSec: 1.8,
            energyJ: 200,
            labelKo: '제세동 200J 쇼크',
            labelEn: 'SHOCK 200J',
          },
          {
            id: 'ev-asy-epi',
            type: 'MEDICATION',
            offsetSec: 7.5,
            labelKo: '에피네프린 1mg 정맥주사 (IV)',
            labelEn: 'EPINEPHRINE 1mg IV',
          },
        ],
        clinicalNote:
          'After "Clear!", the 200J shock fires at +1.8s, but the rhythm deteriorates into Asystole. No further shock is given; team continues CPR and pushes 1 mg IV epinephrine.',
        actorCue:
          '"Clear — shocking! ...Asystole. Non-shockable rhythm. Resume compressions and push 1 mg epinephrine IV."',
      },
      {
        id: 'asy-3',
        title: 'Compressions Stopped · Complete Asystole (Time of Death)',
        durationSec: 20,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'ASYSTOLE',
          hr: 0,
          spo2: 0,
          abpSys: 0,
          abpDia: 0,
          nibpSys: 0,
          nibpDia: 0,
          rr: 0,
          etco2: 0,
          temp: 35.6,
          stElevation: 0,
          perfusionIndex: 0,
          pulseless: true,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.02 },
        events: [],
        clinicalNote:
          'Resuscitation efforts cease after prolonged refractory arrest. All traces settle flat while high-priority Asystole alarms persist.',
        actorCue:
          'Attending checks the clock and lowers head: "Time of death, 02:15."',
      },
    ],
  },

  {
    id: 'preset-svt-adenosine',
    title: 'SVT (198 bpm) → Adenosine Pause → Normal Sinus',
    subtitle: '200 bpm SVT → dramatic 3s flatline pause → crisp recovery (42s)',
    category: 'Arrhythmia',
    recommendedProfile: 'er',
    patientDefault: {
      name: 'Maya Lin',
      age: 31,
      sex: 'F',
      room: 'ER-OBS 03',
      diagnosis: 'Paroxysmal Supraventricular Tachycardia (PSVT)',
    },
    synopsis:
      'A patient in 198 bpm Supraventricular Tachycardia receives rapid IV push adenosine. The drug briefly blocks the AV node for a breathtaking 3-second flatline pause before snapping cleanly back into 78 bpm Normal Sinus Rhythm.',
    directorNotes: [
      'Adenosine has a half-life under 10 seconds, so a rapid saline flush immediately after the push via a 3-way stopcock is a great visual detail.',
      'During the 2–4 second pause, the patient feels a brief wave of impending doom — the team stays calm and watches the monitor rather than reaching for defibrillator pads.',
    ],
    glossary: [
      {
        term: 'Supraventricular Tachycardia (SVT)',
        category: 'Rhythm',
        summary:
          'Rapid, regular narrow-QRS tachycardia (160–220 bpm) driven by a reentrant circuit in or above the AV node.',
      },
      {
        term: 'Adenosine Pause',
        category: 'Intervention',
        summary:
          'Transient few-second AV nodal block induced by IV adenosine to break the reentrant circuit, followed immediately by normal sinus resumption.',
        dramaTip:
          'Delivers jaw-dropping audio-visual suspense while remaining 100% clinically authentic.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'svt-1',
        title: 'Supraventricular Tachycardia (HR 198 bpm)',
        durationSec: 14,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'SVT',
          hr: 198,
          spo2: 97,
          abpSys: 98,
          abpDia: 66,
          nibpSys: 98,
          nibpDia: 66,
          rr: 22,
          etco2: 35,
          temp: 36.7,
          stElevation: 0,
          perfusionIndex: 0.62,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-svt-adeno',
            type: 'MEDICATION',
            offsetSec: 11,
            labelKo: '아데노신 6mg 급속 정주 + 식염수 플러싱',
            labelEn: 'ADENOSINE 6mg RAPID IVP',
          },
        ],
        clinicalNote:
          'Regular narrow-complex tachycardia racing at 198 bpm. Rapid 6 mg IV adenosine push with saline flush occurs at +11s.',
        actorCue:
          '"You’re going to feel a heavy squeeze in your chest for a few seconds — it will pass quickly. Pushing 6 of adenosine, flush!"',
      },
      {
        id: 'svt-2',
        title: 'Transient Adenosine Pause',
        durationSec: 5,
        transitionSec: 0.3,
        vitals: {
          rhythm: 'ASYSTOLE',
          hr: 0,
          spo2: 96,
          abpSys: 42,
          abpDia: 34,
          nibpSys: 98,
          nibpDia: 66,
          rr: 18,
          etco2: 34,
          temp: 36.7,
          stElevation: 0,
          perfusionIndex: 0.15,
          pulseless: true,
        },
        artifacts: {
          ...NO_ARTIFACTS,
          adenosinePause: true,
        },
        events: [],
        clinicalNote:
          'Transient AV nodal block flattens the ECG briefly. Clinicians stay composed and lock eyes on the monitor.',
        actorCue:
          'Patient gasps and grimaces; entire room holds breath for 3–4 tense seconds watching the screen.',
        alarmOverride: {
          level: 'MEDIUM',
          messageEn: '** PAUSE / ADENOSINE',
          messageKo: '** 일시 정지 (아데노신)',
        },
      },
      {
        id: 'svt-3',
        title: 'Normal Sinus Conversion (HR 78 bpm)',
        durationSec: 23,
        transitionSec: 3,
        vitals: {
          rhythm: 'NSR',
          hr: 78,
          spo2: 99,
          abpSys: 118,
          abpDia: 74,
          nibpSys: 118,
          nibpDia: 74,
          rr: 16,
          etco2: 38,
          temp: 36.7,
          stElevation: 0,
          perfusionIndex: 0.9,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-svt-nibp',
            type: 'NIBP_MEASURE',
            offsetSec: 7,
            labelKo: '전환 후 NIBP 확인',
            labelEn: 'NIBP CHECK',
          },
        ],
        clinicalNote:
          'Reentrant loop breaks cleanly and heart rate settles into a calm 78 bpm Normal Sinus Rhythm with normal BP.',
        actorCue:
          '"There it is — back in normal sinus!" Patient exhales in relief.',
      },
    ],
  },

  {
    id: 'preset-lead-off-happening',
    title: 'Ambulance ECG Lead-Off False Alarm',
    subtitle: 'Dashed flat ECG while SpO₂ (99%) & pulse stay normal (36s)',
    category: 'Tech Alarm',
    recommendedProfile: 'ambulance',
    patientDefault: {
      name: 'Greg Alvarez',
      age: 48,
      sex: 'M',
      room: 'AMB-119',
      diagnosis: 'Minor Laceration / Monitoring',
    },
    synopsis:
      'A conscious patient shifts on the stretcher and knocks loose an ECG chest electrode. Instead of a red cardiac-arrest alarm, a cyan technical alarm (ECG LEAD OFF) sounds while the finger SpO₂ pleth waveform and 99% reading keep pulsing normally.',
    directorNotes: [
      'Detached electrodes trigger a low-priority cyan technical alarm (ECG LEAD OFF) and dashed baseline — NOT a red Asystole alarm — while SpO₂ pleth waves prove the patient has a strong pulse.',
      'Perfect for comedic or tension-release beats where a visitor panics at the screen while the patient sits wide awake.',
    ],
    glossary: [
      {
        term: 'Technical Alarm (Lead Off)',
        category: 'Equipment',
        summary:
          'Low-priority cyan alert indicating a sensor disconnect or hardware issue rather than a physiological patient emergency.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'lead-1',
        title: 'Normal Baseline Monitoring',
        durationSec: 10,
        transitionSec: 1,
        vitals: {
          rhythm: 'NSR',
          hr: 76,
          spo2: 99,
          abpSys: 122,
          abpDia: 78,
          nibpSys: 122,
          nibpDia: 78,
          rr: 15,
          etco2: 38,
          temp: 36.6,
          stElevation: 0,
          perfusionIndex: 0.92,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [],
        clinicalNote:
          'Patient rests comfortably with completely normal vital signs.',
        actorCue: 'Patient shifts posture or adjusts jacket sleeve.',
      },
      {
        id: 'lead-2',
        title: 'ECG Electrode Detached (Lead Off — SpO₂ Normal!)',
        durationSec: 14,
        transitionSec: 0.5,
        vitals: {
          rhythm: 'NSR',
          hr: 78,
          spo2: 99,
          abpSys: 122,
          abpDia: 78,
          nibpSys: 122,
          nibpDia: 78,
          rr: 16,
          etco2: 38,
          temp: 36.6,
          stElevation: 0,
          perfusionIndex: 0.92,
        },
        artifacts: {
          cprActive: false,
          cprRate: 110,
          ecgLeadOff: true,
          spo2SensorOff: false,
          motionNoise: 0.03,
        },
        events: [],
        clinicalNote:
          'Chest electrode disconnects, turning ECG into a dashed LEAD OFF trace with a cyan technical alert — while SpO₂ (99%) and pleth pulses remain completely healthy.',
        actorCue:
          'Family member panics at the screen → Medic smiles and snaps the loose chest sticker back on.',
      },
      {
        id: 'lead-3',
        title: 'Electrode Reattached · Trace Restored',
        durationSec: 12,
        transitionSec: 0.5,
        vitals: {
          rhythm: 'NSR',
          hr: 82,
          spo2: 99,
          abpSys: 124,
          abpDia: 78,
          nibpSys: 124,
          nibpDia: 78,
          rr: 16,
          etco2: 38,
          temp: 36.6,
          stElevation: 0,
          perfusionIndex: 0.92,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [],
        clinicalNote:
          'Reattaching the lead immediately restores a crisp normal sinus ECG and clears the technical alarm.',
        actorCue: '"Don’t worry — just a loose chest lead. He’s completely fine."',
      },
    ],
  },

  {
    id: 'preset-hyperk-pvc-paced',
    title: 'Severe Hyperkalemia → Frequent PVCs → Paced Rhythm',
    subtitle: 'Peaked T-waves → Ectopic PVCs → Transcutaneous pacer capture (45s)',
    category: 'Arrhythmia',
    recommendedProfile: 'icu',
    patientDefault: {
      name: 'Robert Morales',
      age: 63,
      sex: 'M',
      room: 'ER-RESUS 02',
      diagnosis: 'Severe Hyperkalemia (K+ 7.4) / Transcutaneous Pacing',
    },
    synopsis:
      'A dialysis patient arrives with life-threatening hyperkalemia showing tall, narrow tented Peaked T-waves on ECG. After IV calcium stabilization, frequent Premature Ventricular Contractions (PVCs) destabilize blood pressure until transcutaneous pacing locks in crisp vertical pacing spikes and restores perfusion.',
    directorNotes: [
      'Stage 1 showcases textbook symmetrically tented Peaked T-waves with flattened P-waves — IV calcium gluconate stabilizes cardiac membranes immediately without waiting for lab confirmation.',
      'In Stage 2, every premature wide PVC visibly weakens the paired ABP and pleth pulse wave due to reduced ventricular filling, followed by a classic full compensatory pause.',
      'In Stage 3, razor-sharp vertical pacemaker spikes precede every wide captured QRS complex with rock-steady 70 bpm rate control.',
    ],
    glossary: [
      {
        term: 'Peaked T-Wave (Hyperkalemia)',
        category: 'Rhythm',
        summary:
          'Tall, narrow, symmetrically tented T-waves accompanied by flattened P-waves and widening QRS — the hallmark ECG warning of critical serum potassium elevation.',
        dramaTip:
          'Having the ER attending call out "Look at those tented T-waves — push 1 gram calcium gluconate now, don’t wait for the BMP!" delivers authentic emergency medicine realism.',
      },
      {
        term: 'Premature Ventricular Contraction (PVC)',
        category: 'Rhythm',
        summary:
          'An early, wide bizarre ventricular beat interrupting normal rhythm. Because the ventricles fill less before firing, the corresponding arterial pulse and pleth wave briefly dip.',
      },
      {
        term: 'Pacemaker Spike (Paced Rhythm)',
        category: 'Intervention',
        summary:
          'A sharp narrow vertical electrical impulse delivered immediately before a wide ventricular-paced QRS complex to maintain reliable heart rate and blood pressure.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'hk-1',
        title: 'Severe Hyperkalemia · Peaked T-Waves',
        durationSec: 14,
        transitionSec: 1.5,
        vitals: {
          rhythm: 'HYPERKALEMIA',
          hr: 56,
          spo2: 96,
          abpSys: 102,
          abpDia: 62,
          nibpSys: 102,
          nibpDia: 62,
          rr: 18,
          etco2: 36,
          temp: 36.4,
          stElevation: 0,
          perfusionIndex: 0.72,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-hk-ca',
            type: 'MEDICATION',
            offsetSec: 8,
            labelKo: '글루콘산칼슘 1g 천천히 IV',
            labelEn: 'CALCIUM GLUCONATE 1g IV',
          },
        ],
        clinicalNote:
          'Flattened P-waves, widened QRS, and tall narrow symmetrically peaked T-waves dominate Lead II. Slow IV push of 1 g calcium gluconate stabilizes myocardium at +8s.',
        actorCue:
          '"Look at those peaked T-waves — potassium’s gotta be over 7! Push 1 gram calcium gluconate IV slow now!"',
      },
      {
        id: 'hk-2',
        title: 'Frequent PVCs · Hemodynamic Dip',
        durationSec: 15,
        transitionSec: 2,
        vitals: {
          rhythm: 'PVC',
          hr: 84,
          spo2: 93,
          abpSys: 82,
          abpDia: 52,
          nibpSys: 86,
          nibpDia: 54,
          rr: 24,
          etco2: 32,
          temp: 36.4,
          stElevation: 0,
          perfusionIndex: 0.54,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.05 },
        events: [
          {
            id: 'ev-hk-pacer',
            type: 'MEDICATION',
            offsetSec: 10,
            labelKo: '경피적 심박동기(TCP) 패드 부착 · 70 bpm 설정',
            labelEn: 'TCP PACER PADS APPLIED (70 BPM)',
          },
        ],
        clinicalNote:
          'Wide premature ventricular beats interrupt sinus cadence with transiently weaker ABP/pleth pulses and full compensatory pauses. Team applies transcutaneous pacer pads.',
        actorCue:
          '"Frequent PVCs and systolic’s dipping into the low 80s! Slap on the pacer pads and dial in 70 bpm!"',
      },
      {
        id: 'hk-3',
        title: 'Ventricular Paced Capture (HR 70 bpm)',
        durationSec: 16,
        transitionSec: 2,
        vitals: {
          rhythm: 'PACED',
          hr: 70,
          spo2: 97,
          abpSys: 114,
          abpDia: 70,
          nibpSys: 114,
          nibpDia: 70,
          rr: 16,
          etco2: 37,
          temp: 36.5,
          stElevation: 0,
          perfusionIndex: 0.85,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [
          {
            id: 'ev-hk-nibp',
            type: 'NIBP_MEASURE',
            offsetSec: 7,
            labelKo: '페이싱 안정 후 NIBP 확인',
            labelEn: 'POST-PACING NIBP CHECK',
          },
        ],
        clinicalNote:
          'Crisp vertical pacing spikes precede each wide ventricular-captured QRS complex. Heart rate locks cleanly at 70 bpm while ABP rebounds to 114/70.',
        actorCue:
          '"Electrical and mechanical capture confirmed! Rate locked at 70, BP’s back up to 114 over 70."',
      },
    ],
  },

  {
    id: 'preset-nicu-apnea',
    title: 'NICU Preterm Apnea & Bradycardia → Recovery',
    subtitle: 'Neonate normal HR 144 (calm) → Apnea/Brady → Tactile recovery (42s)',
    category: 'Pediatrics / NICU',
    recommendedProfile: 'icu',
    recommendedPatientMode: 'neonate',
    patientDefault: {
      name: 'Baby Chloe Park',
      age: 0,
      sex: 'F',
      room: 'NICU-INC 04',
      diagnosis: 'Apnea of Prematurity (GA 31w)',
    },
    synopsis:
      'Set inside a Neonatal ICU incubator for a 31-week preterm infant. Neonate mode automatically engages so a normal newborn HR of 144 bpm, BP 64/38, and SpO₂ 93% remain completely alarm-free until an episode of apnea and bradycardia (HR 74) responds smoothly to gentle tactile foot stimulation.',
    directorNotes: [
      'Newborn normal baselines differ completely from adults: HR 130–150 bpm (limits 100–180), RR 30–60/min, and systolic BP 55–75 mmHg.',
      'To prevent Retinopathy of Prematurity (ROP), NICU monitors enforce an upper SpO₂ alarm limit around 96% — targeting 88–96% rather than 100%.',
      'First-line bedside intervention for brief apnea of prematurity is opening the incubator porthole for gentle tactile stimulation of the sole or back.',
    ],
    glossary: [
      {
        term: 'Neonate Vital Baselines',
        category: 'Metric',
        summary:
          'Healthy newborns normally run HR 130–150 bpm, RR 30–60/min, and BP around 60/35. Switching the monitor to Neonate mode prevents false tachycardia and hypotension alarms.',
      },
      {
        term: 'Apnea of Prematurity',
        category: 'Condition',
        summary:
          'A breathing pause (RR 0) caused by immature brainstem respiratory control in preterm infants, accompanied by bradycardia (HR < 100) and desaturation.',
        dramaTip:
          'Having the NICU nurse reach through the incubator porthole to gently rub the baby’s foot looks 100% authentic on camera.',
      },
      {
        term: 'NICU Hyperoxia SpO₂ Limit (96%)',
        category: 'Equipment',
        summary:
          'Excessive oxygen damages premature retinal vessels, so NICU monitors set a high-SpO₂ alarm cap (typically 95–96%) alongside the low-saturation limit.',
      },
    ],
    createdBy: 'preset',
    stages: [
      {
        id: 'nicu-1',
        title: 'Calm Newborn Baseline (HR 144 · SpO₂ 93%)',
        durationSec: 12,
        transitionSec: 1,
        vitals: {
          rhythm: 'NSR',
          hr: 144,
          spo2: 93,
          abpSys: 64,
          abpDia: 38,
          nibpSys: 64,
          nibpDia: 38,
          rr: 44,
          etco2: 38,
          temp: 36.8,
          stElevation: 0,
          perfusionIndex: 0.85,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [],
        clinicalNote:
          'With Neonate mode active, HR 144 bpm, BP 64/38, RR 44/min, and SpO₂ 93% sit squarely inside target bounds with zero false alarms.',
        actorCue:
          'Preterm infant sleeping calmly inside incubator; quiet steady monitor rhythm.',
      },
      {
        id: 'nicu-2',
        title: 'Preterm Apnea · Bradycardia (HR 74) & Desat',
        durationSec: 14,
        transitionSec: 4,
        vitals: {
          rhythm: 'SINUS_BRADY',
          hr: 74,
          spo2: 78,
          abpSys: 48,
          abpDia: 28,
          nibpSys: 50,
          nibpDia: 30,
          rr: 0,
          etco2: 14,
          temp: 36.7,
          stElevation: 0,
          perfusionIndex: 0.45,
        },
        artifacts: { ...NO_ARTIFACTS, motionNoise: 0.04 },
        events: [
          {
            id: 'ev-nicu-stim',
            type: 'MEDICATION',
            offsetSec: 7,
            labelKo: '발바닥 촉각 자극 (Tactile Stimulation)',
            labelEn: 'TACTILE FOOT STIMULATION',
          },
          {
            id: 'ev-nicu-o2',
            type: 'OXYGEN',
            offsetSec: 10,
            labelKo: '보육기 산소(FiO₂) 일시 증량',
            labelEn: 'INCUBATOR FiO2 BOOST',
          },
        ],
        clinicalNote:
          'Respiration flattens (APNEA) as heart rate drops below the neonatal bradycardia threshold (100 bpm) and SpO₂ falls to 78%. Gentle tactile foot stimulation starts at +7s.',
        actorCue:
          '"Bed 4’s having an A-and-B spell!" Nurse opens incubator porthole and gently rubs the baby’s foot.',
      },
      {
        id: 'nicu-3',
        title: 'Spontaneous Recovery · Back in NICU Target (HR 146 · SpO₂ 94%)',
        durationSec: 16,
        transitionSec: 5,
        vitals: {
          rhythm: 'NSR',
          hr: 146,
          spo2: 94,
          abpSys: 66,
          abpDia: 40,
          nibpSys: 66,
          nibpDia: 40,
          rr: 46,
          etco2: 39,
          temp: 36.8,
          stElevation: 0,
          perfusionIndex: 0.88,
        },
        artifacts: { ...NO_ARTIFACTS },
        events: [],
        clinicalNote:
          'Tactile stimulation restarts regular spontaneous breaths; HR climbs back to 146 bpm and SpO₂ settles at 94% (safely below the 96% hyperoxia ceiling) as alarms clear.',
        actorCue:
          '"There we go — breathing again! Heart rate 146, sats 94%. Dialing FiO₂ back down."',
      },
    ],
  },
];
