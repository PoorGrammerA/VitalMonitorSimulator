import { ThemeId } from '../types/vital';

export type MonitorLayoutId =
  | 'philips'
  | 'nihon_kohden'
  | 'siemens'
  | 'ge'
  | 'mindray'
  | 'ems'
  | 'watch_round'
  | 'watch_square';

export interface MonitorTheme {
  id: ThemeId;
  layout: MonitorLayoutId;
  name: string;
  defaultBrandText: string;
  homageNote: string;
  homageNoteEn: string;
  description: string;
  descriptionEn: string;
  bg: string;
  headerBg: string;
  footerBg: string;
  panelBg: string;
  borderColor: string;
  dividerColor: string;
  gridColor: string;
  textPrimary: string;
  textMuted: string;
  fontNumeric: string;
  fontUi: string;
  cardStyle: 'flat' | 'bordered-cards' | 'accent-stripe' | 'classic-crt' | 'ems-rugged';
  waveformGlow: number;
  lineWidth: number;
  showDefibStrip: boolean;
  defaultCrt: boolean;
  isWatch?: 'round' | 'square';
  colors: {
    ecg: string;
    abp: string;
    spo2: string;
    etco2: string;
    resp: string;
    nibp: string;
    temp: string;
    alarmHighBg: string;
    alarmHighText: string;
    alarmMedBg: string;
    alarmMedText: string;
    alarmLowBg: string;
    alarmLowText: string;
  };
}

export const MONITOR_THEMES: Record<ThemeId, MonitorTheme> = {
  medivue: {
    id: 'medivue',
    layout: 'philips',
    name: 'MediVue MX',
    defaultBrandText: 'MediVue MP70',
    homageNote: 'Philips IntelliVue MP70 실측 배치',
    homageNoteEn: 'Philips IntelliVue MP70 Authentic Layout',
    description: '회색 상단 바 · 테두리 없는 좌측 정렬 대형 수치 · 마젠타 NBP · 하단 밝은 회색/노랑/파랑 소프트키',
    descriptionEn: 'Gray status bar · borderless left-aligned large numerics · magenta NBP · yellow/white/blue 3D softkeys',
    bg: '#040608',
    headerBg: '#646c76',
    footerBg: '#1c2026',
    panelBg: '#06080c',
    borderColor: '#3a424d',
    dividerColor: '#242b35',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    textPrimary: '#f4f7fa',
    textMuted: '#9aa4b2',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'flat',
    waveformGlow: 3,
    lineWidth: 2.9,
    showDefibStrip: false,
    defaultCrt: false,
    colors: {
      ecg: '#2dff3f',
      abp: '#ff3636',
      spo2: '#2ef2ff',
      etco2: '#ffe438',
      resp: '#f1f5f9',
      nibp: '#ff6ee6',
      temp: '#d8ff72',
      alarmHighBg: '#e11d2a',
      alarmHighText: '#ffffff',
      alarmMedBg: '#facc15',
      alarmMedText: '#09090b',
      alarmLowBg: '#1ef2ff',
      alarmLowText: '#04121a',
    },
  },

  pulsescope: {
    id: 'pulsescope',
    layout: 'nihon_kohden',
    name: 'PulseScope TS',
    defaultBrandText: 'PulseScope TS',
    homageNote: 'Nihon Kohden LifeScope TS 실측 배치',
    homageNoteEn: 'Nihon Kohden LifeScope TS Authentic Layout',
    description: '좌측 고밀도 수치 칼럼 · 우측 파형 반전 배치 · 좌상단 코발트 블루 버튼 · 우상단 알람 박스/시계',
    descriptionEn: 'Flipped left-numerics / right-waveforms layout · top-left cobalt tabs · top-right alarm banner & clock',
    bg: '#000000',
    headerBg: '#06080c',
    footerBg: '#06080c',
    panelBg: '#05070a',
    borderColor: '#4a5568',
    dividerColor: '#3a4556',
    gridColor: 'rgba(120, 160, 140, 0.09)',
    textPrimary: '#f4f8ff',
    textMuted: '#9ca8b8',
    fontNumeric: '"Inter", "JetBrains Mono", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'classic-crt',
    waveformGlow: 2,
    lineWidth: 2.7,
    showDefibStrip: false,
    defaultCrt: false,
    colors: {
      ecg: '#44ff2e',
      abp: '#ff3b3b',
      spo2: '#3be8ff',
      etco2: '#f4f8ff',
      resp: '#d4e4f7',
      nibp: '#ffe438',
      temp: '#ff9c38',
      alarmHighBg: '#e01e24',
      alarmHighText: '#ffffff',
      alarmMedBg: '#f5d825',
      alarmMedText: '#050505',
      alarmLowBg: '#2bd4ff',
      alarmLowText: '#04121a',
    },
  },

  sirevue: {
    id: 'sirevue',
    layout: 'siemens',
    name: 'SireVue SC7000',
    defaultBrandText: 'SireVue SC 7000',
    homageNote: 'Siemens SC 7000 (Infinity) 실측 배치',
    homageNoteEn: 'Siemens SC 7000 (Infinity) Authentic Layout',
    description: 'L자형 파라미터 박스 · 하단 4칸 스틸블루 그리드 · 흰색 맥파/노랑 CO₂ · 알람 시 박스 전체 노랑/빨강 반전',
    descriptionEn: 'L-shaped steel-blue parameter grid · white pleth & yellow CO₂ · full-box yellow/red alarm inversion',
    bg: '#040608',
    headerBg: '#05080c',
    footerBg: '#1b2b40',
    panelBg: '#070b10',
    borderColor: '#486a88',
    dividerColor: '#3d5c78',
    gridColor: 'rgba(100, 148, 190, 0.08)',
    textPrimary: '#f4f7fb',
    textMuted: '#9cb0c4',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'bordered-cards',
    waveformGlow: 2,
    lineWidth: 2.9,
    showDefibStrip: false,
    defaultCrt: false,
    colors: {
      ecg: '#3dff48',
      abp: '#ff4242',
      spo2: '#f4f7fb',
      etco2: '#f4f03a',
      resp: '#e8f542',
      nibp: '#d8e8f8',
      temp: '#f4f7fb',
      alarmHighBg: '#e02424',
      alarmHighText: '#ffffff',
      alarmMedBg: '#ebf542',
      alarmMedText: '#06080a',
      alarmLowBg: '#38bdf8',
      alarmLowText: '#04121a',
    },
  },

  careview: {
    id: 'careview',
    layout: 'ge',
    name: 'CareView B8',
    defaultBrandText: 'CareView B850',
    homageNote: 'GE CARESCAPE B850 실측 배치',
    homageNoteEn: 'GE CARESCAPE B850 Authentic Layout',
    description: '순흑 파형 · 우측 실버블루 그라데이션 헤더 수치 칼럼 · 노란색 SpO₂ · 하단 민트/블루/노랑 소프트키',
    descriptionEn: 'Pure-black traces · metallic silver-blue header columns · yellow SpO₂ · mint/periwinkle/yellow softkeys',
    bg: '#020406',
    headerBg: '#06090e',
    footerBg: '#0c121c',
    panelBg: '#05080d',
    borderColor: '#9eb2c8',
    dividerColor: '#1e2c3d',
    gridColor: 'rgba(130, 165, 200, 0.09)',
    textPrimary: '#f4f7fb',
    textMuted: '#98a9bc',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'bordered-cards',
    waveformGlow: 2,
    lineWidth: 2.6,
    showDefibStrip: false,
    defaultCrt: false,
    colors: {
      ecg: '#44e65a',
      abp: '#ff3b30',
      spo2: '#ffd426',
      etco2: '#f4f7fb',
      resp: '#d4e2f0',
      nibp: '#f4f7fb',
      temp: '#f4f7fb',
      alarmHighBg: '#e11d2a',
      alarmHighText: '#ffffff',
      alarmMedBg: '#facc15',
      alarmMedText: '#09090b',
      alarmLowBg: '#38bdf8',
      alarmLowText: '#04121a',
    },
  },

  vitalwave: {
    id: 'vitalwave',
    layout: 'mindray',
    name: 'VitalWave N12',
    defaultBrandText: 'VitalWave N12',
    homageNote: 'Mindray BeneVision N12 실측 배치',
    homageNoteEn: 'Mindray BeneVision N12 Authentic Layout',
    description: '슬림 다크 상단 바 · 테두리 없는 좌측 정렬 대형 수치(SpO₂ 수직 바·알람 단일숫자 반전) · 하단 10종 메탈릭 아이콘 키',
    descriptionEn: 'Slim dark bar · vertical SpO₂ pulse bar · single-digit alarm highlight · 10 metallic bottom icon keys',
    bg: '#080a0d',
    headerBg: '#232830',
    footerBg: '#1b1f26',
    panelBg: '#0c0f14',
    borderColor: '#363d48',
    dividerColor: '#242932',
    gridColor: 'rgba(255, 255, 255, 0.06)',
    textPrimary: '#f4f7fa',
    textMuted: '#9ca5b2',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'accent-stripe',
    waveformGlow: 2,
    lineWidth: 2.6,
    showDefibStrip: false,
    defaultCrt: false,
    colors: {
      ecg: '#5ce62e',
      abp: '#df3838',
      spo2: '#7ae8e0',
      etco2: '#ebe646',
      resp: '#e2de46',
      nibp: '#f4f7fa',
      temp: '#f4f7fa',
      alarmHighBg: '#e11d2a',
      alarmHighText: '#ffffff',
      alarmMedBg: '#f2e846',
      alarmMedText: '#09090b',
      alarmLowBg: '#22d3ee',
      alarmLowText: '#04121a',
    },
  },

  rescuepulse: {
    id: 'rescuepulse',
    layout: 'ems',
    name: 'RescuePulse X',
    defaultBrandText: 'RescuePulse X',
    homageNote: 'ZOLL X Series 구급차·제세동기 실측 배치',
    homageNoteEn: 'ZOLL X Series EMS Defibrillator Layout',
    description: '좌측 세로 아이콘 바 · 우측 컬러 리본 파라미터 칼럼(HR/NIBP/Resp/SpO₂/Temp) · CPR 시 실시간 압박 깊이/속도/PPI 대시보드',
    descriptionEn: 'Left icon rail · color-ribbon right stack · live Real CPR Help depth/rate/PPI dashboard during CPR',
    bg: '#020406',
    headerBg: '#090d12',
    footerBg: '#0b1016',
    panelBg: '#05080c',
    borderColor: '#4a5a70',
    dividerColor: '#263140',
    gridColor: 'rgba(255, 255, 255, 0.08)',
    textPrimary: '#f8fafc',
    textMuted: '#94a3b8',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'ems-rugged',
    waveformGlow: 2,
    lineWidth: 2.9,
    showDefibStrip: true,
    defaultCrt: false,
    colors: {
      ecg: '#5ce848',
      abp: '#ff3b3b',
      spo2: '#f5dc28',
      etco2: '#4de0ff',
      resp: '#f4a6c2',
      nibp: '#2ea8ff',
      temp: '#e8eef5',
      alarmHighBg: '#dc2626',
      alarmHighText: '#ffffff',
      alarmMedBg: '#facc15',
      alarmMedText: '#050505',
      alarmLowBg: '#38bdf8',
      alarmLowText: '#04121a',
    },
  },

  watch_round: {
    id: 'watch_round',
    layout: 'watch_round',
    name: 'OrbitWatch Round',
    defaultBrandText: 'OrbitWatch Health',
    homageNote: '원형 스마트워치 (Galaxy / Pixel Watch 스타일)',
    homageNoteEn: 'Round Smartwatch (Galaxy / Pixel Watch Style)',
    description: '원형 AMOLED 워치 화면 — 1유도 ECG · SpO₂ · 광학 혈압 · 호흡수 · 긴급 이상 알림 (EtCO₂·ABP 제외)',
    descriptionEn: 'Round AMOLED face — Lead-I ECG, SpO₂, optical BP, RESP & emergency alerts (no EtCO₂/ABP)',
    bg: '#000000',
    headerBg: '#0b0f14',
    footerBg: '#0b0f14',
    panelBg: '#11161f',
    borderColor: '#2c3647',
    dividerColor: '#1f2937',
    gridColor: 'rgba(255, 77, 109, 0.14)',
    textPrimary: '#f8fafc',
    textMuted: '#94a3b8',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'bordered-cards',
    waveformGlow: 6,
    lineWidth: 3.0,
    showDefibStrip: false,
    defaultCrt: false,
    isWatch: 'round',
    colors: {
      ecg: '#ff3b5c',
      abp: '#ff3b5c',
      spo2: '#38bdf8',
      etco2: '#facc15',
      resp: '#34d399',
      nibp: '#e879f9',
      temp: '#fbbf24',
      alarmHighBg: '#dc2626',
      alarmHighText: '#ffffff',
      alarmMedBg: '#f59e0b',
      alarmMedText: '#09090b',
      alarmLowBg: '#0ea5e9',
      alarmLowText: '#ffffff',
    },
  },

  watch_square: {
    id: 'watch_square',
    layout: 'watch_square',
    name: 'PulseWatch Square',
    defaultBrandText: 'PulseWatch Ultra',
    homageNote: '사각 스마트워치 (Apple Watch / Huawei D2 스타일)',
    homageNoteEn: 'Square Smartwatch (Apple Watch / Huawei D2 Style)',
    description: '사각 라운드 AMOLED 워치 화면 — 1유도 ECG 앱 카드 · SpO₂ 링 게이지 · 커프 혈압 · 호흡수/체온',
    descriptionEn: 'Rounded-square AMOLED — Lead-I ECG card, SpO₂ ring gauge, cuff BP, RESP & skin temp',
    bg: '#000000',
    headerBg: '#0e1116',
    footerBg: '#0e1116',
    panelBg: '#151922',
    borderColor: '#2d3544',
    dividerColor: '#222a38',
    gridColor: 'rgba(255, 59, 92, 0.15)',
    textPrimary: '#ffffff',
    textMuted: '#8e98ab',
    fontNumeric: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    fontUi: '"Inter", "Noto Sans KR", system-ui, sans-serif',
    cardStyle: 'bordered-cards',
    waveformGlow: 5,
    lineWidth: 3.1,
    showDefibStrip: false,
    defaultCrt: false,
    isWatch: 'square',
    colors: {
      ecg: '#ff2d55',
      abp: '#ff2d55',
      spo2: '#00d4ff',
      etco2: '#ffd60a',
      resp: '#30d158',
      nibp: '#bf5af2',
      temp: '#ff9f0a',
      alarmHighBg: '#ff3b30',
      alarmHighText: '#ffffff',
      alarmMedBg: '#ffd60a',
      alarmMedText: '#000000',
      alarmLowBg: '#0a84ff',
      alarmLowText: '#ffffff',
    },
  },
};

export const THEME_LIST: MonitorTheme[] = [
  MONITOR_THEMES.medivue,
  MONITOR_THEMES.pulsescope,
  MONITOR_THEMES.sirevue,
  MONITOR_THEMES.careview,
  MONITOR_THEMES.vitalwave,
  MONITOR_THEMES.rescuepulse,
  MONITOR_THEMES.watch_round,
  MONITOR_THEMES.watch_square,
];
