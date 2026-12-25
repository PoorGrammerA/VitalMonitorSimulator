export type EcgRhythm =
  | 'NSR'
  | 'SINUS_TACHY'
  | 'SINUS_BRADY'
  | 'AFIB'
  | 'AFLUTTER'
  | 'SVT'
  | 'VTACH'
  | 'TORSADES'
  | 'VFIB'
  | 'FINE_VFIB'
  | 'PEA'
  | 'AGONAL'
  | 'ASYSTOLE'
  | 'STEMI'
  | 'AV_BLOCK_2_M1'
  | 'AV_BLOCK_2_M2'
  | 'AV_BLOCK_3'
  | 'PVC'
  | 'PACED'
  | 'HYPERKALEMIA'
  | 'ELECTRICAL_ALTERNANS';

export interface RhythmInfo {
  id: EcgRhythm;
  nameKo: string;
  nameEn: string;
  shortLabel: string;
  shockable: boolean;
  pulseless: boolean;
  defaultHr: number;
  description: string;
  descriptionEn: string;
}

export const RHYTHM_CATALOG: Record<EcgRhythm, RhythmInfo> = {
  NSR: {
    id: 'NSR',
    nameKo: '정상 동율동',
    nameEn: 'Normal Sinus Rhythm',
    shortLabel: 'NSR',
    shockable: false,
    pulseless: false,
    defaultHr: 75,
    description: '규칙적인 P-QRS-T 파형이 나타나는 정상 심장 리듬',
    descriptionEn: 'Normal cardiac rhythm with regular P-QRS-T complexes',
  },
  SINUS_TACHY: {
    id: 'SINUS_TACHY',
    nameKo: '동성빈맥',
    nameEn: 'Sinus Tachycardia',
    shortLabel: 'S-TACHY',
    shockable: false,
    pulseless: false,
    defaultHr: 128,
    description: '통증·출혈·발열·저산소증 등에 대한 보상 반응으로 빨라진 정상 리듬',
    descriptionEn: 'Rapid sinus rhythm compensating for pain, hemorrhage, fever, or hypoxia',
  },
  SINUS_BRADY: {
    id: 'SINUS_BRADY',
    nameKo: '동성서맥',
    nameEn: 'Sinus Bradycardia',
    shortLabel: 'S-BRADY',
    shockable: false,
    pulseless: false,
    defaultHr: 46,
    description: '분당 60회 미만으로 느리게 뛰는 동율동',
    descriptionEn: 'Slow sinus rhythm below 60 beats per minute',
  },
  AFIB: {
    id: 'AFIB',
    nameKo: '심방세동',
    nameEn: 'Atrial Fibrillation',
    shortLabel: 'A-FIB',
    shockable: false,
    pulseless: false,
    defaultHr: 118,
    description: 'P파가 사라지고 R-R 간격이 불규칙하게(Irregularly Irregular) 뛰는 부정맥',
    descriptionEn: 'Absent P waves with an irregularly irregular ventricular rhythm',
  },
  SVT: {
    id: 'SVT',
    nameKo: '상심실성 빈맥',
    nameEn: 'Supraventricular Tachycardia',
    shortLabel: 'SVT',
    shockable: false,
    pulseless: false,
    defaultHr: 192,
    description: '분당 160~220회로 매우 빠르고 규칙적인 좁은 QRS 빈맥 (아데노신 적응증)',
    descriptionEn: 'Very fast, regular narrow-QRS tachycardia at 160–220 bpm (adenosine-responsive)',
  },
  VTACH: {
    id: 'VTACH',
    nameKo: '심실빈맥',
    nameEn: 'Ventricular Tachycardia',
    shortLabel: 'V-TACH',
    shockable: true,
    pulseless: false,
    defaultHr: 185,
    description: '넓고 기이한 QRS가 빠르게 연속되는 위험 부정맥 (무맥성 시 즉시 제세동)',
    descriptionEn: 'Rapid wide-complex ventricular arrhythmia (shockable if pulseless)',
  },
  VFIB: {
    id: 'VFIB',
    nameKo: '심실세동',
    nameEn: 'Ventricular Fibrillation',
    shortLabel: 'V-FIB',
    shockable: true,
    pulseless: true,
    defaultHr: 0,
    description: '심실이 불규칙하게 떨기만 해 혈액 박출이 중단된 치명적 심정지 리듬 (제세동 최우선 적응증)',
    descriptionEn: 'Chaotic ventricular quivering with zero cardiac output (primary shockable arrest rhythm)',
  },
  PEA: {
    id: 'PEA',
    nameKo: '무맥성 전기활동',
    nameEn: 'Pulseless Electrical Activity',
    shortLabel: 'PEA',
    shockable: false,
    pulseless: true,
    defaultHr: 52,
    description: '심전도 파형은 보이지만 실제 심장 수축·맥박·혈압이 없는 심정지 상태 (제세동 비적응증)',
    descriptionEn: 'Organized ECG electrical trace without mechanical pulse or blood pressure (non-shockable)',
  },
  ASYSTOLE: {
    id: 'ASYSTOLE',
    nameKo: '무수축 (심정지 평탄선)',
    nameEn: 'Asystole (Flatline)',
    shortLabel: 'ASYSTOLE',
    shockable: false,
    pulseless: true,
    defaultHr: 0,
    description: '심장의 전기적 활동이 완전히 소실된 평탄선 (제세동 대상 아님 — CPR과 에피네프린 시행)',
    descriptionEn: 'Complete absence of cardiac electrical activity (non-shockable — CPR & epinephrine)',
  },
  STEMI: {
    id: 'STEMI',
    nameKo: '급성 심근경색 (ST 상승)',
    nameEn: 'ST-Elevation MI (STEMI)',
    shortLabel: 'STEMI',
    shockable: false,
    pulseless: false,
    defaultHr: 106,
    description: '관상동맥 폐색으로 QRS 직후 ST 분절이 특징적으로 상승한 심근경색 파형',
    descriptionEn: 'Coronary occlusion producing hallmark ST-segment elevation after the QRS complex',
  },
  AV_BLOCK_3: {
    id: 'AV_BLOCK_3',
    nameKo: '완전 방실차단 (3도)',
    nameEn: '3rd Degree AV Block',
    shortLabel: '3° AVB',
    shockable: false,
    pulseless: false,
    defaultHr: 36,
    description: '심방(P파)과 심실(느린 넓은 QRS)이 서로 연결되지 않고 따로 뛰는 서맥 부정맥',
    descriptionEn: 'Complete AV dissociation where P waves and slow wide QRS complexes fire independently',
  },
  PVC: {
    id: 'PVC',
    nameKo: '심실조기수축 (PVC / 이단맥)',
    nameEn: 'Ventricular Ectopy (PVC)',
    shortLabel: 'PVC',
    shockable: false,
    pulseless: false,
    defaultHr: 88,
    description: '정상 박동 사이에 P파 없이 조기 발생하는 넓고 기이한 심실 박동과 보상성 휴지기',
    descriptionEn: 'Premature wide, bizarre ventricular beats without P-waves followed by a full compensatory pause',
  },
  PACED: {
    id: 'PACED',
    nameKo: '인공심박동기 (V-Paced)',
    nameEn: 'Ventricular Paced',
    shortLabel: 'V-PACED',
    shockable: false,
    pulseless: false,
    defaultHr: 70,
    description: 'QRS 직전에 뚜렷한 수직 페이싱 스파이크가 선행하고 넓은 QRS가 규칙적으로 뒤따르는 심박동기 리듬',
    descriptionEn: 'Crisp vertical pacemaker spikes immediately preceding regular wide paced QRS complexes',
  },
  HYPERKALEMIA: {
    id: 'HYPERKALEMIA',
    nameKo: '고칼륨혈증 (Peaked T-wave)',
    nameEn: 'Hyperkalemia (Peaked T)',
    shortLabel: 'HYPER-K',
    shockable: false,
    pulseless: false,
    defaultHr: 64,
    description: 'P파가 낮아지고 QRS가 넓어지며 뾰족하고 높은 대칭형 T파(텐트 모양)가 특징적으로 나타나는 전해질 응급 파형',
    descriptionEn: 'Flattened P-waves, widened QRS, and hallmark tall, narrow, symmetrically tented peaked T-waves',
  },
  TORSADES: {
    id: 'TORSADES',
    nameKo: '다형성 심실빈맥 (Torsades de Pointes)',
    nameEn: 'Torsades de Pointes (TdP)',
    shortLabel: 'TdP',
    shockable: true,
    pulseless: true,
    defaultHr: 225,
    description: 'QT 연장·약물 독성 등으로 QRS 축이 리본처럼 기저선을 감고 꼬이며 진폭이 커졌다 작아지는 치명적 다형성 심실빈맥 (제세동 + 황산마그네슘)',
    descriptionEn: 'Polymorphic VT whose QRS axis twists ribbon-like around baseline in waxing-and-waning spindles (shockable + IV magnesium)',
  },
  FINE_VFIB: {
    id: 'FINE_VFIB',
    nameKo: '미세 심실세동 (Fine V-Fib)',
    nameEn: 'Fine Ventricular Fibrillation',
    shortLabel: 'FINE VF',
    shockable: true,
    pulseless: true,
    defaultHr: 0,
    description: '진폭이 매우 작아 무수축 평탄선으로 오인하기 쉬운 불규칙 심실세동 (유도·게인 확인 후 즉시 제세동)',
    descriptionEn: 'Low-amplitude chaotic ventricular quivering easily mistaken for asystole (verify leads/gain — shockable)',
  },
  AGONAL: {
    id: 'AGONAL',
    nameKo: '임종 리듬 (Agonal Rhythm)',
    nameEn: 'Agonal (Dying Heart) Rhythm',
    shortLabel: 'AGONAL',
    shockable: false,
    pulseless: true,
    defaultHr: 22,
    description: '심정지 말기에 극도로 느리고 넓으며 진폭이 점점 줄어드는 심실 탈출파가 나타나다 무수축으로 소멸하는 임종 파형',
    descriptionEn: 'Terminal progressively slowing, widening, fading ventricular complexes deteriorating into asystole (non-shockable)',
  },
  AFLUTTER: {
    id: 'AFLUTTER',
    nameKo: '심방조동 (Atrial Flutter · 톱니파)',
    nameEn: 'Atrial Flutter (Sawtooth)',
    shortLabel: 'A-FLUT',
    shockable: false,
    pulseless: false,
    defaultHr: 150,
    description: '분당 약 300회의 규칙적인 톱니 모양 F파가 기저선을 채우며 2:1~4:1 비율로 심실에 전도되는 부정맥',
    descriptionEn: 'Continuous ~300/min sawtooth atrial F-waves conducted to the ventricles at regular 2:1–4:1 ratios',
  },
  AV_BLOCK_2_M1: {
    id: 'AV_BLOCK_2_M1',
    nameKo: '2도 방실차단 Mobitz I (Wenckebach)',
    nameEn: '2nd Degree AV Block (Wenckebach)',
    shortLabel: '2° AVB-I',
    shockable: false,
    pulseless: false,
    defaultHr: 58,
    description: 'P-R 간격이 박동마다 점점 길어지다 QRS가 한 번씩 탈락하는 주기적 군집 박동 (Wenckebach)',
    descriptionEn: 'Progressive PR-interval prolongation culminating in a dropped QRS beat, then cycle reset (Mobitz I)',
  },
  AV_BLOCK_2_M2: {
    id: 'AV_BLOCK_2_M2',
    nameKo: '2도 방실차단 Mobitz II',
    nameEn: '2nd Degree AV Block (Mobitz II)',
    shortLabel: '2° AVB-II',
    shockable: false,
    pulseless: false,
    defaultHr: 48,
    description: '일정한 P-R 간격에서 예고 없이 갑자기 QRS가 탈락하는 위험 서맥 (3도 완전 방실차단 진행 고위험)',
    descriptionEn: 'Constant PR intervals with sudden unexpected dropped QRS complexes (high risk of complete heart block)',
  },
  ELECTRICAL_ALTERNANS: {
    id: 'ELECTRICAL_ALTERNANS',
    nameKo: '전기적 교대 (심낭압전 · Alternans)',
    nameEn: 'Electrical Alternans (Tamponade)',
    shortLabel: 'ALT-QRS',
    shockable: false,
    pulseless: false,
    defaultHr: 132,
    description: '심낭 삼출액 속에서 심장이 흔들리며 QRS 진폭이 박동마다 크고 작게 교대하고, 흡기 시 혈압이 크게 떨어지는 기이맥을 동반',
    descriptionEn: 'Beat-to-beat alternating tall/small QRS complexes from a swinging heart in cardiac tamponade, paired with pulsus paradoxus',
  },
};

export type Etco2Pattern = 'normal' | 'shark_fin' | 'esophageal' | 'rosc_surge';
export type RespPattern = 'normal' | 'cheyne_stokes' | 'kussmaul' | 'agonal_gasp';
export type AbpDamping = 'normal' | 'overdamped' | 'underdamped';

export interface ArtifactState {
  cprActive: boolean;
  cprRate: number; // compressions per minute (100-120)
  ecgLeadOff: boolean;
  spo2SensorOff: boolean;
  motionNoise: number; // 0..1
  adenosinePause?: boolean; // temporary 2.5s pause right after adenosine
  etco2SharkFin?: boolean; // legacy shorthand for etco2Pattern === 'shark_fin'
  etco2Pattern?: Etco2Pattern; // capnogram morphology (normal / shark_fin / esophageal / rosc_surge)
  respPattern?: RespPattern; // respiratory trace pattern (normal / cheyne_stokes / kussmaul / agonal_gasp)
  abpDamping?: AbpDamping; // arterial line damping (normal / overdamped / underdamped)
  pvcActive?: boolean; // occasional ectopic PVCs overlaid onto sinus rhythm
  pulsusParadoxus?: boolean; // exaggerated inspiratory ABP/Pleth drop (tamponade / severe asthma)
  seizureTremor?: boolean; // rhythmic tremor/shivering pseudo-VT ECG artifact with normal pulse
  pacingNoCapture?: boolean; // transcutaneous pacer spikes failing to capture ventricles
  syncCardioversion?: boolean; // SYNC mode: R-wave markers on ECG + synchronized cardioversion shock
}

export function resolveEtco2Pattern(artifacts: ArtifactState): Etco2Pattern {
  if (artifacts.etco2Pattern) return artifacts.etco2Pattern;
  return artifacts.etco2SharkFin ? 'shark_fin' : 'normal';
}

export type DiscreteEventType =
  | 'DEFIB_CHARGE'
  | 'DEFIB_SHOCK'
  | 'NIBP_MEASURE'
  | 'MEDICATION'
  | 'OXYGEN'
  | 'INTUBATION';

export interface DiscreteEvent {
  id: string;
  type: DiscreteEventType;
  offsetSec: number; // relative to stage start
  energyJ?: number;
  labelKo: string;
  labelEn: string;
}

export interface VitalTargets {
  rhythm: EcgRhythm;
  hr: number;
  spo2: number;
  abpSys: number;
  abpDia: number;
  nibpSys: number;
  nibpDia: number;
  rr: number;
  etco2: number;
  temp: number;
  stElevation: number; // mV, typically 0.0 (-0.3 to +0.5)
  perfusionIndex: number; // 0..1
  pulseless?: boolean; // explicit override (e.g., pulseless V-Tach)
}

export type AlarmLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface AlarmOverride {
  level: AlarmLevel;
  messageEn: string;
  messageKo: string;
}

export interface ScenarioStage {
  id: string;
  title: string;
  durationSec: number;
  transitionSec: number;
  vitals: VitalTargets;
  artifacts: ArtifactState;
  events: DiscreteEvent[];
  clinicalNote: string;
  actorCue?: string;
  alarmOverride?: AlarmOverride;
}

export interface MedicalTermGlossaryItem {
  term: string;
  category:
    | '리듬'
    | '처치'
    | '지표'
    | '장비'
    | '질환'
    | 'Rhythm'
    | 'Intervention'
    | 'Metric'
    | 'Equipment'
    | 'Condition';
  summary: string;
  dramaTip?: string;
}

export type DisplayProfileId =
  | 'ambulance'
  | 'ward'
  | 'er'
  | 'icu'
  | 'smartwatch'
  | 'custom';

export type PatientMode = 'adult' | 'pediatric' | 'neonate';

export interface AlarmLimits {
  hrHigh: number;
  hrLow: number;
  spo2High: number;
  spo2Low: number;
  abpSysHigh: number;
  abpSysLow: number;
  rrHigh: number;
  rrLow: number;
  etco2High: number;
  etco2Low: number;
}

export const DEFAULT_ALARM_LIMITS: Record<PatientMode, AlarmLimits> = {
  adult: {
    hrHigh: 120,
    hrLow: 50,
    spo2High: 100,
    spo2Low: 92,
    abpSysHigh: 160,
    abpSysLow: 90,
    rrHigh: 28,
    rrLow: 8,
    etco2High: 45,
    etco2Low: 30,
  },
  pediatric: {
    hrHigh: 160,
    hrLow: 70,
    spo2High: 100,
    spo2Low: 92,
    abpSysHigh: 125,
    abpSysLow: 75,
    rrHigh: 38,
    rrLow: 15,
    etco2High: 45,
    etco2Low: 30,
  },
  neonate: {
    hrHigh: 180,
    hrLow: 100,
    spo2High: 96,
    spo2Low: 88,
    abpSysHigh: 85,
    abpSysLow: 45,
    rrHigh: 65,
    rrLow: 25,
    etco2High: 48,
    etco2Low: 30,
  },
};

export interface Scenario {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  recommendedProfile: DisplayProfileId;
  recommendedPatientMode?: PatientMode;
  patientDefault: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    room: string;
    diagnosis: string;
  };
  synopsis: string;
  directorNotes: string[];
  glossary: MedicalTermGlossaryItem[];
  stages: ScenarioStage[];
  createdBy: 'preset' | 'ai' | 'custom';
}

export type ThemeId =
  | 'medivue'
  | 'pulsescope'
  | 'sirevue'
  | 'careview'
  | 'vitalwave'
  | 'rescuepulse'
  | 'watch_round'
  | 'watch_square';

export interface ChannelVisibility {
  ecg: boolean;
  abp: boolean;
  spo2: boolean;
  etco2: boolean;
  resp: boolean;
  nibp: boolean;
  temp: boolean;
}

export const DISPLAY_PROFILES: Record<
  Exclude<DisplayProfileId, 'custom'>,
  {
    id: Exclude<DisplayProfileId, 'custom'>;
    labelKo: string;
    labelEn: string;
    description: string;
    descriptionEn: string;
    channels: ChannelVisibility;
  }
> = {
  ambulance: {
    id: 'ambulance',
    labelKo: '구급차 / 미니멀형',
    labelEn: 'Ambulance / Minimal',
    description: 'ECG · SpO₂ · NIBP 3종만 깔끔하게 표시 (클로즈업·구급차 씬 최적화)',
    descriptionEn: 'Clean 3-parameter view: ECG, SpO₂, and NIBP (ideal for EMS & close-ups)',
    channels: {
      ecg: true,
      abp: false,
      spo2: true,
      etco2: false,
      resp: false,
      nibp: true,
      temp: false,
    },
  },
  ward: {
    id: 'ward',
    labelKo: '일반 병동형',
    labelEn: 'General Ward',
    description: 'ECG · SpO₂ · NIBP · RESP 기본 4종 감시',
    descriptionEn: 'Standard 4-parameter ward monitoring: ECG, SpO₂, NIBP, RESP',
    channels: {
      ecg: true,
      abp: false,
      spo2: true,
      etco2: false,
      resp: true,
      nibp: true,
      temp: false,
    },
  },
  er: {
    id: 'er',
    labelKo: '응급실 표준형',
    labelEn: 'ER Standard',
    description: 'ECG · SpO₂ · NIBP · RESP · TEMP 5종 감시',
    descriptionEn: '5-parameter emergency department layout: ECG, SpO₂, NIBP, RESP, TEMP',
    channels: {
      ecg: true,
      abp: false,
      spo2: true,
      etco2: false,
      resp: true,
      nibp: true,
      temp: true,
    },
  },
  icu: {
    id: 'icu',
    labelKo: '중환자실 / 수술실 풀버전',
    labelEn: 'ICU / OR Full Suite',
    description: 'ECG · ABP(동맥압) · SpO₂ · EtCO₂ · RESP · NIBP · TEMP 전체 표시',
    descriptionEn: 'All 7 parameters including invasive ABP & EtCO₂ capnography',
    channels: {
      ecg: true,
      abp: true,
      spo2: true,
      etco2: true,
      resp: true,
      nibp: true,
      temp: true,
    },
  },
  smartwatch: {
    id: 'smartwatch',
    labelKo: '스마트워치 헬스형',
    labelEn: 'Smartwatch Health',
    description: 'ECG(1유도) · SpO₂ · 혈압 · 호흡수 (EtCO₂·ABP 제외, 개별 토글 가능)',
    descriptionEn: 'Single-lead ECG, SpO₂, BP & RESP (EtCO₂ & invasive ABP excluded)',
    channels: {
      ecg: true,
      abp: false,
      spo2: true,
      etco2: false,
      resp: true,
      nibp: true,
      temp: false,
    },
  },
};

export interface MonitorSettings {
  themeId: ThemeId;
  profileId: DisplayProfileId;
  patientMode: PatientMode;
  alarmLimits: AlarmLimits;
  channels: ChannelVisibility;
  language: 'en' | 'ko';
  aspectRatio: '16:9' | '4:3';
  sweepMode: 'erase' | 'scroll';
  sweepSpeed: 25 | 12.5 | 6.25;
  showBrandLogo: boolean;
  customBrandName: string;
  patientName: string;
  patientMeta: string;
  clockMode: 'realtime' | 'custom';
  customClockStart: string; // HH:MM:SS
  showGrid: boolean;
  crtEffect: boolean;
  showWatchBezel: boolean;
  ecgLeadLabel: 'II' | 'I' | 'III' | 'V1' | 'V5';
}

export type SoundProfileId =
  | 'auto'
  | 'philips_iso'
  | 'philips_classic'
  | 'siemens_drager'
  | 'nihon_kohden'
  | 'nihon_kohden_nk2'
  | 'iec_standard'
  | 'ge_carescape'
  | 'zoll_ems'
  | 'smartwatch';

export interface AudioSettings {
  soundProfile: SoundProfileId;
  asystoleFlatlineTone: boolean;
  masterMuted: boolean;
  masterVolume: number;
  pulseVolume: number;
  alarmVolume: number;
  sfxVolume: number;
  pulseMuted: boolean;
  alarmMuted: boolean;
  sfxMuted: boolean;
  includeAudioInRecording: boolean;
}

export interface ActiveAlarm {
  level: AlarmLevel;
  category: 'physiological' | 'technical';
  messageEn: string;
  messageKo: string;
}

export interface EvaluatedVitals {
  timeSec: number;
  stageIndex: number;
  stageElapsedSec: number;
  stage: ScenarioStage;
  rhythm: EcgRhythm;
  hr: number;
  displayHr: number | null; // null renders as '---'
  spo2: number;
  displaySpo2: number | null;
  abpSys: number;
  abpDia: number;
  abpMap: number;
  displayAbp: boolean;
  nibpSys: number;
  nibpDia: number;
  nibpMap: number;
  nibpMeasuring: boolean;
  nibpCuffPressure: number;
  nibpLastTimestampSec: number;
  rr: number;
  displayRr: number | null;
  etco2: number;
  displayEtco2: number | null;
  temp: number;
  stElevation: number;
  perfusionIndex: number;
  pulseless: boolean;
  artifacts: ArtifactState;
  shockElapsedSec: number | null; // seconds since most recent shock, if < 4.5s
  shockPauseSec: number; // electrical stunning pause duration (1.9s arrest defib vs 0.65s sync cardioversion)
  shockEnergyJ: number | null;
  chargingProgress: number | null; // 0..1 while DEFIB_CHARGE active
  chargingEnergyJ: number | null;
  activeEventBanner: { labelKo: string; labelEn: string } | null;
  alarms: ActiveAlarm[];
  highestAlarmLevel: AlarmLevel;
}

export const DEFAULT_MONITOR_SETTINGS: MonitorSettings = {
  themeId: 'medivue',
  profileId: 'icu',
  patientMode: 'adult',
  alarmLimits: { ...DEFAULT_ALARM_LIMITS.adult },
  channels: { ...DISPLAY_PROFILES.icu.channels },
  language: 'en',
  aspectRatio: '16:9',
  sweepMode: 'erase',
  sweepSpeed: 25,
  showBrandLogo: true,
  customBrandName: '',
  patientName: '김민준',
  patientMeta: 'M / 54Y · ER-01',
  clockMode: 'custom',
  customClockStart: '02:14:30',
  showGrid: false,
  crtEffect: false,
  showWatchBezel: true,
  ecgLeadLabel: 'II',
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundProfile: 'auto',
  asystoleFlatlineTone: false,
  masterMuted: false,
  masterVolume: 0.7,
  pulseVolume: 0.55,
  alarmVolume: 0.65,
  sfxVolume: 0.75,
  pulseMuted: false,
  alarmMuted: false,
  sfxMuted: false,
  includeAudioInRecording: true,
};

export function getScenarioDuration(scenario: Scenario): number {
  return scenario.stages.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0);
}
