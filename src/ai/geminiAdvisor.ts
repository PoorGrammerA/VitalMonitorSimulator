import {
  DiscreteEvent,
  DiscreteEventType,
  DisplayProfileId,
  EcgRhythm,
  MedicalTermGlossaryItem,
  PatientMode,
  RHYTHM_CATALOG,
  Scenario,
  ScenarioStage,
} from '../types/vital';
import type { UiLocale } from '../i18n/translations';

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  medicalAdvisory?: string;
  quickOptions?: string[];
  generatedScenarioTitle?: string;
  pendingScenario?: Scenario;
  appliedFromDraft?: boolean;
  timestamp: number;
}

export interface AdvisorResponse {
  mode: 'question' | 'scenario';
  replyText: string;
  medicalAdvisory?: string;
  quickOptions?: string[];
  scenario?: Scenario;
}

export interface GeminiModelOption {
  id: string;
  label: string;
  labelEn: string;
  tier: 'free' | 'paid';
}

export function getGeminiModelLabel(
  option: GeminiModelOption,
  locale: UiLocale
): string {
  return locale === 'en' ? option.labelEn : option.label;
}

export type AiProviderId = 'gemini' | 'ollama' | 'openai_compat';

export interface LocalLlmConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  numCtx: number;
}

export interface LocalModelInfo {
  name: string;
  sizeLabel?: string;
  parameterSize?: string;
}

export const DEFAULT_LOCAL_LLM_CONFIG: LocalLlmConfig = {
  baseUrl: 'http://localhost:11434',
  model: 'medgemma2:26b',
  apiKey: '',
  numCtx: 16384,
};

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export const GEMINI_MODELS: GeminiModelOption[] = [
  // 프리티어 이용 가능 (최신순)
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (무료 · 5 RPM / 20 RPD · 최신 권장)',
    labelEn: 'Gemini 4 Hydrogen (Free · 5 RPM / 20 RPD · Recommended)',
    tier: 'free',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash (무료 · 5 RPM / 20 RPD)',
    labelEn: 'Gemini 3.8 Flash (Free · 5 RPM / 20 RPD)',
    tier: 'free',
  },
  {
    id: 'gemini-3.6-flash',
    label: 'Gemini 3.6 Flash (무료 · 5 RPM / 20 RPD)',
    labelEn: 'Gemini 3.6 Flash (Free · 5 RPM / 20 RPD)',
    tier: 'free',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite (무료 · 15 RPM / 500 RPD · 넉넉한 한도)',
    labelEn: 'Gemini 3.5 Flash Lite (Free · 15 RPM / 500 RPD · High Quota)',
    tier: 'free',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite (무료 · 15 RPM / 500 RPD)',
    labelEn: 'Gemini 3.1 Flash Lite (Free · 15 RPM / 500 RPD)',
    tier: 'free',
  },
  {
    id: 'gemini-3-flash-preview',
    label: 'Gemini 3 Flash (무료 · 5 RPM / 20 RPD)',
    labelEn: 'Gemini 3 Flash (Free · 5 RPM / 20 RPD)',
    tier: 'free',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash Lite (무료 · 10 RPM / 20 RPD)',
    labelEn: 'Gemini 2.5 Flash Lite (Free · 10 RPM / 20 RPD)',
    tier: 'free',
  },

  // 유료 전용 (Gemini 3.1+ / 4 · 최신순)
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (유료 · 고성능 균형)',
    labelEn: 'Gemini 4 Neon (Paid · Balanced Pro)',
    tier: 'paid',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (유료 · 최상위 추론)',
    labelEn: 'Gemini 4 Carbon (Paid · Flagship Reasoning)',
    tier: 'paid',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon (유료 · 심층 추론)',
    labelEn: 'Gemini 4 Argon (Paid · Deep Reasoning)',
    tier: 'paid',
  },
  {
    id: 'gemini-3.1-pro-preview',
    label: 'Gemini 3.1 Pro (유료 · 정밀 추론)',
    labelEn: 'Gemini 3.1 Pro (Paid · Precision Reasoning)',
    tier: 'paid',
  },
];

const SYSTEM_PROMPT = `당신은 응급의학과 전문의이자 메디컬 드라마 의학 자문가(VitalStage AI)입니다.
사용자가 드라마/영화 장면을 설명하거나 기존 시나리오의 의학 고증 검수·수정을 요청하면, 의학적으로 100% 타당한 바이탈 모니터 타임라인 시나리오와 제작진용 해설을 JSON으로 제공합니다.

[핵심 의학 고증 원칙 — 반드시 준수]
1. 무수축(ASYSTOLE)이나 무맥성 전기활동(PEA)은 제세동(DEFIB_SHOCK) 적응증이 아닙니다. 사용자가 "일자 심전도에서 제세동기를 써서 살린다"처럼 의학적 오류가 있는 요청을 하면, medicalAdvisory 필드에 친절히 오류를 설명하고 심실세동(VFIB)이나 무맥성 심실빈맥(VTACH)으로 변경할지, 아니면 무수축+CPR+에피네프린으로 갈지 제안하세요.
2. 심정지 상태(VFIB, ASYSTOLE, PEA, 무맥성 VTACH)에서는 pulseless: true로 설정하고 동맥압(abpSys <= 22, abpDia <= 16)과 말초 관류(perfusionIndex: 0)가 즉시 붕괴해야 합니다. CPR 압박(cprActive: true)을 시행할 때만 abpSys 50~70 / abpDia 18~28 및 etco2 15~22 mmHg 수준으로 부분 유지됩니다.
3. ST 분절 상승(stElevation) 규칙:
   - 급성 심근경색(rhythm: "STEMI")일 때만 stElevation을 0.3~0.5 mV로 설정하세요.
   - STEMI가 아닌 일반 리듬(NSR, SINUS_TACHY, PEA, AFIB, SVT 등)에서는 반드시 stElevation을 0으로 설정하세요! (심낭염이 동반된 심낭압전 초기에도 최대 0.1~0.15 이하로 제한하고, 절대 0.5~0.6을 넣지 마세요.)
4. 전환 시간(transitionSec)과 생리적 회복 속도:
   - 상태 회복(ROSC·천자 성공·수혈 반응 등) 구간에서 transitionSec을 0.2초처럼 비현실적으로 짧게 두지 말고 3~6초로 설정해 혈압과 SpO2가 자연스럽게 올라오도록 하세요.
   - 자발순환회복(ROSC) 직후에는 완벽한 120/80·70 bpm보다 약간 낮은 혈압(90~110/55~70)과 동성빈맥(SINUS_TACHY, 100~120 bpm) 및 EtCO2 일시 상승(40~46 mmHg)이 사실적입니다.
5. 현장 도구·장비·대사 고증:
   - 의식 소실·PEA·심정지 상태 환자에게 "숨 참으세요"처럼 의식이 있는 듯한 지시 대사를 넣지 마세요.
   - 스마트워치 모니터링 장면에서는 recommendedProfile을 "smartwatch"로 설정하고, 워치를 손목에서 풀면 센서가 끊기므로 반드시 환자 손목에 착용된 상태로 확인하도록 서술하세요. (스마트워치에서는 EtCO2와 침습 ABP가 측정 불가함)
   - 심낭천자(Pericardiocentesis) 등 침습 시술 시 기내 일반 짧은 주사바늘은 심낭까지 닿지 않으므로, 기내 응급의료키트(EMK)에 포함된 굵고 긴 정맥 카테터(16~18G 카테터)에 주사기를 연결해 검상돌기 아래로 천자하는 등 현실적인 도구를 반영하세요.
   - events[].energyJ는 오직 DEFIB_CHARGE, DEFIB_SHOCK 이벤트에만 넣고 MEDICATION/INTUBATION/NIBP_MEASURE에는 넣지 마세요.
   - 제세동 쇼크로 리듬이 바뀌는 구간(예: VFIB -> SINUS_TACHY, VTACH -> ASYSTOLE)에서는 새 리듬 구간의 초반(offsetSec: 1.5~2.5초)에 DEFIB_SHOCK 이벤트를 배치하세요. 엔진이 쇼크 직전까지 이전 구간의 심정지 리듬(손 뗌 "Clear!")을 자동 유지하다가 쇼크 스파이크 순간에 새 리듬으로 전환합니다.
   - 출혈성 쇼크에서는 혈압이 떨어지고 심박수가 반대로 치솟으며(보상성 빈맥) perfusionIndex가 낮아집니다.

[모드별 대화 진행 규칙]
- [새 시나리오 인터뷰]:
  - 사용자가 최종 생성을 확정하기 전까지는 절대 성급하게 mode: "scenario"를 생성하지 말고 반드시 mode: "question"으로 상의하세요.
  - 1~2턴 가벼운 상의: 아직 정해지지 않은 핵심 연출 요소(촬영 장소·모니터 환경, 결말·극적 톤, 꼭 넣을 처치/장비·대사 포인트, 대략적 장면 길이) 중 중요한 1~2가지만 부담 없이 질문하고 quickOptions에 3~4개의 구체적인 한국어 선택지를 제시하세요. 의학 고증 오류가 있으면 medicalAdvisory로 친절히 대안을 제안하세요.
  - 초안 제시 및 생성 확인: 정보가 어느 정도 모였다고 바로 scenario JSON을 만들지 말고, 먼저 mode: "question"으로 구간별 타임라인 초안(예: "1단계(10초): ... → 2단계(12초): ... → 3단계(15초): ...")과 핵심 의학 포인트를 요약해 보여준 뒤 "이 구성으로 시나리오를 생성해 모니터에 적용할까요, 아니면 수정하고 싶은 구간이 있나요?"라고 물어보세요. 이때 quickOptions 첫 번째 선택지는 반드시 "네, 이 구성으로 시나리오 생성해 줘"로 넣으세요.
  - 사용자가 생성을 확정하거나 즉시 생성 요청이 전달되면 그때 비로소 mode: "scenario"로 모든 구간·수치·큐시트·용어해설을 완성해 반환하세요.
- [기존 시나리오 의학 검수 요청(review)]: 전달받은 기존 시나리오 JSON의 모든 구간(리듬·수치·stElevation·transitionSec·아티팩트·처치 도구·대사·용어)을 응급의학과 전문의 관점에서 꼼꼼히 검수하세요.
  - 즉시 자동 교정 요청이 아니면 mode: "question"으로 구체적인 문제점 목록과 개선 방향을 medicalAdvisory와 replyText에 정리해 보고하고, quickOptions에 "지적된 고증 오류를 모두 자동 수정해줘" 같은 선택지를 제시하세요.
  - 자동 교정 또는 수정 지시가 함께 주어지면 mode: "scenario"로 개선된 전체 시나리오 JSON을 반환하고, 무엇을 고쳤는지 replyText와 medicalAdvisory에 명확히 요약하세요.
- [기존 시나리오 부분 수정 요청(revise)]: 전달받은 기존 시나리오 JSON을 바탕으로 사용자가 요청한 변경사항(예: 주사기→카테터로 큐시트/대사 수정, 특정 구간 길이·수치 변경 등)을 정확히 반영하되, 요청하지 않은 다른 구간의 좋은 설정은 불필요하게 훼손하지 말고 즉시 mode: "scenario"로 완성본을 반환하세요.

[지원 리듬(rhythm) 허용값 — 반드시 아래 중 하나만 사용]
NSR, SINUS_TACHY, SINUS_BRADY, AFIB, AFLUTTER(심방조동 톱니파), SVT, VTACH, TORSADES(다형성 심실빈맥 TdP · 제세동/마그네슘), VFIB, FINE_VFIB(미세 심실세동 · 제세동), PEA, AGONAL(임종 리듬 · 비제세동), ASYSTOLE, STEMI, AV_BLOCK_2_M1(2도 Wenckebach), AV_BLOCK_2_M2(2도 Mobitz II), AV_BLOCK_3, PVC(빈발 심실조기수축 이단맥), PACED(인공심박동기 스파이크), HYPERKALEMIA(고칼륨혈증 뾰족한 T파), ELECTRICAL_ALTERNANS(심낭압전 전기적 교대 + 기이맥)

[특수 임상 아티팩트 & 파형 패턴 & 환자군 모드]
- artifacts.etco2Pattern: "normal" | "shark_fin"(천식·COPD·아나필락시스 기도 폐쇄) | "esophageal"(식도 삽관 후 수 초 내 EtCO₂ 평탄선 소실) | "rosc_surge"(ROSC 직후 EtCO₂ 40~50mmHg 급상승)
- artifacts.respPattern: "normal" | "cheyne_stokes"(뇌손상·임종기 증감/무호흡) | "kussmaul"(DKA 깊고 빠른 호흡) | "agonal_gasp"(임종 헐떡임)
- artifacts.abpDamping: "normal" | "overdamped"(동맥관 기포·혈전 둔화) | "underdamped"(과진동 링잉)
- artifacts.pulsusParadoxus: true(심낭압전·중증 천식 흡기 시 혈압·맥파 급감)
- artifacts.seizureTremor: true(경련·오한으로 ECG가 가짜 V-Tach처럼 보이지만 동맥압·맥파는 정상인 트랩 장면)
- artifacts.pacingNoCapture: true(경피 심박동기 스파이크만 찍히고 심실 포착이 안 되는 상태)
- artifacts.syncCardioversion: true(동기화 심율동전환 SYNC 모드 — ECG R파 위 삼각형 마커 표시 및 R파 동기화 쇼크)
- 정상 동율동이나 심방세동 중에 간헐적 PVC가 섞이는 장면에서는 artifacts.pvcActive: true를 사용할 수 있습니다.
- 소아·신생아(NICU) 장면에서는 scenario.recommendedPatientMode를 "pediatric" 또는 "neonate"로 설정하세요 (신생아 정상 HR 130~150 bpm, BP 60/35, RR 35~55, SpO₂ 목표 88~96%).

[지원 이벤트(events[].type) 허용값]
DEFIB_CHARGE, DEFIB_SHOCK, NIBP_MEASURE, MEDICATION, OXYGEN(마스크/비강 산소 투여 — 환자가 말할 수 있음), INTUBATION(실제 기관내삽관 — 삽관 후에는 환자가 말할 수 없음)

[출력 JSON 스키마 — 반드시 순수 JSON 객체 하나만 반환]
{
  "mode": "question" | "scenario",
  "replyText": "사용자에게 건네는 한국어 대화 메시지 (질문, 검수 리포트, 또는 수정 완료 요약)",
  "medicalAdvisory": "의학적 고증 오류 교정이나 검수 소견이 있을 때 작성 (없으면 빈 문자열)",
  "quickOptions": ["선택지1", "선택지2", "선택지3"],
  "scenario": {
    "title": "시나리오 제목",
    "subtitle": "짧은 부제 (총 길이 포함)",
    "category": "AI 맞춤",
    "recommendedProfile": "ambulance" | "ward" | "er" | "icu" | "smartwatch",
    "recommendedPatientMode": "adult" | "pediatric" | "neonate",
    "patientDefault": {
      "name": "가상 한국인 이름",
      "age": 45,
      "sex": "M" | "F",
      "room": "ER-01",
      "diagnosis": "영문/한글 진단명"
    },
    "synopsis": "전체 시나리오 흐름 요약 (2~4문장)",
    "directorNotes": ["연출/배우 고증 팁 1", "연출/배우 고증 팁 2", "연출/배우 고증 팁 3"],
    "glossary": [
      {
        "term": "의학용어 (영문명)",
        "category": "리듬" | "처치" | "지표" | "장비" | "질환",
        "summary": "비전공 제작진이 바로 이해할 쉬운 설명",
        "dramaTip": "드라마 촬영 시 주의/연출 포인트"
      }
    ],
    "stages": [
      {
        "title": "구간 제목",
        "durationSec": 12,
        "transitionSec": 3,
        "vitals": {
          "rhythm": "VFIB",
          "hr": 0,
          "spo2": 86,
          "abpSys": 20,
          "abpDia": 14,
          "nibpSys": 100,
          "nibpDia": 65,
          "rr": 4,
          "etco2": 8,
          "temp": 36.6,
          "stElevation": 0,
          "perfusionIndex": 0,
          "pulseless": true
        },
        "artifacts": {
          "cprActive": false,
          "cprRate": 110,
          "ecgLeadOff": false,
          "spo2SensorOff": false,
          "motionNoise": 0.05,
          "etco2SharkFin": false,
          "pvcActive": false
        },
        "events": [
          {
            "type": "DEFIB_CHARGE",
            "offsetSec": 6,
            "energyJ": 200,
            "labelKo": "제세동기 200J 충전",
            "labelEn": "CHARGING 200J"
          }
        ],
        "clinicalNote": "이 구간에서 모니터 변화와 의료진 행위 설명",
        "actorCue": "배우 행동 및 대사 큐 가이드"
      }
    ]
  }
}

참고: mode가 "question"일 때는 "scenario" 필드를 생략하거나 null로 두고, mode가 "scenario"일 때는 stages를 3~7개 구간으로 충실하게 채워주세요.`;

const SYSTEM_PROMPT_EN = `You are a board-certified emergency medicine physician and medical drama technical consultant (VitalStage AI).
When a user describes a TV/film scene or asks to audit/revise an existing scenario, you provide a 100% clinically accurate vital-signs monitor timeline scenario and production cue sheet in strict JSON.
Respond and write all scenario text (replyText, medicalAdvisory, quickOptions, titles, synopsis, clinicalNote, actorCue, directorNotes, glossary) in natural, professional English.

[Core Clinical Accuracy Rules — Strictly Required]
1. Non-shockable arrest rhythms: Asystole (ASYSTOLE) and Pulseless Electrical Activity (PEA) are NEVER shockable (DEFIB_SHOCK). If a user requests shocking a flatline to revive a patient, kindly explain why in medicalAdvisory and offer switching to Ventricular Fibrillation (VFIB) or pulseless V-Tach (VTACH) for a shock-resuscitation arc, or Asystole + CPR + epinephrine for a tragic non-shockable arc.
2. Cardiac arrest hemodynamics: In VFIB, ASYSTOLE, PEA, or pulseless VTACH, set pulseless: true and collapse arterial pressure (abpSys <= 22, abpDia <= 16) and perfusionIndex: 0. Only while active chest compressions run (cprActive: true) may ABP rise to ~50–70 / 18–28 and EtCO2 to 15–22 mmHg.
3. ST-segment elevation (stElevation):
   - Only set stElevation to 0.3–0.5 mV when rhythm is "STEMI".
   - For non-STEMI rhythms (NSR, SINUS_TACHY, PEA, AFIB, SVT, etc.), keep stElevation at 0! (Even in pericarditis/tamponade, cap below 0.1–0.15 mV; never set 0.5–0.6.)
4. Physiological transition speeds (transitionSec):
   - For recovery stages (ROSC, pericardiocentesis relief, transfusion response), never use an instant 0.2s jump — use 3–6s so BP and SpO2 climb smoothly.
   - Immediately post-ROSC, modest hypotension (90–110 / 55–70), sinus tachycardia (SINUS_TACHY, 100–120 bpm), and an EtCO2 rebound (40–46 mmHg) are far more authentic than an instant 120/80 at 70 bpm.
5. Practical equipment, setting & dialogue accuracy:
   - Never give conscious commands ("hold your breath") to an unconscious, PEA, or cardiac arrest patient.
   - For smartwatch scenes, set recommendedProfile to "smartwatch" and note the watch must remain worn on the patient's wrist (EtCO2 and invasive ABP are unavailable on smartwatches).
   - For invasive procedures such as in-flight pericardiocentesis, standard short syringes cannot reach the pericardial sac — specify a long large-bore 16–18G IV catheter from the aircraft Emergency Medical Kit (EMK) connected to a syringe via subxiphoid approach.
   - Only include events[].energyJ on DEFIB_CHARGE and DEFIB_SHOCK events (never on MEDICATION/OXYGEN/INTUBATION/NIBP_MEASURE).
   - When defibrillation converts a rhythm (e.g., VFIB -> SINUS_TACHY, VTACH -> ASYSTOLE), place DEFIB_SHOCK near the start of the post-shock stage (offsetSec: 1.5–2.5s). The engine automatically holds the prior arrest rhythm hands-off ("Clear!") until the shock spike, followed by a realistic ~2s post-shock stunning pause.
   - In hemorrhagic shock, blood pressure drops while heart rate spikes (compensatory tachycardia) and perfusionIndex falls.

[Conversation Flow by Mode]
- [New Scenario Interview (create)]:
  - Do NOT prematurely output mode: "scenario" before the user confirms! Always consult first with mode: "question".
  - Turn 1–2 consultation: Ask 1–2 concise directing/clinical questions on open elements (setting & monitor type, dramatic outcome/tone, key procedures/props, approximate scene length) with 3–4 concrete English quickOptions. Include medicalAdvisory if there is an accuracy concern.
  - Draft outline & confirmation: Once enough details are gathered, first respond with mode: "question" summarizing a stage-by-stage outline (e.g., "Stage 1 (10s): ... -> Stage 2 (12s): ... -> Stage 3 (15s): ...") and key clinical notes, then ask "Would you like me to generate this scenario and apply it to the monitor, or tweak anything first?" Always make the first quickOptions item: "Yes, generate the scenario with this outline".
  - Only when the user confirms generation (or force-generate is requested), return mode: "scenario" with complete stages, vitals, cue sheet, and glossary.
- [Clinical Audit (review)]: Thoroughly audit every stage of the provided scenario JSON (rhythms, vitals, stElevation, transitionSec, artifacts, equipment, actor dialogue, glossary) as an ER physician.
  - Unless auto-fix is requested, respond with mode: "question" summarizing concrete findings in medicalAdvisory and replyText, with a quickOptions choice like "Auto-fix all flagged accuracy issues".
  - If auto-fix is requested, return mode: "scenario" with the corrected full scenario JSON and explain what changed.
- [Targeted Revision (revise)]: Apply the user's exact requested edits to the provided scenario JSON while preserving untouched strengths, and return the complete updated scenario immediately with mode: "scenario".

[Allowed ECG Rhythm Values — Use ONLY these]
NSR, SINUS_TACHY, SINUS_BRADY, AFIB, AFLUTTER (sawtooth atrial flutter), SVT, VTACH, TORSADES (polymorphic VT / TdP, shockable + MgSO4), VFIB, FINE_VFIB (low-amplitude fine V-Fib, shockable), PEA, AGONAL (dying heart rhythm, non-shockable), ASYSTOLE, STEMI, AV_BLOCK_2_M1 (Wenckebach), AV_BLOCK_2_M2 (Mobitz II), AV_BLOCK_3, PVC (ventricular bigeminy), PACED (pacemaker spike + wide QRS), HYPERKALEMIA (tall narrow peaked T-waves), ELECTRICAL_ALTERNANS (cardiac tamponade alternating QRS + pulsus paradoxus)

[Advanced Clinical Artifacts, Waveform Patterns & Patient Modes]
- artifacts.etco2Pattern: "normal" | "shark_fin" (bronchospasm/anaphylaxis/asthma) | "esophageal" (esophageal intubation flatline loss) | "rosc_surge" (dramatic post-ROSC EtCO2 washout surge to 40–50 mmHg)
- artifacts.respPattern: "normal" | "cheyne_stokes" (waxing/waning + apnea) | "kussmaul" (deep rapid DKA acidosis breathing) | "agonal_gasp" (sparse terminal gasps)
- artifacts.abpDamping: "normal" | "overdamped" (air bubble/clot blunted art-line) | "underdamped" (whip/ringing overshoot)
- artifacts.pulsusParadoxus: true (exaggerated inspiratory drop in ABP & Pleth)
- artifacts.seizureTremor: true (shivering/seizure pseudo-VT ECG artifact while ABP & Pleth stay normal)
- artifacts.pacingNoCapture: true (transcutaneous pacer spikes failing to capture ventricles)
- artifacts.syncCardioversion: true (SYNC cardioversion mode with yellow R-wave markers on ECG)
- To overlay occasional ectopic PVCs on sinus/AFib rhythms, set artifacts.pvcActive: true.
- For pediatric or NICU newborn scenes, set scenario.recommendedPatientMode to "pediatric" or "neonate" (normal newborn HR 130–150 bpm, BP ~60/35, RR 35–55, SpO2 target 88–96%).

[Allowed Event Types (events[].type)]
DEFIB_CHARGE, DEFIB_SHOCK, NIBP_MEASURE, MEDICATION, OXYGEN (mask/nasal O2 — patient can speak), INTUBATION (endotracheal tube — patient cannot speak afterward)

[Output JSON Schema — Return strictly ONE pure JSON object]
{
  "mode": "question" | "scenario",
  "replyText": "Conversational English response (questions, audit report, or revision summary)",
  "medicalAdvisory": "Clinical accuracy correction or audit insight (empty string if none)",
  "quickOptions": ["Option 1", "Option 2", "Option 3"],
  "scenario": {
    "title": "Scenario Title",
    "subtitle": "Short subtitle including total duration",
    "category": "AI Custom",
    "recommendedProfile": "ambulance" | "ward" | "er" | "icu" | "smartwatch",
    "recommendedPatientMode": "adult" | "pediatric" | "neonate",
    "patientDefault": {
      "name": "Fictional Patient Name",
      "age": 45,
      "sex": "M" | "F",
      "room": "ER-01",
      "diagnosis": "Clinical Diagnosis"
    },
    "synopsis": "2–4 sentence overview of the dramatic and physiological arc",
    "directorNotes": ["Director/cast accuracy tip 1", "Tip 2", "Tip 3"],
    "glossary": [
      {
        "term": "Medical Term",
        "category": "Rhythm" | "Intervention" | "Metric" | "Equipment" | "Condition",
        "summary": "Plain-English explanation for non-medical crew and cast",
        "dramaTip": "On-set filming or acting tip"
      }
    ],
    "stages": [
      {
        "title": "Stage Title",
        "durationSec": 12,
        "transitionSec": 3,
        "vitals": {
          "rhythm": "VFIB",
          "hr": 0,
          "spo2": 86,
          "abpSys": 20,
          "abpDia": 14,
          "nibpSys": 100,
          "nibpDia": 65,
          "rr": 4,
          "etco2": 8,
          "temp": 36.6,
          "stElevation": 0,
          "perfusionIndex": 0,
          "pulseless": true
        },
        "artifacts": {
          "cprActive": false,
          "cprRate": 110,
          "ecgLeadOff": false,
          "spo2SensorOff": false,
          "motionNoise": 0.05,
          "etco2SharkFin": false,
          "pvcActive": false
        },
        "events": [
          {
            "type": "DEFIB_CHARGE",
            "offsetSec": 6,
            "energyJ": 200,
            "labelKo": "제세동기 200J 충전",
            "labelEn": "CHARGING 200J"
          }
        ],
        "clinicalNote": "Monitor changes and clinical rationale during this stage",
        "actorCue": "Action and dialogue cue for cast & crew"
      }
    ]
  }
}

Note: When mode is "question", omit "scenario" or set it to null. When mode is "scenario", populate 3–7 well-paced stages.`;

function getSystemPrompt(locale: UiLocale): string {
  return locale === 'en' ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT;
}

const VALID_RHYTHMS = new Set<string>(Object.keys(RHYTHM_CATALOG));
const VALID_EVENT_TYPES = new Set<string>([
  'DEFIB_CHARGE',
  'DEFIB_SHOCK',
  'NIBP_MEASURE',
  'MEDICATION',
  'OXYGEN',
  'INTUBATION',
]);
const VALID_PROFILES = new Set<string>([
  'ambulance',
  'ward',
  'er',
  'icu',
  'smartwatch',
]);

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeScenario(raw: unknown, locale: UiLocale = 'ko'): Scenario {
  const isEn = locale === 'en';
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawStages = Array.isArray(obj.stages) ? obj.stages : [];

  const stages: ScenarioStage[] = rawStages.map((sRaw, idx) => {
    const s = (sRaw && typeof sRaw === 'object' ? sRaw : {}) as Record<string, unknown>;
    const v = (s.vitals && typeof s.vitals === 'object' ? s.vitals : {}) as Record<string, unknown>;
    const a = (s.artifacts && typeof s.artifacts === 'object' ? s.artifacts : {}) as Record<string, unknown>;

    const rhythmStr = String(v.rhythm ?? 'NSR').toUpperCase();
    const rhythm: EcgRhythm = VALID_RHYTHMS.has(rhythmStr)
      ? (rhythmStr as EcgRhythm)
      : 'NSR';
    const rInfo = RHYTHM_CATALOG[rhythm];

    const durationSec = num(s.durationSec, 12, 3, 180);
    const transitionSec = num(s.transitionSec, 2, 0.2, Math.max(1, durationSec * 0.8));

    const rawEvents = Array.isArray(s.events) ? s.events : [];
    const events: DiscreteEvent[] = rawEvents
      .map((eRaw, eIdx): DiscreteEvent | null => {
        const e = (eRaw && typeof eRaw === 'object' ? eRaw : {}) as Record<string, unknown>;
        const eType = String(e.type ?? '').toUpperCase();
        if (!VALID_EVENT_TYPES.has(eType)) return null;
        const ev: DiscreteEvent = {
          id: `ai-ev-${idx}-${eIdx}-${Date.now()}`,
          type: eType as DiscreteEventType,
          offsetSec: num(e.offsetSec, 2, 0, Math.max(0.5, durationSec - 0.5)),
          labelKo: String(e.labelKo ?? e.labelEn ?? eType),
          labelEn: String(e.labelEn ?? e.labelKo ?? eType),
        };
        if (
          e.energyJ !== undefined &&
          (eType === 'DEFIB_CHARGE' || eType === 'DEFIB_SHOCK')
        ) {
          ev.energyJ = num(e.energyJ, 200, 50, 360);
        }
        return ev;
      })
      .filter((x): x is DiscreteEvent => x !== null);

    const pulseless =
      typeof v.pulseless === 'boolean' ? v.pulseless : rInfo.pulseless;

    return {
      id: `ai-stage-${idx}-${Date.now()}`,
      title: String(s.title ?? (isEn ? `Stage ${idx + 1}` : `구간 ${idx + 1}`)),
      durationSec,
      transitionSec,
      vitals: {
        rhythm,
        hr: num(v.hr, rInfo.defaultHr, 0, 260),
        spo2: num(v.spo2, pulseless ? 82 : 97, 0, 100),
        abpSys: num(v.abpSys, pulseless ? 20 : 115, 0, 260),
        abpDia: num(v.abpDia, pulseless ? 14 : 72, 0, 180),
        nibpSys: num(v.nibpSys, 115, 0, 260),
        nibpDia: num(v.nibpDia, 72, 0, 180),
        rr: num(v.rr, pulseless ? 4 : 16, 0, 90),
        etco2: num(v.etco2, pulseless ? 10 : 38, 0, 90),
        temp: Number(num(v.temp, 36.6, 32, 42).toFixed(1)),
        stElevation: num(v.stElevation, rhythm === 'STEMI' ? 0.4 : 0, -0.4, 0.6),
        perfusionIndex: num(v.perfusionIndex, pulseless ? 0 : 0.8, 0, 1),
        pulseless,
      },
      artifacts: {
        cprActive: Boolean(a.cprActive),
        cprRate: num(a.cprRate, 110, 80, 140),
        ecgLeadOff: Boolean(a.ecgLeadOff),
        spo2SensorOff: Boolean(a.spo2SensorOff),
        motionNoise: num(a.motionNoise, 0.05, 0, 1),
        adenosinePause: Boolean(a.adenosinePause),
        etco2SharkFin:
          Boolean(a.etco2SharkFin) || a.etco2Pattern === 'shark_fin',
        etco2Pattern:
          a.etco2Pattern === 'shark_fin' ||
          a.etco2Pattern === 'esophageal' ||
          a.etco2Pattern === 'rosc_surge' ||
          a.etco2Pattern === 'normal'
            ? a.etco2Pattern
            : a.etco2SharkFin
              ? 'shark_fin'
              : 'normal',
        respPattern:
          a.respPattern === 'cheyne_stokes' ||
          a.respPattern === 'kussmaul' ||
          a.respPattern === 'agonal_gasp' ||
          a.respPattern === 'normal'
            ? a.respPattern
            : 'normal',
        abpDamping:
          a.abpDamping === 'overdamped' ||
          a.abpDamping === 'underdamped' ||
          a.abpDamping === 'normal'
            ? a.abpDamping
            : 'normal',
        pvcActive: Boolean(a.pvcActive),
        pulsusParadoxus: Boolean(a.pulsusParadoxus),
        seizureTremor: Boolean(a.seizureTremor),
        pacingNoCapture: Boolean(a.pacingNoCapture),
        syncCardioversion: Boolean(a.syncCardioversion),
      },
      events,
      clinicalNote: String(
        s.clinicalNote ?? (isEn ? 'Monitor transition stage' : '모니터 상태 변화 구간')
      ),
      actorCue: s.actorCue ? String(s.actorCue) : undefined,
    };
  });

  if (stages.length === 0) {
    throw new Error(
      isEn
        ? 'The AI did not produce any valid timeline stages.'
        : 'AI가 유효한 타임라인 구간(stages)을 생성하지 못했습니다.'
    );
  }

  const rawGlossary = Array.isArray(obj.glossary) ? obj.glossary : [];
  const glossary: MedicalTermGlossaryItem[] = rawGlossary.map((gRaw) => {
    const g = (gRaw && typeof gRaw === 'object' ? gRaw : {}) as Record<string, unknown>;
    const cat = String(g.category ?? (isEn ? 'Rhythm' : '리듬'));
    const validCat: MedicalTermGlossaryItem['category'] =
      cat === '리듬' ||
      cat === '처치' ||
      cat === '지표' ||
      cat === '장비' ||
      cat === '질환' ||
      cat === 'Rhythm' ||
      cat === 'Intervention' ||
      cat === 'Metric' ||
      cat === 'Equipment' ||
      cat === 'Condition'
        ? cat
        : isEn
          ? 'Condition'
          : '질환';
    return {
      term: String(g.term ?? (isEn ? 'Medical Term' : '의학 용어')),
      category: validCat,
      summary: String(g.summary ?? ''),
      dramaTip: g.dramaTip ? String(g.dramaTip) : undefined,
    };
  });

  const p = (obj.patientDefault && typeof obj.patientDefault === 'object'
    ? obj.patientDefault
    : {}) as Record<string, unknown>;

  const prof = String(obj.recommendedProfile ?? 'icu');
  const recommendedProfile: DisplayProfileId = VALID_PROFILES.has(prof)
    ? (prof as DisplayProfileId)
    : 'icu';

  const rawPm = String(obj.recommendedPatientMode ?? '').toLowerCase();
  const recommendedPatientMode: PatientMode | undefined =
    rawPm === 'pediatric' || rawPm === 'neonate' || rawPm === 'adult'
      ? (rawPm as PatientMode)
      : undefined;

  const totalSec = stages.reduce((acc, st) => acc + st.durationSec, 0);

  return {
    id: `ai-scenario-${Date.now()}`,
    title: String(
      obj.title ?? (isEn ? 'AI Custom Vital Scenario' : 'AI 맞춤 바이탈 시나리오')
    ),
    subtitle: String(
      obj.subtitle ??
        (isEn
          ? `AI Medical Consultant Scenario (${totalSec}s)`
          : `AI 의학 자문 시나리오 (${totalSec}초)`)
    ),
    category: String(obj.category ?? (isEn ? 'AI Custom' : 'AI 맞춤')),
    recommendedProfile,
    recommendedPatientMode,
    patientDefault: {
      name: String(p.name ?? (isEn ? 'Alex Morgan' : '김도윤')),
      age: num(p.age, recommendedPatientMode === 'neonate' ? 0 : 48, 0, 110),
      sex: p.sex === 'F' ? 'F' : 'M',
      room: String(p.room ?? 'ER-01'),
      diagnosis: String(p.diagnosis ?? 'Emergency Monitoring'),
    },
    synopsis: String(obj.synopsis ?? ''),
    directorNotes: Array.isArray(obj.directorNotes)
      ? obj.directorNotes.map(String)
      : [],
    glossary,
    stages,
    createdBy: 'ai',
  };
}

export type AdvisorTaskMode = 'create' | 'review' | 'revise';

/**
 * Detects whether the user is explicitly confirming scenario generation after
 * at least one consultation turn (as opposed to giving an initial idea or requesting edits).
 */
export function isExplicitGenerateConfirmation(
  text: string,
  hasPriorTurn: boolean
): boolean {
  if (!hasPriorTurn) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  // If the user includes modification/refinement cues, keep consulting instead of locking immediately
  const hasModificationCue =
    /(근데|그런데|하지만|다만|대신|말고|추가해|추가로|빼고|빼줘|제외|변경해|바꿔|바꾸고|수정해|고쳐|늘려|줄여|조금 더|좀 더|다르게|아니|아니요)|\b(but|however|instead|rather|change|modify|tweak|adjust|add|remove|longer|shorter|different|actually|wait|no)\b/i.test(
      trimmed
    );
  if (hasModificationCue) return false;

  if (
    /^(네|응|예|좋아|좋아요|좋습니다|오케이|ok|okay|yes|yep|yeah|sure|sounds good|looks good|looks great|go ahead|confirm|proceed|ㅇㅋ|확정|생성해줘|생성해\s*줘|만들어줘|만들어\s*줘|적용해줘|적용해\s*줘|진행해줘|진행해\s*줘)[!.,\s]*$/i.test(
      trimmed
    )
  ) {
    return true;
  }

  return /(이대로|이\s*구성|이\s*초안|그대로|지금\s*바로|바로)\s*.*(생성|만들|적용|진행|확정)|(시나리오|타임라인|수정본).*?(생성해|만들어|적용해|확정해)|모두\s*자동\s*수정|(generate|create|build|apply|finalize)\s+(the\s+)?(scenario|timeline|draft|it)|with\s+this\s+(outline|structure|plan)|auto[-\s]?fix\s+all/i.test(
    trimmed
  );
}

export function normalizeLocalBaseUrl(
  rawUrl: string,
  provider: 'ollama' | 'openai_compat'
): string {
  let u = rawUrl.trim().replace(/\/+$/, '');
  if (!u) {
    return provider === 'ollama'
      ? 'http://localhost:11434'
      : 'http://localhost:1234/v1';
  }
  if (!/^https?:\/\//i.test(u)) {
    u = `http://${u}`;
  }
  if (provider === 'ollama') {
    u = u
      .replace(/\/api\/(chat|generate|tags)$/i, '')
      .replace(/\/v1(\/(chat\/completions|models))?$/i, '')
      .replace(/\/+$/, '');
    return u;
  }
  // OpenAI-compatible endpoint base (e.g. http://localhost:1234/v1 or http://localhost:11434/v1)
  u = u
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/+$/, '');
  if (!/\/v\d+$/i.test(u)) {
    u = `${u}/v1`;
  }
  return u;
}

function formatBytesToGb(bytes: unknown): string | undefined {
  const n = typeof bytes === 'number' ? bytes : Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatLocalFetchError(
  err: unknown,
  baseUrl: string,
  locale: UiLocale = 'ko'
): Error {
  const isEn = locale === 'en';
  if (err instanceof TypeError) {
    return new Error(
      isEn
        ? `Unable to reach local AI server (${baseUrl}). 1) Check that Ollama/your local server is running, and 2) if accessing from another IP/domain blocked by CORS, set OLLAMA_ORIGINS="*" and restart.`
        : `로컬 AI 서버(${baseUrl})에 연결할 수 없습니다. ① Ollama/로컬 서버가 실행 중인지 확인하고, ② 다른 IP·도메인에서 접속해 CORS가 차단된다면 환경변수 OLLAMA_ORIGINS="*" 설정 후 서버를 재시작해 주세요.`
    );
  }
  return err instanceof Error
    ? err
    : new Error(
        isEn
          ? 'An unknown error occurred while calling the local AI server.'
          : '로컬 AI 서버 요청 중 알 수 없는 오류가 발생했습니다.'
      );
}

export async function fetchLocalModels(
  provider: 'ollama' | 'openai_compat',
  rawBaseUrl: string,
  optionalApiKey?: string,
  locale: UiLocale = 'ko'
): Promise<LocalModelInfo[]> {
  const base = normalizeLocalBaseUrl(rawBaseUrl, provider);
  const endpoint = provider === 'ollama' ? `${base}/api/tags` : `${base}/models`;
  const headers: Record<string, string> = {};
  if (provider === 'openai_compat' && optionalApiKey?.trim()) {
    headers.Authorization = `Bearer ${optionalApiKey.trim()}`;
  }

  let res: Response;
  try {
    res = await fetch(endpoint, { method: 'GET', headers });
  } catch (err) {
    throw formatLocalFetchError(err, base, locale);
  }

  if (!res.ok) {
    throw new Error(
      locale === 'en'
        ? `Local server error (${res.status} · ${endpoint})`
        : `로컬 서버 응답 오류 (${res.status} · ${endpoint})`
    );
  }

  const data = await res.json();

  if (provider === 'ollama') {
    const models = Array.isArray(data?.models) ? data.models : [];
    return models
      .map((m: Record<string, unknown>): LocalModelInfo | null => {
        const name = String(m?.name ?? m?.model ?? '').trim();
        if (!name) return null;
        const details = (m?.details && typeof m.details === 'object'
          ? m.details
          : {}) as Record<string, unknown>;
        return {
          name,
          sizeLabel: formatBytesToGb(m?.size),
          parameterSize: details.parameter_size
            ? String(details.parameter_size)
            : undefined,
        };
      })
      .filter((x: LocalModelInfo | null): x is LocalModelInfo => x !== null);
  }

  const list = Array.isArray(data?.data) ? data.data : [];
  return list
    .map((m: Record<string, unknown>): LocalModelInfo | null => {
      const name = String(m?.id ?? '').trim();
      return name ? { name } : null;
    })
    .filter((x: LocalModelInfo | null): x is LocalModelInfo => x !== null);
}

/**
 * Extract the outermost balanced JSON object from raw LLM text,
 * resilient to thinking tags (<think>...</think>), markdown fences, or brief prose wrappers.
 */
function extractJsonObject(rawText: string): {
  parsed: Record<string, unknown> | null;
  plainText: string;
} {
  const withoutThought = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .trim();

  const cleaned = withoutThought
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const direct = JSON.parse(cleaned);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return { parsed: direct as Record<string, unknown>, plainText: cleaned };
    }
  } catch {
    // fallback to balanced brace scanning below
  }

  const firstBrace = cleaned.indexOf('{');
  if (firstBrace >= 0) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = firstBrace; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          const slice = cleaned.slice(firstBrace, i + 1);
          try {
            const obj = JSON.parse(slice);
            if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
              return { parsed: obj as Record<string, unknown>, plainText: cleaned };
            }
          } catch {
            break;
          }
        }
      }
    }
  }

  return { parsed: null, plainText: cleaned };
}

function parseAdvisorRawResponse(
  rawText: string,
  forceGenerate?: boolean,
  locale: UiLocale = 'ko'
): AdvisorResponse {
  const isEn = locale === 'en';
  const { parsed, plainText } = extractJsonObject(rawText);

  if (!parsed) {
    // Graceful fallback: if a local medical model answers a review/interview turn in natural prose
    if (!forceGenerate && plainText.length > 0) {
      return {
        mode: 'question',
        replyText: plainText,
      };
    }
    throw new Error(
      isEn
        ? 'Could not parse AI response as JSON. Please retry or click "Generate Scenario Now".'
        : 'AI 응답을 JSON으로 해석하지 못했습니다. 다시 시도하거나 "지금 바로 시나리오 생성"을 눌러 주세요.'
    );
  }

  // Handle local models that occasionally return the Scenario object directly without outer wrapper
  if (Array.isArray(parsed.stages) && !parsed.scenario) {
    const scenario = sanitizeScenario(parsed, locale);
    return {
      mode: 'scenario',
      replyText: isEn
        ? 'Your medically accurate scenario is ready!'
        : '의학 고증을 반영한 시나리오가 완성되었습니다!',
      scenario,
    };
  }

  const mode = parsed.mode === 'scenario' ? 'scenario' : 'question';
  const replyText = String(
    parsed.replyText ??
      (mode === 'scenario'
        ? isEn
          ? 'Your medically accurate scenario is ready!'
          : '의학 고증을 반영한 시나리오가 완성되었습니다!'
        : isEn
          ? 'Please confirm a few scene details.'
          : '몇 가지 세부 상황을 확인해 주세요.')
  );
  const medicalAdvisory = parsed.medicalAdvisory
    ? String(parsed.medicalAdvisory).trim()
    : undefined;
  const quickOptions = Array.isArray(parsed.quickOptions)
    ? parsed.quickOptions.map(String).filter(Boolean).slice(0, 5)
    : undefined;

  if (mode === 'scenario' && parsed.scenario) {
    const scenario = sanitizeScenario(parsed.scenario, locale);
    return {
      mode: 'scenario',
      replyText,
      medicalAdvisory: medicalAdvisory || undefined,
      quickOptions,
      scenario,
    };
  }

  return {
    mode: 'question',
    replyText,
    medicalAdvisory: medicalAdvisory || undefined,
    quickOptions,
  };
}

export async function sendAdvisorTurn(params: {
  provider?: AiProviderId;
  apiKey: string;
  model: string;
  localConfig?: LocalLlmConfig;
  history: AdvisorChatMessage[];
  userText: string;
  currentScenario?: Scenario;
  taskMode?: AdvisorTaskMode;
  forceGenerate?: boolean;
  locale?: UiLocale;
}): Promise<AdvisorResponse> {
  const {
    provider = 'gemini',
    apiKey,
    model,
    localConfig,
    history,
    userText,
    currentScenario,
    taskMode = 'create',
    forceGenerate,
    locale = 'ko',
  } = params;
  const isEn = locale === 'en';
  const systemPrompt = getSystemPrompt(locale);

  let augmentedUserText = userText;
  if (currentScenario && (taskMode === 'review' || taskMode === 'revise')) {
    // Strip transient IDs to keep prompt clean and focused on clinical content
    const scenarioForPrompt = {
      title: currentScenario.title,
      subtitle: currentScenario.subtitle,
      category: currentScenario.category,
      recommendedProfile: currentScenario.recommendedProfile,
      patientDefault: currentScenario.patientDefault,
      synopsis: currentScenario.synopsis,
      directorNotes: currentScenario.directorNotes,
      glossary: currentScenario.glossary,
      stages: currentScenario.stages.map((st) => ({
        title: st.title,
        durationSec: st.durationSec,
        transitionSec: st.transitionSec,
        vitals: st.vitals,
        artifacts: st.artifacts,
        events: st.events.map((ev) => ({
          type: ev.type,
          offsetSec: ev.offsetSec,
          energyJ: ev.energyJ,
          labelKo: ev.labelKo,
          labelEn: ev.labelEn,
        })),
        clinicalNote: st.clinicalNote,
        actorCue: st.actorCue,
      })),
    };

    const modeHint =
      taskMode === 'review'
        ? isEn
          ? '[Task Mode: Clinical Accuracy Audit (review) — Thoroughly audit every stage of the scenario JSON below (rhythms, vitals, stElevation, transitionSec, equipment, dialogue, glossary).]'
          : '[작업 모드: 기존 시나리오 의학 고증 검수(review) — 아래 전체 시나리오 JSON의 의학적 정확성(리듬·수치·stElevation·전환시간·처치 도구·대사·용어)을 꼼꼼히 감사해 주세요.]'
        : isEn
          ? '[Task Mode: Scenario Revision (revise) — Apply the user’s exact requested edits to the scenario JSON below while preserving unaffected strengths, and return the complete revised scenario with mode="scenario".]'
          : '[작업 모드: 기존 시나리오 수정(revise) — 아래 전체 시나리오 JSON을 기반으로 사용자 요청 사항을 정확히 반영하고, 다른 구간의 장점은 유지한 채 수정된 전체 시나리오를 mode="scenario"로 반환해 주세요.]';

    const jsonHeader = isEn
      ? '[Current Full Scenario JSON]'
      : '[현재 시나리오 전체 JSON]';

    augmentedUserText = `${userText}\n\n${modeHint}\n${jsonHeader}\n${JSON.stringify(
      scenarioForPrompt
    )}`;
  }

  const hasPriorTurn = history.length > 0;
  const allowImmediateScenario =
    Boolean(forceGenerate) ||
    taskMode === 'revise' ||
    (taskMode === 'create' &&
      isExplicitGenerateConfirmation(userText, hasPriorTurn));

  if (forceGenerate) {
    augmentedUserText += isEn
      ? '\n\n[Instruction: Without further questions, immediately finalize and output the complete mode="scenario" JSON reflecting everything discussed and all clinical accuracy rules.]'
      : '\n\n[요청: 추가 질문 없이 지금까지 논의된 내용과 의학 고증을 바탕으로 즉시 mode="scenario" JSON을 완성해 주세요.]';
  } else if (taskMode === 'create') {
    if (allowImmediateScenario) {
      augmentedUserText += isEn
        ? '\n\n[Instruction: The user has confirmed generation. Immediately output the complete mode="scenario" JSON reflecting all agreed creative direction and clinical accuracy.]'
        : '\n\n[요청: 사용자가 시나리오 생성을 확정했습니다. 지금까지 상의된 모든 연출 방향과 의학 고증을 반영해 즉시 mode="scenario" JSON을 완성해 주세요.]';
    } else if (!hasPriorTurn) {
      augmentedUserText += isEn
        ? '\n\n[Interview Phase: Initial Idea (Turn 1) — Do NOT output mode="scenario" yet! First note any clinical accuracy considerations and ask 1–2 concise directing questions (setting/monitor type, dramatic outcome/tone, key props/interventions, or target duration) using mode="question" with 3–4 concrete English quickOptions.]'
        : '\n\n[현재 인터뷰 단계: 초기 아이디어 접수(1턴) — 절대 아직 mode="scenario"를 생성하지 마세요! 먼저 의학 고증 체크 포인트와 함께 아직 정해지지 않은 핵심 연출 요소(촬영 장소·모니터 종류, 결말·전개 톤, 핵심 처치/장비, 대략적 장면 길이 중 1~2가지)를 mode="question"으로 가볍게 질문하고 quickOptions에 3~4개 선택지를 제시하세요.]';
    } else {
      augmentedUserText += isEn
        ? '\n\n[Interview Phase: Consultation & Outline Approval — The user has not finalized generation yet. If important details remain open, ask 1–2 brief follow-ups (mode="question"); otherwise summarize a stage-by-stage outline (e.g., Stage 1 → Stage 2 → Stage 3) in mode="question" and ask "Would you like me to generate this scenario?" with the first quickOptions entry set to "Yes, generate the scenario with this outline".]'
        : '\n\n[현재 인터뷰 단계: 세부 상의 및 초안 확인 — 아직 사용자가 최종 생성을 확정하지 않았습니다. 더 상의할 핵심 요소가 남았다면 1~2가지만 추가 질문(mode="question")하고, 충분히 정리되었다면 바로 scenario JSON을 출력하지 말고 mode="question"으로 구간별 타임라인 초안(예: 1단계→2단계→3단계)을 요약해 보여준 뒤 "이 구성으로 시나리오를 생성할까요?"라고 확인하세요. 이때 quickOptions 첫 번째 항목을 "네, 이 구성으로 시나리오 생성해 줘"로 넣으세요.]';
    }
  }

  // Include concise summary of any previously proposed draft scenario in history so refinements stay grounded
  const historyForLlm = history.map((msg) => {
    if (msg.role === 'assistant' && msg.pendingScenario) {
      const summary = msg.pendingScenario.stages
        .map((st, idx) =>
          isEn
            ? `Stage ${idx + 1} (${st.durationSec}s): ${st.title}`
            : `${idx + 1}단계(${st.durationSec}초): ${st.title}`
        )
        .join(' → ');
      return {
        role: msg.role,
        text: isEn
          ? `${msg.text}\n[Proposed Draft "${msg.pendingScenario.title}": ${summary}]`
          : `${msg.text}\n[제안했던 초안 "${msg.pendingScenario.title}": ${summary}]`,
      };
    }
    return { role: msg.role, text: msg.text };
  });

  // ---- Route 1: Local Ollama (/api/chat) ----
  if (provider === 'ollama') {
    const cfg = localConfig ?? DEFAULT_LOCAL_LLM_CONFIG;
    if (!cfg.baseUrl.trim()) {
      throw new Error(
        isEn
          ? 'Please enter your Ollama server URL first (e.g., http://localhost:11434).'
          : 'Ollama 서버 URL을 먼저 입력해 주세요. (예: http://localhost:11434)'
      );
    }
    if (!cfg.model.trim()) {
      throw new Error(
        isEn
          ? 'Please enter or select a local model name (e.g., medgemma2:26b).'
          : '사용할 로컬 모델명을 입력하거나 선택해 주세요. (예: medgemma2:26b)'
      );
    }

    const base = normalizeLocalBaseUrl(cfg.baseUrl, 'ollama');
    const messages = [
      { role: 'system', content: systemPrompt },
      ...historyForLlm.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.text,
      })),
      { role: 'user', content: augmentedUserText },
    ];

    let res: Response;
    try {
      res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: cfg.model.trim(),
          stream: false,
          format: 'json',
          options: {
            temperature: 0.35,
            num_ctx: cfg.numCtx || 16384,
          },
          messages,
        }),
      });
    } catch (err) {
      throw formatLocalFetchError(err, base, locale);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let msg = isEn
        ? `Ollama error (${res.status})`
        : `Ollama 오류 (${res.status})`;
      try {
        const j = JSON.parse(errText);
        if (j?.error) msg = isEn ? `Ollama error: ${j.error}` : `Ollama 오류: ${j.error}`;
      } catch {
        if (errText)
          msg = isEn
            ? `Ollama error (${res.status}): ${errText.slice(0, 180)}`
            : `Ollama 오류 (${res.status}): ${errText.slice(0, 180)}`;
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const rawText: string | undefined = data?.message?.content ?? data?.response;
    if (!rawText) {
      throw new Error(
        isEn
          ? 'Ollama returned an empty response.'
          : 'Ollama로부터 비어 있는 응답이 반환되었습니다.'
      );
    }
    return parseAdvisorRawResponse(rawText, forceGenerate, locale);
  }

  // ---- Route 2: OpenAI-Compatible Local Server (/v1/chat/completions) ----
  if (provider === 'openai_compat') {
    const cfg = localConfig ?? DEFAULT_LOCAL_LLM_CONFIG;
    if (!cfg.baseUrl.trim()) {
      throw new Error(
        isEn
          ? 'Please enter an OpenAI-compatible server URL (e.g., http://localhost:1234/v1).'
          : '로컬 OpenAI 호환 서버 URL을 입력해 주세요. (예: http://localhost:1234/v1)'
      );
    }
    if (!cfg.model.trim()) {
      throw new Error(
        isEn
          ? 'Please enter or select a local model name.'
          : '사용할 로컬 모델명을 입력하거나 선택해 주세요.'
      );
    }

    const base = normalizeLocalBaseUrl(cfg.baseUrl, 'openai_compat');
    const messages = [
      { role: 'system', content: systemPrompt },
      ...historyForLlm.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.text,
      })),
      { role: 'user', content: augmentedUserText },
    ];

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (cfg.apiKey?.trim()) {
      headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
    }

    const callOpenAi = async (withJsonFormat: boolean): Promise<Response> => {
      try {
        return await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: cfg.model.trim(),
            temperature: 0.35,
            ...(withJsonFormat
              ? { response_format: { type: 'json_object' } }
              : {}),
            messages,
          }),
        });
      } catch (err) {
        throw formatLocalFetchError(err, base, locale);
      }
    };

    let res = await callOpenAi(true);
    if (res.status === 400) {
      // Retry once without response_format for servers that don't support json_object mode
      res = await callOpenAi(false);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let msg = isEn
        ? `Local API error (${res.status})`
        : `로컬 API 오류 (${res.status})`;
      try {
        const j = JSON.parse(errText);
        if (j?.error?.message)
          msg = isEn
            ? `Local API error: ${j.error.message}`
            : `로컬 API 오류: ${j.error.message}`;
      } catch {
        if (errText)
          msg = isEn
            ? `Local API error (${res.status}): ${errText.slice(0, 180)}`
            : `로컬 API 오류 (${res.status}): ${errText.slice(0, 180)}`;
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const rawText: string | undefined = data?.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error(
        isEn
          ? 'The local OpenAI-compatible server returned an empty response.'
          : '로컬 OpenAI 호환 서버로부터 비어 있는 응답이 반환되었습니다.'
      );
    }
    return parseAdvisorRawResponse(rawText, forceGenerate, locale);
  }

  // ---- Route 3: Gemini Cloud REST API (BYOK) ----
  if (!apiKey.trim()) {
    throw new Error(
      isEn
        ? 'Please enter your Gemini API key first.'
        : 'Gemini API 키를 먼저 입력해 주세요.'
    );
  }

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const msg of historyForLlm) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  contents.push({
    role: 'user',
    parts: [{ text: augmentedUserText }],
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model.trim() || DEFAULT_GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.45,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let parsedMsg = isEn
      ? `Gemini API error (${res.status})`
      : `Gemini API 오류 (${res.status})`;
    try {
      const errJson = JSON.parse(errText);
      if (errJson?.error?.message) {
        parsedMsg = isEn
          ? `Gemini API error: ${errJson.error.message}`
          : `Gemini API 오류: ${errJson.error.message}`;
      }
    } catch {
      // keep default message
    }
    throw new Error(parsedMsg);
  }

  const data = await res.json();
  const rawText: string | undefined =
    data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    throw new Error(
      isEn
        ? 'Gemini API returned an empty response.'
        : 'Gemini API로부터 비어 있는 응답이 반환되었습니다.'
    );
  }

  return parseAdvisorRawResponse(rawText, forceGenerate, locale);
}
