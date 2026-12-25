export type UiLocale = 'ko' | 'en';

export interface OfflineDemoFlowCopy {
  id: string;
  prompt: string;
  advisory?: string;
  questionText: string;
  choices: Array<{
    label: string;
    presetId: string;
    completionText: string;
  }>;
  defaultPresetId: string;
}

export interface TranslationDict {
  meta: {
    pageTitle: string;
    brandSub: string;
    langSwitchTooltip: string;
  };
  topbar: {
    openScenariosTooltip: string;
    changeHint: string;
    watchRes: string;
    monitorLangKo: string;
    monitorLangEn: string;
    aiTag: string;
    patientModePediatric: string;
    patientModeNeonate: string;
  };
  tabs: {
    scenarios: string;
    ai: string;
    guide: string;
    settings: string;
    editor: string;
  };
  toasts: {
    videoSaved: (filename: string) => string;
    videoSaveError: string;
    scenarioSaved: (title: string) => string;
    scenarioApplied: (title: string) => string;
    scenarioUpdatedAi: (title: string) => string;
    scenarioRevisedSaved: (title: string) => string;
    scenarioImported: (title: string) => string;
    autoRecStarted: (formatLabel: string) => string;
    manualRecStarted: (formatLabel: string) => string;
    recStartError: string;
    fullscreenBlocked: string;
    scenarioDeleted: string;
    scenarioDuplicated: (title: string) => string;
    editsAutoSaved: string;
    copySuffix: string;
    editedSuffix: string;
    audioPauseStarted: string;
    audioPauseResumed: string;
    patientModeSwitched: (modeLabel: string) => string;
  };
  viewport: {
    autoRecording: string;
    recShort: string;
    unlockAudioTooltip: string;
    unlockAudioLabel: string;
    playPauseTitle: string;
    pause: string;
    play: string;
    exitFullscreenTitle: string;
    exitFullscreen: string;
  };
  timeline: {
    cprCue: (rate: number) => string;
    chargingCue: (pct: number) => string;
    shockCue: (energyJ: number) => string;
    sharkFinCue: string;
    esophagealCue: string;
    roscSurgeCue: string;
    cheyneStokesCue: string;
    kussmaulCue: string;
    agonalGaspCue: string;
    overdampedCue: string;
    underdampedCue: string;
    pulsusParadoxusCue: string;
    seizureTremorCue: string;
    pacingNoCaptureCue: string;
    syncModeCue: string;
    pvcCue: string;
    timelineAria: string;
    stageTooltip: (idx: number, title: string, durSec: number) => string;
    playPauseTitle: string;
    pause: string;
    play: string;
    restartTitle: string;
    loopTitle: string;
    audioTitle: string;
    audioLabel: string;
    audioPauseTitle: string;
    audioPauseResumeTitle: string;
    audioPauseLabel: string;
    mixerHeader: string;
    unmuteAll: string;
    muteAll: string;
    soundProfileLabel: string;
    previewLabel: string;
    previewPulse: string;
    previewLow: string;
    previewMed: string;
    previewHigh: string;
    masterVol: string;
    pulseVol: string;
    alarmVol: string;
    sfxVol: string;
    asystoleFlatlineLabel: string;
    includeAudioRecLabel: string;
    autoRecTitle: string;
    autoRecLabel: string;
    manualRecTitle: string;
    manualRecLabel: string;
    stopAutoRecLabel: string;
    stopManualRecLabel: string;
    fullscreenTitle: string;
    fullscreenLabel: string;
  };
  scenarios: {
    allCategory: string;
    newWithAiBtn: string;
    importJsonBtn: string;
    invalidJsonError: string;
    importFailError: string;
    customProfile: string;
    aiOriginBadge: string;
    myScenarioBadge: string;
    playingBadge: string;
    stagesUnit: (n: number) => string;
    aiReviewTooltip: string;
    aiReviewBtn: string;
    cueSheetBtn: string;
    duplicateTooltip: string;
    exportTooltip: string;
    deleteTooltip: string;
    savedSectionTitle: (count: number) => string;
    emptySavedPrefix: string;
    emptySavedHighlight: string;
    emptySavedSuffix: string;
    presetsSectionTitle: (count: number) => string;
  };
  settings: {
    hospitalThemesTitle: (count: number) => string;
    watchThemesTitle: string;
    profilesSectionTitle: string;
    watchHintLead: string;
    watchHintMid: string;
    watchHintEnd: string;
    watchUnsupported: string;
    channels: {
      ecg: { label: string; sub: string };
      spo2: { label: string; sub: string };
      nibp: { label: string; sub: string };
      abp: { label: string; sub: string };
      resp: { label: string; sub: string };
      etco2: { label: string; sub: string };
      temp: { label: string; sub: string };
    };
    formatSectionTitle: string;
    aspectRatioLabel: string;
    aspect16_9: string;
    aspect4_3: string;
    watchFrameLabel: string;
    showWatchBezelLabel: string;
    monitorLangLabel: string;
    monitorLangEnBtn: string;
    monitorLangKoBtn: string;
    sweepModeLabel: string;
    sweepSpeedLabel: string;
    sweepSpeed25: string;
    sweepSpeed12_5: string;
    sweepSpeed6_25: string;
    ecgLeadLabel: string;
    leadII: string;
    leadI: string;
    leadIII: string;
    leadV1: string;
    leadV5: string;
    showGridLabel: string;
    crtEffectLabel: string;
    brandingSectionTitle: string;
    showBrandLogoLabel: string;
    customBrandLabel: string;
    patientNameLabel: string;
    patientNamePlaceholder: string;
    patientMetaLabel: string;
    clockModeLabel: string;
    clockCustomBtn: string;
    clockRealtimeBtn: string;
    clockStartLabel: string;
    patientModeSectionTitle: string;
    patientModeLabel: string;
    modeAdult: string;
    modePediatric: string;
    modeNeonate: string;
    modeHints: {
      adult: string;
      pediatric: string;
      neonate: string;
    };
    alarmLimitsTitle: string;
    resetLimitsBtn: string;
    limitLow: string;
    limitHigh: string;
    limitHr: string;
    limitSpo2: string;
    limitBpSys: string;
    limitRr: string;
    limitEtco2: string;
  };
  guide: {
    aiReviseTooltip: string;
    aiReviseBtn: string;
    copiedBtn: string;
    copyBtn: string;
    printBtn: string;
    jsonBtn: string;
    openBtn: string;
    invalidJsonError: string;
    importFailError: string;
    totalDurationStages: (dur: string, count: number) => string;
    timelineCueTitle: string;
    editStageTooltip: string;
    stageTitleLabel: string;
    clinicalNoteLabel: string;
    actorCueLabel: string;
    cancelBtn: string;
    saveBtn: string;
    cprPill: string;
    leadOffPill: string;
    sharkFinPill: string;
    esophagealPill: string;
    roscSurgePill: string;
    cheyneStokesPill: string;
    kussmaulPill: string;
    agonalGaspPill: string;
    overdampedPill: string;
    underdampedPill: string;
    pulsusParadoxusPill: string;
    seizureTremorPill: string;
    pacingNoCapturePill: string;
    syncModePill: string;
    pvcPill: string;
    actorCuePrefix: string;
    eventOffsetSec: (sec: number) => string;
    directorNotesTitle: string;
    glossaryTitle: string;
    plainHeader: string;
    plainTitlePrefix: string;
    plainPatientPrefix: string;
    plainAgeUnit: (age: number) => string;
    plainLengthPrefix: string;
    plainSynopsisHead: string;
    plainTimelineHead: string;
    plainVitalsPrefix: string;
    plainCprTag: string;
    plainLeadOffTag: string;
    plainNotePrefix: string;
    plainCuePrefix: string;
    plainDirectorHead: string;
    plainGlossaryHead: string;
    plainTipPrefix: string;
  };
  print: {
    title: string;
    patientLabel: string;
    totalSec: (sec: number) => string;
    section1Title: string;
    colTime: string;
    colStageRhythm: string;
    colVitals: string;
    colNotesCue: string;
    cuePrefix: string;
    section2Title: string;
    section3Title: string;
    tipPrefix: string;
  };
  editor: {
    stagesListTitle: (count: number) => string;
    addStageBtn: string;
    newStageTitle: (num: number) => string;
    newStageNote: string;
    copyStageSuffix: string;
    nonShockableHead: string;
    nonShockableBodyBefore: string;
    nonShockableBodyMid1: string;
    nonShockableVfib: string;
    nonShockableOr: string;
    nonShockableVtach: string;
    nonShockableBodyEnd: string;
    arrestBpHead: string;
    arrestBpBody: string;
    editingStageTitle: (idx: number) => string;
    moveUpTitle: string;
    moveDownTitle: string;
    duplicateStageTitle: string;
    deleteStageTitle: string;
    stageTitleLabel: string;
    durationLabel: string;
    transitionLabel: string;
    rhythmLabel: string;
    shockableTag: string;
    hrLabel: string;
    spo2Label: string;
    abpSysLabel: string;
    abpDiaLabel: string;
    nibpSysLabel: string;
    nibpDiaLabel: string;
    rrLabel: string;
    etco2Label: string;
    tempLabel: string;
    perfusionLabel: (pct: number) => string;
    artifactsTitle: string;
    cprArtifactLabel: string;
    pulselessLabel: string;
    ecgLeadOffLabel: string;
    spo2SensorOffLabel: string;
    etco2SharkFinLabel: string;
    pvcArtifactLabel: string;
    pulsusParadoxusLabel: string;
    seizureTremorLabel: string;
    pacingNoCaptureLabel: string;
    syncCardioversionLabel: string;
    etco2PatternLabel: string;
    etco2PatternNormal: string;
    etco2PatternSharkFin: string;
    etco2PatternEsophageal: string;
    etco2PatternRoscSurge: string;
    respPatternLabel: string;
    respPatternNormal: string;
    respPatternCheyneStokes: string;
    respPatternKussmaul: string;
    respPatternAgonalGasp: string;
    abpDampingLabel: string;
    abpDampingNormal: string;
    abpDampingOverdamped: string;
    abpDampingUnderdamped: string;
    eventsTitle: string;
    addChargeBtn: string;
    addShockBtn: string;
    addNibpBtn: string;
    addMedBtn: string;
    addO2Btn: string;
    noEventsText: string;
    eventOffsetTooltip: string;
    secUnit: string;
    clinicalNoteLabel: string;
    actorCueLabel: string;
    actorCuePlaceholder: string;
  };
  ai: {
    welcomeText: string;
    resetReviseText: (title: string) => string;
    resetCreateText: string;
    localModelUnset: string;
    statusOllama: string;
    statusOpenAi: string;
    statusKeyConnected: string;
    statusKeyMissing: string;
    resetChatTooltip: string;
    newChatBtn: string;
    engineSelectLabel: string;
    cloudGeminiBtn: string;
    localModelBtn: string;
    geminiKeyLabel: string;
    hideKeyTitle: string;
    showKeyTitle: string;
    rememberKeyLabel: string;
    modelSelectLabel: string;
    freeTierGroup: string;
    paidTierGroup: string;
    customModelOption: string;
    customModelPlaceholder: (defModel: string) => string;
    localProtocolLabel: string;
    ollamaProtocolBtn: string;
    openAiProtocolBtn: string;
    ollamaUrlLabel: string;
    openAiUrlLabel: string;
    fetchModelsTooltip: string;
    fetchingBtn: string;
    connectListBtn: string;
    localNoModels: string;
    localModelsFound: (count: number) => string;
    localConnectFail: string;
    selectLocalModelLabel: string;
    manualModelOption: string;
    localModelNameLabel: string;
    contextLengthLabel: string;
    ctx8k: string;
    ctx16k: string;
    ctx32k: string;
    optionalApiKeyLabel: string;
    optionalApiKeyPlaceholder: string;
    localCorsHintBefore: string;
    localCorsHintMid: string;
    localCorsHintAfter: string;
    modeCreateBtn: string;
    modeReviseBtn: string;
    reviseTargetPrefix: string;
    overwriteCheckbox: string;
    starterConfiguredTitle: (model: string) => string;
    starterDemoTitle: string;
    reviseQuickTitle: string;
    reviseReportBtn: string;
    reviseReportPrompt: string;
    reviseAutoFixBtn: string;
    reviseAutoFixPrompt: string;
    advisorRoleTag: string;
    advisoryHeader: string;
    draftCardTitle: (title: string) => string;
    draftDurStages: (sec: number, stages: number) => string;
    draftStageMeta: (sec: number, rhythm: string) => string;
    applyDraftBtn: string;
    continueDiscussBtn: string;
    holdDraftText: string;
    appliedSuffix: string;
    scenariosTabBtn: string;
    viewCueSheetBtn: string;
    loadingRevise: (model: string, isLocal: boolean) => string;
    loadingCreate: (model: string, isLocal: boolean) => string;
    placeholderRevise: string;
    placeholderCreateReady: string;
    placeholderCreateNoKey: string;
    forceApplyTooltip: string;
    forceReviseBtn: string;
    forceCreateBtn: string;
    sendBtn: string;
    defaultReviseMsg: string;
    defaultCreateMsg: string;
    errLocalUnset: string;
    errReviseNoKey: string;
    errCreateNoKey: string;
    errUnknown: string;
    demoAppliedFallback: (title: string) => string;
    demoFlows: OfflineDemoFlowCopy[];
  };
  recorder: {
    unsupportedError: string;
    notRecordingError: string;
    recordingError: string;
  };
  glossaryCategories: Record<string, string>;
}

export const TRANSLATIONS: Record<UiLocale, TranslationDict> = {
  ko: {
    meta: {
      pageTitle: 'VitalStage — 메디컬 드라마 바이탈 모니터 시뮬레이터',
      brandSub: '메디컬 드라마 고증 바이탈 모니터 스튜디오',
      langSwitchTooltip: '스튜디오 UI 언어 전환 (한국어 / English)',
    },
    topbar: {
      openScenariosTooltip: '우측 [시나리오] 탭 열기',
      changeHint: '변경',
      watchRes: '1080×1080 워치',
      monitorLangKo: '한글 표기',
      monitorLangEn: '영문 표준',
      aiTag: '★ AI',
      patientModePediatric: '소아 모드',
      patientModeNeonate: '신생아 NICU',
    },
    tabs: {
      scenarios: '시나리오',
      ai: 'AI 인터뷰',
      guide: '해설·큐시트',
      settings: '모니터',
      editor: '편집',
    },
    toasts: {
      videoSaved: (filename) => `영상 파일 저장 완료 (${filename})`,
      videoSaveError: '영상 저장 중 오류가 발생했습니다.',
      scenarioSaved: (title) => `"${title}" 시나리오가 [시나리오] 탭에 저장되었습니다!`,
      scenarioApplied: (title) => `시나리오 "${title}" 적용 완료!`,
      scenarioUpdatedAi: (title) => `"${title}" 시나리오가 AI 검수 내용으로 업데이트되었습니다!`,
      scenarioRevisedSaved: (title) => `수정본 "${title}"이(가) [시나리오] 탭에 저장되었습니다!`,
      scenarioImported: (title) => `시나리오 "${title}" 불러오기 완료`,
      autoRecStarted: (fmt) => `전체 자동 녹화 시작 (${fmt} · 끝나면 자동 저장됩니다)`,
      manualRecStarted: (fmt) => `수동 녹화 시작 (${fmt})`,
      recStartError: '녹화를 시작할 수 없습니다.',
      fullscreenBlocked: '브라우저에서 전체화면 전환이 차단되었습니다.',
      scenarioDeleted: '저장된 시나리오를 삭제했습니다.',
      scenarioDuplicated: (title) => `"${title}" 시나리오가 [시나리오] 탭에 저장되었습니다.`,
      editsAutoSaved: '편집 내용이 [시나리오] 탭에 자동 저장되었습니다.',
      copySuffix: '(복사본)',
      editedSuffix: '(편집본)',
      audioPauseStarted: '알람음 2분 일시정지 시작 (시각 알람·맥박음 유지 · 단축키 P)',
      audioPauseResumed: '알람 일시정지를 해제했습니다.',
      patientModeSwitched: (modeLabel) => `${modeLabel} 알람 기준을 자동 적용했습니다.`,
    },
    viewport: {
      autoRecording: '자동 녹화 중',
      recShort: 'REC',
      unlockAudioTooltip: '브라우저 자동재생 정책으로 새로고침 직후에는 첫 클릭 후 사운드가 재생됩니다.',
      unlockAudioLabel: '클릭하여 사운드 켜기',
      playPauseTitle: '재생 / 일시정지 (Space)',
      pause: '일시정지',
      play: '재생',
      exitFullscreenTitle: '전체화면 종료 (ESC)',
      exitFullscreen: '나가기 (ESC)',
    },
    timeline: {
      cprCue: (rate) => `CPR 압박 (${rate}/분)`,
      chargingCue: (pct) => `⚡ 충전 중 ${pct}%`,
      shockCue: (energyJ) => `⚡ 쇼크 전달 (${energyJ}J)`,
      sharkFinCue: 'EtCO₂ 상어지느러미',
      esophagealCue: '식도 삽관 (EtCO₂ 소실)',
      roscSurgeCue: 'ROSC EtCO₂ 급상승',
      cheyneStokesCue: '체인-스토크스 호흡',
      kussmaulCue: '쿠스마울 호흡',
      agonalGaspCue: '임종 헐떡임',
      overdampedCue: 'ABP 과감쇠(둔화)',
      underdampedCue: 'ABP 과진동(링잉)',
      pulsusParadoxusCue: '기이맥 (Pulsus Paradoxus)',
      seizureTremorCue: '경련·떨림 잡음 (가짜 VT)',
      pacingNoCaptureCue: '페이싱 포착 실패',
      syncModeCue: 'SYNC 동기화',
      pvcCue: '간헐적 PVC',
      timelineAria: '시나리오 타임라인',
      stageTooltip: (idx, title, durSec) => `${idx}. ${title} (${durSec}초)`,
      playPauseTitle: '재생 / 일시정지 (Space)',
      pause: '일시정지',
      play: '재생',
      restartTitle: '처음(0초)으로',
      loopTitle: '반복 재생',
      audioTitle: '사운드 믹서',
      audioLabel: '오디오',
      audioPauseTitle: '2분 알람 일시정지 (IEC Audio Pause · 단축키 P)',
      audioPauseResumeTitle: '클릭하여 알람 일시정지 해제 (단축키 P)',
      audioPauseLabel: '알람 정지',
      mixerHeader: '장비 사운드 & 믹서 (Web Audio)',
      unmuteAll: '음소거 해제',
      muteAll: '전체 음소거',
      soundProfileLabel: '장비 사운드 프로파일',
      previewLabel: '미리듣기',
      previewPulse: '맥박',
      previewLow: '기술',
      previewMed: '주의',
      previewHigh: '긴급',
      masterVol: '마스터',
      pulseVol: 'SpO₂ 맥박음',
      alarmVol: '장비 알람음',
      sfxVol: '제세동·커프음',
      asystoleFlatlineLabel: "무수축 시 클래식 '삐—' 연속음 사용",
      includeAudioRecLabel: '영상 파일 녹화 시 오디오 포함',
      autoRecTitle: '0초부터 시나리오 끝까지 자동으로 재생·녹화 후 저장',
      autoRecLabel: '전체 자동 녹화',
      manualRecTitle: '현재 위치부터 수동 녹화 시작',
      manualRecLabel: '수동 녹화',
      stopAutoRecLabel: '자동 녹화 중단 및 저장',
      stopManualRecLabel: '녹화 정지 및 저장',
      fullscreenTitle: '모니터 화면만 전체화면으로 띄우기',
      fullscreenLabel: '전체화면',
    },
    scenarios: {
      allCategory: '전체',
      newWithAiBtn: 'AI 인터뷰로 새 시나리오 만들기',
      importJsonBtn: 'JSON 불러오기',
      invalidJsonError: '유효한 VitalStage 시나리오 JSON 파일이 아닙니다.',
      importFailError: 'JSON 파일을 불러오지 못했습니다.',
      customProfile: '커스텀',
      aiOriginBadge: '★ AI 생성',
      myScenarioBadge: '내 시나리오',
      playingBadge: '재생 중',
      stagesUnit: (n) => `${n}구간`,
      aiReviewTooltip: '이 시나리오를 AI로 검수·수정',
      aiReviewBtn: 'AI 검수',
      cueSheetBtn: '큐시트',
      duplicateTooltip: '내 시나리오로 복제 저장',
      exportTooltip: 'JSON 파일로 내보내기',
      deleteTooltip: '저장된 시나리오 삭제',
      savedSectionTitle: (count) => `AI 생성 / 내 저장 시나리오 (${count})`,
      emptySavedPrefix: '아직 저장된 맞춤 시나리오가 없습니다. ',
      emptySavedHighlight: '[AI 인터뷰]',
      emptySavedSuffix: '에서 새 장면을 만들거나, 아래 프리셋을 복제·편집하면 이곳에 자동 저장됩니다.',
      presetsSectionTitle: (count) => `내장 의학 고증 드라마 프리셋 (${count}종 · API 키 불필요)`,
    },
    settings: {
      hospitalThemesTitle: (count) => `병원 · 구급차 모니터 테마 (${count}종)`,
      watchThemesTitle: '스마트워치 테마 (원형 · 사각)',
      profilesSectionTitle: '표시 정보량 프로파일 & 항목 ON/OFF',
      watchHintLead: '스마트워치 고증: ',
      watchHintMid: '와 ',
      watchHintEnd:
        '는 워치에서 측정 불가해 자동 제외됩니다. 혈압(갤럭시워치/화웨이 D2)·호흡수·피부온도는 아래에서 자유롭게 켜고 끌 수 있습니다.',
      watchUnsupported: '워치 미지원',
      channels: {
        ecg: { label: 'ECG 심전도', sub: 'HR · 파형' },
        spo2: { label: 'SpO₂ 산소포화도', sub: 'Pleth 맥파' },
        nibp: { label: 'NIBP / 워치 혈압', sub: '커프 · 광학 BP' },
        abp: { label: 'ABP 침습 동맥압', sub: 'ICU/수술실' },
        resp: { label: 'RESP 호흡수', sub: '임피던스/워치' },
        etco2: { label: 'EtCO₂ 이산화탄소', sub: 'Capnogram' },
        temp: { label: 'TEMP 체온', sub: '°C / 피부온도' },
      },
      formatSectionTitle: '화면 규격 · 언어 · 파형 설정',
      aspectRatioLabel: '화면 비율 (녹화 해상도)',
      aspect16_9: '16:9 FHD',
      aspect4_3: '4:3 구형',
      watchFrameLabel: '워치 외관 프레임',
      showWatchBezelLabel: '베젤·용두·스트랩 표시',
      monitorLangLabel: '모니터 표기 언어',
      monitorLangEnBtn: '영문 표준',
      monitorLangKoBtn: '한글 알람/라벨',
      sweepModeLabel: '파형 주사 방식',
      sweepSpeedLabel: '주사 속도 (Sweep Speed)',
      sweepSpeed25: '25 mm/s (임상 표준)',
      sweepSpeed12_5: '12.5 mm/s (느리게 · 넓은 구간)',
      sweepSpeed6_25: '6.25 mm/s (초저속 트렌드)',
      ecgLeadLabel: 'ECG 표시 유도 (Lead)',
      leadII: 'Lead II (표준)',
      leadI: 'Lead I',
      leadIII: 'Lead III',
      leadV1: 'V1 (흉부유도)',
      leadV5: 'V5 (허혈 감시)',
      showGridLabel: '파형 배경 그리드 표시',
      crtEffectLabel: 'CRT/LCD 스캔라인 질감',
      brandingSectionTitle: '상표명 · 환자 헤더 · 대본 시계 설정',
      showBrandLogoLabel: '좌측 상단 장비 로고/모델명 표시 (해제 시 완전 숨김)',
      customBrandLabel: '가상 장비명 직접 입력 (비우면 테마 기본 가상명 사용)',
      patientNameLabel: '환자명',
      patientNamePlaceholder: '김민준',
      patientMetaLabel: '성별 / 나이 / 병실 표기',
      clockModeLabel: '화면 시계 모드',
      clockCustomBtn: '대본 지정 시각',
      clockRealtimeBtn: '현재 실시간',
      clockStartLabel: '시작 시각 (HH:MM:SS)',
      patientModeSectionTitle: '환자군 모드 · 알람 상/하한선 (Alarm Limits)',
      patientModeLabel: '환자군 선택 (연령별 표준 알람 기준 자동 적용)',
      modeAdult: '성인 (Adult)',
      modePediatric: '소아 (Pediatric)',
      modeNeonate: '신생아 (NICU)',
      modeHints: {
        adult: '성인 기준: 정상 HR 60~100 bpm · 수축기 BP 90~160 · SpO₂ ≥ 92% · RR 8~28',
        pediatric: '소아 기준: 정상 HR 80~140 bpm (알람 70~160) · 수축기 BP 75~125 · RR 15~38',
        neonate:
          '신생아(NICU) 기준: 정상 HR 130~150 bpm (알람 100~180) · SpO₂ 88~96% (고산소 상한 알람 포함) · BP 45~85 · RR 25~65',
      },
      alarmLimitsTitle: '알람 상·하한선 직접 편집 (실시간 반영)',
      resetLimitsBtn: '기본값 복원',
      limitLow: '하한',
      limitHigh: '상한',
      limitHr: '심박 HR (bpm)',
      limitSpo2: '산소 SpO₂ (%)',
      limitBpSys: '수축기 BP (mmHg)',
      limitRr: '호흡 RR (/분)',
      limitEtco2: 'EtCO₂ (mmHg)',
    },
    guide: {
      aiReviseTooltip: '현재 시나리오를 AI(원하는 모델)로 의학 고증 검수 또는 자연어 수정',
      aiReviseBtn: 'AI 검수·수정',
      copiedBtn: '복사됨!',
      copyBtn: '복사',
      printBtn: '인쇄',
      jsonBtn: 'JSON',
      openBtn: '열기',
      invalidJsonError: '유효한 VitalStage 시나리오 JSON 파일이 아닙니다.',
      importFailError: 'JSON 파일 불러오기에 실패했습니다.',
      totalDurationStages: (dur, count) => `총 ${dur} · ${count}단계`,
      timelineCueTitle: '재생 연동 타임라인 큐시트 (클릭 이동 · 우측 연필 아이콘으로 바로 수정)',
      editStageTooltip: '이 구간 해설·대사 바로 수정',
      stageTitleLabel: '구간 제목',
      clinicalNoteLabel: '구간 해설',
      actorCueLabel: '연출 / 배우 큐',
      cancelBtn: '취소',
      saveBtn: '저장',
      cprPill: 'CPR 압박',
      leadOffPill: '전극 탈락',
      sharkFinPill: 'EtCO₂ 상어지느러미',
      esophagealPill: '식도 삽관 (EtCO₂ 소실)',
      roscSurgePill: 'ROSC EtCO₂ 급상승',
      cheyneStokesPill: '체인-스토크스',
      kussmaulPill: '쿠스마울 호흡',
      agonalGaspPill: '임종 헐떡임',
      overdampedPill: 'ABP 과감쇠',
      underdampedPill: 'ABP 과진동',
      pulsusParadoxusPill: '기이맥',
      seizureTremorPill: '경련 잡음(가짜 VT)',
      pacingNoCapturePill: '페이싱 비포착',
      syncModePill: 'SYNC 모드',
      pvcPill: '간헐적 PVC',
      actorCuePrefix: '연출/배우 큐:',
      eventOffsetSec: (sec) => `+${sec}초`,
      directorNotesTitle: '제작진·배우 의학 고증 포인트',
      glossaryTitle: '등장 의학용어 쉬운 해설',
      plainHeader: '[VitalStage 촬영용 바이탈 모니터 큐시트 & 의학 고증 가이드]',
      plainTitlePrefix: '제목:',
      plainPatientPrefix: '환자 설정:',
      plainAgeUnit: (age) => `${age}세`,
      plainLengthPrefix: '총 길이:',
      plainSynopsisHead: '■ 시나리오 개요',
      plainTimelineHead: '■ 시간대별 타임라인 큐시트',
      plainVitalsPrefix: '  - 지표:',
      plainCprTag: ' [CPR 압박 중]',
      plainLeadOffTag: ' [ECG 전극 탈락]',
      plainNotePrefix: '  - 해설:',
      plainCuePrefix: '  - 연출/배우 큐:',
      plainDirectorHead: '■ 연출·배우 의학 고증 체크포인트',
      plainGlossaryHead: '■ 등장 의학용어 해설',
      plainTipPrefix: '  → 촬영 팁:',
    },
    print: {
      title: 'VitalStage 촬영용 바이탈 모니터 큐시트 & 의학 고증 가이드',
      patientLabel: '환자:',
      totalSec: (sec) => `총 ${sec}초`,
      section1Title: '1. 시간대별 타임라인 큐시트',
      colTime: '시간',
      colStageRhythm: '구간 / 리듬',
      colVitals: '주요 수치',
      colNotesCue: '해설 및 배우/연출 큐',
      cuePrefix: '큐:',
      section2Title: '2. 제작진 · 배우 의학 고증 포인트',
      section3Title: '3. 등장 의학용어 해설',
      tipPrefix: '→ 촬영 팁:',
    },
    editor: {
      stagesListTitle: (count) => `구간 목록 (${count}개)`,
      addStageBtn: '구간 추가',
      newStageTitle: (num) => `새 구간 ${num}`,
      newStageNote: '구간 해설을 입력하세요.',
      copyStageSuffix: '(복사)',
      nonShockableHead: '의학 고증 경고: 제세동 비적응증 리듬',
      nonShockableBodyBefore: '현재 리듬(',
      nonShockableBodyMid1: ')은 제세동기 적응증이 아닙니다. 제세동 장면을 고증하려면 리듬을 ',
      nonShockableVfib: '심실세동(V-Fib)',
      nonShockableOr: ' 또는 ',
      nonShockableVtach: '무맥성 심실빈맥(V-Tach)',
      nonShockableBodyEnd: '으로 변경하세요.',
      arrestBpHead: '의학 고증 경고: 심정지 중 높은 혈압',
      arrestBpBody:
        '심정지(무맥성) 상태에서 CPR을 하지 않으면 동맥압이 20 mmHg 이하로 떨어집니다. CPR 압박을 켜거나 동맥압을 낮추는 것을 권장합니다.',
      editingStageTitle: (idx) => `구간 ${idx} 편집`,
      moveUpTitle: '앞으로 이동',
      moveDownTitle: '뒤로 이동',
      duplicateStageTitle: '구간 복제',
      deleteStageTitle: '구간 삭제',
      stageTitleLabel: '구간 제목',
      durationLabel: '유지 시간 (초)',
      transitionLabel: '이전 구간 전환 시간 (초)',
      rhythmLabel: '심전도 리듬 (ECG Rhythm)',
      shockableTag: ' ⚡제세동 대상',
      hrLabel: 'HR (bpm)',
      spo2Label: 'SpO₂ (%)',
      abpSysLabel: 'ABP 수축기',
      abpDiaLabel: 'ABP 이완기',
      nibpSysLabel: 'NIBP 수축기',
      nibpDiaLabel: 'NIBP 이완기',
      rrLabel: '호흡수 (RR)',
      etco2Label: 'EtCO₂ (mmHg)',
      tempLabel: '체온 (°C)',
      perfusionLabel: (pct) => `말초 관류 지수 (Pleth 파형 크기: ${pct}%)`,
      artifactsTitle: '처치 및 장비 아티팩트',
      cprArtifactLabel: 'CPR 흉부압박 노이즈',
      pulselessLabel: '무맥성 (동맥압/맥파 소실)',
      ecgLeadOffLabel: 'ECG 전극 탈락 (Lead Off)',
      spo2SensorOffLabel: 'SpO₂ 센서 탈락',
      etco2SharkFinLabel: 'EtCO₂ 상어 지느러미 (기도 폐쇄)',
      pvcArtifactLabel: '간헐적 심실조기수축 (PVC)',
      pulsusParadoxusLabel: '기이맥 (흡기 시 ABP/맥파 급감)',
      seizureTremorLabel: '경련·떨림 잡음 (ECG 가짜 VT · 맥박 정상)',
      pacingNoCaptureLabel: '경피 페이싱 포착 실패 (No Capture)',
      syncCardioversionLabel: '동기화 심율동전환 (SYNC R파 마커)',
      etco2PatternLabel: 'EtCO₂ 카프노그램 패턴',
      etco2PatternNormal: '정상 4상 직사각 파형',
      etco2PatternSharkFin: '상어 지느러미 (천식·아나필락시스)',
      etco2PatternEsophageal: '식도 삽관 (수 초 후 평탄선 소실)',
      etco2PatternRoscSurge: 'ROSC 순간 EtCO₂ 급상승 (Washout)',
      respPatternLabel: '호흡 (RESP) 파형 패턴',
      respPatternNormal: '정상 규칙 호흡',
      respPatternCheyneStokes: '체인-스토크스 (증감 + 무호흡 반복)',
      respPatternKussmaul: '쿠스마울 호흡 (깊고 빠른 산증 호흡)',
      respPatternAgonalGasp: '임종 헐떡임 (드문 급격 헐떡임)',
      abpDampingLabel: '침습 동맥압 (ABP) 라인 감쇠',
      abpDampingNormal: '정상 동맥파 (중복맥 절흔)',
      abpDampingOverdamped: '과감쇠 Overdamped (기포·혈전 둔화)',
      abpDampingUnderdamped: '저감쇠 Underdamped (과도 링잉·튐)',
      eventsTitle: '구간 내 처치 이벤트',
      addChargeBtn: '+충전',
      addShockBtn: '+쇼크',
      addNibpBtn: '+혈압',
      addMedBtn: '+약물',
      addO2Btn: '+산소',
      noEventsText: '등록된 이벤트가 없습니다.',
      eventOffsetTooltip: '구간 시작 후 발생 시각(초)',
      secUnit: '초',
      clinicalNoteLabel: '구간 해설 (큐시트 표시)',
      actorCueLabel: '배우 / 연출 큐',
      actorCuePlaceholder: '예: 흉부압박 시작, 200줄 차지!',
    },
    ai: {
      welcomeText:
        '안녕하세요! VitalStage 의학 자문가입니다.\n• [새 시나리오] 모드: 장면을 설명하면 핵심 연출·의학 고증을 몇 차례 가볍게 상의하고 초안을 확인받은 뒤 시나리오를 생성합니다. (예시 4종은 키 없이 체험 가능)\n• [현재 시나리오 검수·수정] 모드: 지금 열려 있는 시나리오를 Gemini 또는 로컬 Ollama 모델(예: medgemma2:26b)로 재검수·수정할 수 있습니다.',
      resetReviseText: (title) =>
        `"${title}" 시나리오 검수·수정 대화를 초기화했습니다. 아래 빠른 검수 버튼을 누르거나 수정할 내용을 입력해 주세요.`,
      resetCreateText:
        '새 시나리오 인터뷰를 시작합니다. 예시 장면을 클릭해 키 없이 체험하거나, Gemini API 키 또는 로컬 Ollama를 연결해 원하는 장면을 자유롭게 적어 주세요!',
      localModelUnset: '로컬 모델 미지정',
      statusOllama: '로컬 Ollama · 설정',
      statusOpenAi: 'OpenAI URL · 설정',
      statusKeyConnected: '키 연결됨 · 변경',
      statusKeyMissing: '키 미입력 · 설정',
      resetChatTooltip: '대화 초기화',
      newChatBtn: '새 대화',
      engineSelectLabel: 'AI 엔진 선택',
      cloudGeminiBtn: '☁️ Gemini API',
      localModelBtn: '🖥️ 로컬 모델 (Ollama / URL)',
      geminiKeyLabel: 'Gemini API Key (브라우저 직접 호출 · 별도 백엔드 없음)',
      hideKeyTitle: '숨기기',
      showKeyTitle: '보기',
      rememberKeyLabel: '이 브라우저(LocalStorage)에 API 키 저장',
      modelSelectLabel: '모델 선택 (언제든 다른 모델로 바꿔 검수/수정 가능)',
      freeTierGroup: '프리티어 이용 가능 (최신순)',
      paidTierGroup: '유료 전용 (Gemini 3.1+ / 4)',
      customModelOption: '직접 모델명 입력...',
      customModelPlaceholder: (defModel) => `예: ${defModel}`,
      localProtocolLabel: '로컬 API 규격',
      ollamaProtocolBtn: 'Ollama (/api/chat)',
      openAiProtocolBtn: 'OpenAI 호환 (/v1)',
      ollamaUrlLabel: 'Ollama 서버 URL (기본 http://localhost:11434)',
      openAiUrlLabel: 'OpenAI 호환 서버 URL (예: http://localhost:1234/v1)',
      fetchModelsTooltip: '서버 연결 확인 및 설치된 모델 목록 불러오기',
      fetchingBtn: '조회 중',
      connectListBtn: '연결·목록',
      localNoModels: '서버 연결 성공 · 설치된 모델이 없습니다. 모델명을 직접 입력해 주세요.',
      localModelsFound: (count) => `연결 성공 · 설치된 모델 ${count}개 감지됨`,
      localConnectFail: '로컬 서버 연결에 실패했습니다.',
      selectLocalModelLabel: '설치된 로컬 모델 선택',
      manualModelOption: '직접 모델명 입력...',
      localModelNameLabel: '로컬 모델명 (직접 입력 가능)',
      contextLengthLabel: '컨텍스트 길이 (num_ctx)',
      ctx8k: '8,192 (가벼움)',
      ctx16k: '16,384 (권장 · 검수/수정)',
      ctx32k: '32,768 (긴 대화)',
      optionalApiKeyLabel: 'API 키 (선택 · 필요 시만)',
      optionalApiKeyPlaceholder: '비워둬도 됨',
      localCorsHintBefore: '동일 PC의 ',
      localCorsHintMid: '는 별도 설정 없이 바로 연결됩니다. 외부/LAN IP로 접속해 CORS 오류가 나면 ',
      localCorsHintAfter: ' 설정 후 Ollama를 재시작해 주세요.',
      modeCreateBtn: '✨ 새 시나리오 만들기',
      modeReviseBtn: '🩺 현재 시나리오 검수·수정',
      reviseTargetPrefix: '대상:',
      overwriteCheckbox: '기존 저장본에 덮어쓰기 (해제 시 새 사본 저장)',
      starterConfiguredTitle: (model) => `예시 장면으로 ${model} 인터뷰 시작하기`,
      starterDemoTitle: '예시 장면으로 바로 체험하기 (API 키 없이 가능)',
      reviseQuickTitle: '현재 시나리오 원클릭 AI 검수·수정',
      reviseReportBtn: '🩺 의학 고증 검수 리포트 받기',
      reviseReportPrompt:
        '현재 시나리오의 모든 구간(심전도 리듬, ST 상승, 혈압·산소포화도 연동, 전환 시간, 처치 도구, 배우 대사)을 응급의학과 전문의 관점에서 꼼꼼히 의학 고증 검수해 주고 문제점을 알려줘.',
      reviseAutoFixBtn: '✨ 고증 오류 찾고 즉시 자동 교정',
      reviseAutoFixPrompt:
        '현재 시나리오에서 의학적으로 어색한 파형 수치(ST 상승, 전환 시간, 혈압/SpO2 연동)나 비현실적인 처치 도구·대사를 모두 찾아서 의학적으로 가장 자연스럽게 자동 교정해 줘.',
      advisorRoleTag: 'VitalStage 의학 자문가',
      advisoryHeader: '의학 고증 체크',
      draftCardTitle: (title) => `📋 초안: ${title}`,
      draftDurStages: (sec, stages) => `총 ${sec}초 · ${stages}구간`,
      draftStageMeta: (sec, rhythm) => `${sec}초 · ${rhythm}`,
      applyDraftBtn: '이 구성으로 모니터에 적용하기',
      continueDiscussBtn: '💬 더 상의 / 수정 요청',
      holdDraftText:
        '논의된 내용을 바탕으로 시나리오 초안을 먼저 정리해 보았습니다. 아래 구성을 확인해 보시고 바로 모니터에 적용할지, 아니면 더 상의해서 조정할지 알려 주세요!',
      appliedSuffix: ' 적용 완료',
      scenariosTabBtn: '시나리오 탭',
      viewCueSheetBtn: '큐시트 보기 →',
      loadingRevise: (model, isLocal) =>
        `${model}로 현재 시나리오 검수·수정 중...${
          isLocal ? ' (로컬 모델은 10~60초 걸릴 수 있습니다)' : ''
        }`,
      loadingCreate: (model, isLocal) =>
        `${model}로 의학 고증 검토 및 시나리오 설계 중...${
          isLocal ? ' (로컬 모델은 10~60초 걸릴 수 있습니다)' : ''
        }`,
      placeholderRevise:
        '예: "3단계 주사바늘 대신 기내 응급키트의 긴 정맥 카테터로 심낭천자하도록 큐시트와 대사를 수정하고, 4단계 전환을 4초로 늘려줘"',
      placeholderCreateReady:
        '새 드라마 장면이나 환자 상황을 입력하세요 (Enter 전송, Shift+Enter 줄바꿈)',
      placeholderCreateNoKey:
        '자유 입력 생성은 상단에서 Gemini API 키 또는 로컬 Ollama URL을 연결하세요 (예시 4종은 키 없이 클릭 가능)',
      forceApplyTooltip: '추가 질문 없이 즉시 시나리오 반영',
      forceReviseBtn: '수정본 즉시 적용',
      forceCreateBtn: '지금 바로 시나리오 생성',
      sendBtn: '보내기',
      defaultReviseMsg:
        '지금까지 논의된 검수 소견과 수정 요청을 반영해 수정된 시나리오를 바로 적용해 주세요.',
      defaultCreateMsg: '지금까지 논의된 내용을 바탕으로 시나리오를 완성해 주세요.',
      errLocalUnset:
        '로컬 서버 URL(예: http://localhost:11434)과 모델명(예: medgemma2:26b)을 상단에서 입력해 주세요.',
      errReviseNoKey:
        '기존 시나리오를 AI로 검수·수정하려면 상단에서 Gemini API 키를 입력하거나 [로컬 모델(Ollama)]로 전환해 주세요.',
      errCreateNoKey:
        '자유 입력으로 새 시나리오를 생성하려면 Gemini API 키를 입력하거나 [로컬 모델(Ollama)]을 연결해 주세요. (키 없이 쓰시려면 예시 장면 4종이나 [시나리오] 탭 프리셋을 선택하세요!)',
      errUnknown: '요청 처리 중 알 수 없는 오류가 발생했습니다.',
      demoAppliedFallback: (title) => `"${title}" 고증 시나리오를 모니터에 바로 적용했습니다!`,
      demoFlows: [
        {
          id: 'demo-defib',
          prompt: '환자가 쓰러져서 심전도가 일자가 되고 제세동기를 맞고 다시 살아난다',
          advisory:
            '의학적으로 일자 심전도(무수축, Asystole)는 전기 활동이 완전히 멈춘 상태라 제세동기를 써도 효과가 없습니다. 제세동기로 소생하는 극적인 장면을 고증하려면 "심실세동(V-Fib)" 상태로 설정하는 것이 정확합니다.',
          questionText:
            '어떤 방향으로 드라마 고증을 맞출까요? 선택하시면 즉시 해당 바이탈 모니터와 큐시트를 적용해 드립니다.',
          choices: [
            {
              label: '심실세동(V-Fib)으로 고증해 제세동 200J 소생 씬 적용',
              presetId: 'preset-stemi-vfib-rosc',
              completionText:
                '급성 심근경색(ST 상승) → 심실세동(V-Fib) 돌발 → CPR 흉부압박 → 200J 제세동 → 자발순환회복(ROSC) 정석 시나리오를 모니터에 적용했습니다!',
            },
            {
              label: '무수축(Asystole)으로 전환되는 비극적 사망 선고 씬 적용',
              presetId: 'preset-pvt-to-asystole',
              completionText:
                '심실빈맥(pVT)에 제세동을 시도한 뒤 무수축(Asystole)으로 전환되어 제세동을 중단하고 CPR·에피네프린 후 사망 선고에 이르는 고증 시나리오를 적용했습니다.',
            },
          ],
          defaultPresetId: 'preset-stemi-vfib-rosc',
        },
        {
          id: 'demo-shock',
          prompt: '교통사고로 배에 출혈이 심해 혈압이 급락하다가 수혈로 버티는 응급실 씬',
          advisory:
            '출혈성 쇼크 초기에는 혈압이 아직 정상이더라도 심박수(HR)가 115~130 이상으로 먼저 치솟고, 악화되면 혈압 급락(60~70대)과 말초 관류(Pleth 파형 크기) 저하가 동반됩니다.',
          questionText:
            '보상성 빈맥 → 혈압 68/40 급락 → 응급 O형 수혈 후 안정화 흐름으로 바로 모니터에 띄워드릴까요?',
          choices: [
            {
              label: '외상성 출혈성 쇼크 시나리오 즉시 적용 (50초)',
              presetId: 'preset-hemorrhagic-shock',
              completionText:
                '보상성 빈맥(118 bpm) → 비보상성 쇼크(144 bpm, 혈압 68/40, Pleth 저관류) → 가압 수혈 안정화 시나리오를 모니터에 적용했습니다!',
            },
          ],
          defaultPresetId: 'preset-hemorrhagic-shock',
        },
        {
          id: 'demo-anaphylaxis',
          prompt: '약물 알레르기로 숨을 못 쉬며 산소포화도가 급락하는 구급차 이송 장면',
          advisory:
            '실제 모니터에서는 산소포화도(SpO₂)가 92% → 78%로 떨어질 때 맥박음("삑")의 음높이(Pitch)가 뚜렷하게 낮아져 화면을 보지 않아도 위급함이 청각으로 전달됩니다.',
          questionText:
            '아나필락시스 저산소증(SpO₂ 78% 급락) → 에피네프린 근육주사·산소 공급 회복 시나리오를 바로 적용할까요?',
          choices: [
            {
              label: '아나필락시스 / 급성 호흡부전 시나리오 적용 (48초)',
              presetId: 'preset-anaphylaxis-hypoxia',
              completionText:
                'SpO₂ 급락(음높이 변조 맥박음)과 빈호흡·저혈압 후 에피네프린 IM 및 고유량 산소 투여로 회복하는 시나리오를 적용했습니다! 오디오를 켜고 들어보세요.',
            },
            {
              label: '구급차 ECG 전극 탈락 해프닝(Lead Off) 씬으로 보기',
              presetId: 'preset-lead-off-happening',
              completionText:
                '심전도만 점선(LEAD OFF)으로 끊기지만 SpO₂(99%)와 맥파는 정상적으로 뛰고 있는 구급차 해프닝 시나리오를 적용했습니다!',
            },
          ],
          defaultPresetId: 'preset-anaphylaxis-hypoxia',
        },
        {
          id: 'demo-svt',
          prompt: '심박수가 200까지 치솟은 환자에게 아데노신을 놔서 정상으로 돌아오는 장면',
          advisory:
            '아데노신 급속 정주 직후에는 방실결절이 2~4초간 일시 차단되어 심전도가 잠시 평탄선(Pause)으로 멈추지만, 제세동 없이 지켜보면 곧 정상 동율동으로 복귀하는 것이 핵심 고증입니다.',
          questionText:
            '198 bpm 상심실성 빈맥(SVT) → 아데노신 투여 → 3초 심정지 Pause → 78 bpm 정상 복귀 시나리오를 바로 적용할까요?',
          choices: [
            {
              label: 'SVT → 아데노신 일시 정지 → 정상 복귀 씬 적용 (42초)',
              presetId: 'preset-svt-adenosine',
              completionText:
                '198 bpm SVT에서 아데노신 투여 후 극적인 일시 정지(Pause)를 거쳐 78 bpm 정상 동율동으로 복귀하는 시나리오를 적용했습니다!',
            },
          ],
          defaultPresetId: 'preset-svt-adenosine',
        },
      ],
    },
    recorder: {
      unsupportedError: '현재 브라우저에서는 MediaRecorder 영상 녹화를 지원하지 않습니다.',
      notRecordingError: '녹화가 진행 중이 아닙니다.',
      recordingError: '영상 녹화 중 오류가 발생했습니다.',
    },
    glossaryCategories: {
      리듬: '리듬',
      처치: '처치',
      지표: '지표',
      장비: '장비',
      질환: '질환',
      Rhythm: '리듬',
      Intervention: '처치',
      Metric: '지표',
      Equipment: '장비',
      Condition: '질환',
    },
  },

  en: {
    meta: {
      pageTitle: 'VitalStage — Medical Drama Vital Monitor Simulator',
      brandSub: 'Medically Accurate Vital Monitor Studio',
      langSwitchTooltip: 'Switch Studio UI Language (Korean / English)',
    },
    topbar: {
      openScenariosTooltip: 'Open [Scenarios] tab on the right',
      changeHint: 'Switch',
      watchRes: '1080×1080 Watch',
      monitorLangKo: 'KR Display',
      monitorLangEn: 'EN Clinical',
      aiTag: '★ AI',
      patientModePediatric: 'Pediatric',
      patientModeNeonate: 'Neonate NICU',
    },
    tabs: {
      scenarios: 'Scenarios',
      ai: 'AI Advisor',
      guide: 'Cue Sheet',
      settings: 'Monitor',
      editor: 'Editor',
    },
    toasts: {
      videoSaved: (filename) => `Video saved (${filename})`,
      videoSaveError: 'An error occurred while saving the video.',
      scenarioSaved: (title) => `"${title}" saved to the [Scenarios] tab!`,
      scenarioApplied: (title) => `Applied scenario "${title}"!`,
      scenarioUpdatedAi: (title) => `"${title}" updated with AI review edits!`,
      scenarioRevisedSaved: (title) => `Revised copy "${title}" saved to [Scenarios]!`,
      scenarioImported: (title) => `Imported scenario "${title}"`,
      autoRecStarted: (fmt) => `Auto-recording full scenario (${fmt} · auto-downloads at end)`,
      manualRecStarted: (fmt) => `Manual recording started (${fmt})`,
      recStartError: 'Unable to start recording.',
      fullscreenBlocked: 'Fullscreen mode was blocked by the browser.',
      scenarioDeleted: 'Deleted saved scenario.',
      scenarioDuplicated: (title) => `Duplicated "${title}" to [Scenarios].`,
      editsAutoSaved: 'Edits auto-saved to the [Scenarios] tab.',
      copySuffix: '(Copy)',
      editedSuffix: '(Edited)',
      audioPauseStarted: 'Alarm audio paused for 2 min (visual alarms & pulse tone stay active · Key P)',
      audioPauseResumed: 'Alarm audio pause cancelled.',
      patientModeSwitched: (modeLabel) => `Applied ${modeLabel} alarm limits.`,
    },
    viewport: {
      autoRecording: 'AUTO REC',
      recShort: 'REC',
      unlockAudioTooltip: 'Due to browser autoplay rules, click once after reload to enable audio.',
      unlockAudioLabel: 'Click to Enable Sound',
      playPauseTitle: 'Play / Pause (Space)',
      pause: 'Pause',
      play: 'Play',
      exitFullscreenTitle: 'Exit Fullscreen (ESC)',
      exitFullscreen: 'Exit (ESC)',
    },
    timeline: {
      cprCue: (rate) => `CPR (${rate}/min)`,
      chargingCue: (pct) => `⚡ CHARGING ${pct}%`,
      shockCue: (energyJ) => `⚡ SHOCK (${energyJ}J)`,
      sharkFinCue: 'Shark-fin EtCO₂',
      esophagealCue: 'Esophageal Intubation',
      roscSurgeCue: 'ROSC EtCO₂ Surge',
      cheyneStokesCue: 'Cheyne-Stokes',
      kussmaulCue: 'Kussmaul Resp',
      agonalGaspCue: 'Agonal Gasps',
      overdampedCue: 'ABP Overdamped',
      underdampedCue: 'ABP Underdamped',
      pulsusParadoxusCue: 'Pulsus Paradoxus',
      seizureTremorCue: 'Tremor Artifact (Pseudo-VT)',
      pacingNoCaptureCue: 'Pacer Non-Capture',
      syncModeCue: 'SYNC Mode',
      pvcCue: 'Occasional PVC',
      timelineAria: 'Scenario Timeline',
      stageTooltip: (idx, title, durSec) => `${idx}. ${title} (${durSec}s)`,
      playPauseTitle: 'Play / Pause (Space)',
      pause: 'Pause',
      play: 'Play',
      restartTitle: 'Restart (0s)',
      loopTitle: 'Loop Playback',
      audioTitle: 'Audio Mixer',
      audioLabel: 'Audio',
      audioPauseTitle: '2-Min Audio Pause (IEC Alarm Silence · Key P)',
      audioPauseResumeTitle: 'Click to cancel Audio Pause immediately (Key P)',
      audioPauseLabel: 'Pause 2m',
      mixerHeader: 'Monitor Audio & Mixer (Web Audio)',
      unmuteAll: 'Unmute All',
      muteAll: 'Mute All',
      soundProfileLabel: 'Device Sound Profile',
      previewLabel: 'Preview',
      previewPulse: 'Pulse',
      previewLow: 'Tech',
      previewMed: 'Med',
      previewHigh: 'High',
      masterVol: 'Master',
      pulseVol: 'SpO₂ Pulse Tone',
      alarmVol: 'Monitor Alarms',
      sfxVol: 'Defib & Cuff SFX',
      asystoleFlatlineLabel: "Classic continuous 'beeeep' on Asystole",
      includeAudioRecLabel: 'Include audio in video recordings',
      autoRecTitle: 'Auto-play & record entire scenario from 0s to finish',
      autoRecLabel: 'Auto Record',
      manualRecTitle: 'Start manual recording from current time',
      manualRecLabel: 'Record',
      stopAutoRecLabel: 'Stop & Save Auto Rec',
      stopManualRecLabel: 'Stop & Save Rec',
      fullscreenTitle: 'Present pure monitor canvas in fullscreen',
      fullscreenLabel: 'Fullscreen',
    },
    scenarios: {
      allCategory: 'All',
      newWithAiBtn: 'New Scenario via AI Advisor',
      importJsonBtn: 'Import JSON',
      invalidJsonError: 'Not a valid VitalStage scenario JSON file.',
      importFailError: 'Failed to load JSON file.',
      customProfile: 'Custom',
      aiOriginBadge: '★ AI',
      myScenarioBadge: 'Saved',
      playingBadge: 'Playing',
      stagesUnit: (n) => `${n} stages`,
      aiReviewTooltip: 'Audit or revise this scenario with AI',
      aiReviewBtn: 'AI Audit',
      cueSheetBtn: 'Cue Sheet',
      duplicateTooltip: 'Duplicate to My Scenarios',
      exportTooltip: 'Export as JSON',
      deleteTooltip: 'Delete saved scenario',
      savedSectionTitle: (count) => `AI & Saved Scenarios (${count})`,
      emptySavedPrefix: 'No custom scenarios saved yet. Create a scene in ',
      emptySavedHighlight: '[AI Advisor]',
      emptySavedSuffix: ' or duplicate/edit any preset below to save it here automatically.',
      presetsSectionTitle: (count) => `Built-in Medical Drama Presets (${count} · No API Key Needed)`,
    },
    settings: {
      hospitalThemesTitle: (count) => `Hospital & EMS Monitor Themes (${count})`,
      watchThemesTitle: 'Smartwatch Themes (Round & Square)',
      profilesSectionTitle: 'Display Profiles & Parameter Toggles',
      watchHintLead: 'Smartwatch accuracy: ',
      watchHintMid: ' and ',
      watchHintEnd:
        ' are unavailable on wrist wearables and automatically excluded. Optical/cuff BP, RESP, and skin temperature can be toggled below.',
      watchUnsupported: 'Not on watch',
      channels: {
        ecg: { label: 'ECG Trace', sub: 'HR · Rhythm' },
        spo2: { label: 'SpO₂ Oximetry', sub: 'Pleth wave' },
        nibp: { label: 'NIBP / Watch BP', sub: 'Cuff · Optical' },
        abp: { label: 'Invasive ABP', sub: 'ICU / OR' },
        resp: { label: 'RESP Rate', sub: 'Impedance' },
        etco2: { label: 'EtCO₂', sub: 'Capnogram' },
        temp: { label: 'TEMP', sub: '°C / Skin' },
      },
      formatSectionTitle: 'Screen Format, Language & Sweep',
      aspectRatioLabel: 'Aspect Ratio (Rec Resolution)',
      aspect16_9: '16:9 FHD',
      aspect4_3: '4:3 Classic',
      watchFrameLabel: 'Watch Hardware Frame',
      showWatchBezelLabel: 'Show bezel, crown & strap',
      monitorLangLabel: 'On-Screen Monitor Language',
      monitorLangEnBtn: 'English Clinical',
      monitorLangKoBtn: 'Korean Labels',
      sweepModeLabel: 'Waveform Sweep Mode',
      sweepSpeedLabel: 'Sweep Speed',
      sweepSpeed25: '25 mm/s (Clinical Standard)',
      sweepSpeed12_5: '12.5 mm/s (Slow · Wide View)',
      sweepSpeed6_25: '6.25 mm/s (Ultra-Slow Trend)',
      ecgLeadLabel: 'ECG Lead Label',
      leadII: 'Lead II (Standard)',
      leadI: 'Lead I',
      leadIII: 'Lead III',
      leadV1: 'V1 (Precordial)',
      leadV5: 'V5 (Ischemia)',
      showGridLabel: 'Show waveform background grid',
      crtEffectLabel: 'CRT/LCD scanline texture',
      brandingSectionTitle: 'Branding, Patient Header & Script Clock',
      showBrandLogoLabel: 'Show top-left device logo/model (uncheck to hide)',
      customBrandLabel: 'Custom fictional brand name (leave blank for theme default)',
      patientNameLabel: 'Patient Name',
      patientNamePlaceholder: 'James Miller',
      patientMetaLabel: 'Sex / Age / Room',
      clockModeLabel: 'Monitor Clock Mode',
      clockCustomBtn: 'Script Clock',
      clockRealtimeBtn: 'Live System Time',
      clockStartLabel: 'Start Time (HH:MM:SS)',
      patientModeSectionTitle: 'Patient Mode & Alarm Limits',
      patientModeLabel: 'Patient Category (Auto-loads Age-Calibrated Alarm Limits)',
      modeAdult: 'Adult',
      modePediatric: 'Pediatric',
      modeNeonate: 'Neonate (NICU)',
      modeHints: {
        adult: 'Adult defaults: Normal HR 60–100 bpm · Sys BP 90–160 · SpO₂ ≥ 92% · RR 8–28',
        pediatric: 'Pediatric defaults: Normal HR 80–140 bpm (Limits 70–160) · Sys BP 75–125 · RR 15–38',
        neonate:
          'Neonate (NICU) defaults: Normal HR 130–150 bpm (Limits 100–180) · SpO₂ 88–96% (incl. hyperoxia high limit) · BP 45–85 · RR 25–65',
      },
      alarmLimitsTitle: 'Custom Alarm High / Low Limits (Live)',
      resetLimitsBtn: 'Reset Defaults',
      limitLow: 'Low',
      limitHigh: 'High',
      limitHr: 'Heart Rate (bpm)',
      limitSpo2: 'SpO₂ (%)',
      limitBpSys: 'Sys BP (mmHg)',
      limitRr: 'Resp Rate (/min)',
      limitEtco2: 'EtCO₂ (mmHg)',
    },
    guide: {
      aiReviseTooltip: 'Audit clinical accuracy or revise this scenario in natural language with AI',
      aiReviseBtn: 'AI Audit',
      copiedBtn: 'Copied!',
      copyBtn: 'Copy',
      printBtn: 'Print',
      jsonBtn: 'JSON',
      openBtn: 'Open',
      invalidJsonError: 'Not a valid VitalStage scenario JSON file.',
      importFailError: 'Failed to import JSON file.',
      totalDurationStages: (dur, count) => `Total ${dur} · ${count} stages`,
      timelineCueTitle: 'Synced Timeline Cue Sheet (click to seek · pencil icon to edit inline)',
      editStageTooltip: 'Edit stage notes & cue inline',
      stageTitleLabel: 'Stage Title',
      clinicalNoteLabel: 'Clinical Note',
      actorCueLabel: 'Director / Actor Cue',
      cancelBtn: 'Cancel',
      saveBtn: 'Save',
      cprPill: 'CPR Active',
      leadOffPill: 'Lead Off',
      sharkFinPill: 'Shark-fin EtCO₂',
      esophagealPill: 'Esophageal Tube',
      roscSurgePill: 'ROSC EtCO₂ Surge',
      cheyneStokesPill: 'Cheyne-Stokes',
      kussmaulPill: 'Kussmaul Resp',
      agonalGaspPill: 'Agonal Gasps',
      overdampedPill: 'ABP Overdamped',
      underdampedPill: 'ABP Underdamped',
      pulsusParadoxusPill: 'Pulsus Paradoxus',
      seizureTremorPill: 'Pseudo-VT Tremor',
      pacingNoCapturePill: 'Pacer Non-Capture',
      syncModePill: 'SYNC Mode',
      pvcPill: 'Occasional PVC',
      actorCuePrefix: 'Actor / Cue:',
      eventOffsetSec: (sec) => `+${sec}s`,
      directorNotesTitle: 'Director & Cast Medical Accuracy Notes',
      glossaryTitle: 'Medical Terminology Guide',
      plainHeader: '[VitalStage Production Cue Sheet & Medical Accuracy Guide]',
      plainTitlePrefix: 'Title:',
      plainPatientPrefix: 'Patient:',
      plainAgeUnit: (age) => `${age}Y`,
      plainLengthPrefix: 'Duration:',
      plainSynopsisHead: '■ Synopsis',
      plainTimelineHead: '■ Timeline Cue Sheet',
      plainVitalsPrefix: '  - Vitals:',
      plainCprTag: ' [CPR ACTIVE]',
      plainLeadOffTag: ' [ECG LEAD OFF]',
      plainNotePrefix: '  - Clinical:',
      plainCuePrefix: '  - Actor Cue:',
      plainDirectorHead: '■ Medical Accuracy Checkpoints',
      plainGlossaryHead: '■ Medical Glossary',
      plainTipPrefix: '  → Filming Tip:',
    },
    print: {
      title: 'VitalStage Production Monitor Cue Sheet & Medical Guide',
      patientLabel: 'Patient:',
      totalSec: (sec) => `Total ${sec}s`,
      section1Title: '1. Timeline Cue Sheet',
      colTime: 'Time',
      colStageRhythm: 'Stage / Rhythm',
      colVitals: 'Key Vitals',
      colNotesCue: 'Clinical Note & Actor/Director Cue',
      cuePrefix: 'Cue:',
      section2Title: '2. Director & Cast Medical Accuracy Notes',
      section3Title: '3. Medical Terminology Glossary',
      tipPrefix: '→ Filming Tip:',
    },
    editor: {
      stagesListTitle: (count) => `Stages (${count})`,
      addStageBtn: 'Add Stage',
      newStageTitle: (num) => `New Stage ${num}`,
      newStageNote: 'Enter clinical notes for this stage.',
      copyStageSuffix: '(Copy)',
      nonShockableHead: 'Medical Accuracy Warning: Non-Shockable Rhythm',
      nonShockableBodyBefore: 'The selected rhythm (',
      nonShockableBodyMid1: ') is non-shockable. For an accurate defibrillation scene, switch to ',
      nonShockableVfib: 'Ventricular Fibrillation (V-Fib)',
      nonShockableOr: ' or ',
      nonShockableVtach: 'Pulseless V-Tach',
      nonShockableBodyEnd: '.',
      arrestBpHead: 'Medical Accuracy Warning: High BP During Cardiac Arrest',
      arrestBpBody:
        'During pulseless arrest without CPR, arterial pressure drops below 20 mmHg. Enable CPR compressions or lower ABP values.',
      editingStageTitle: (idx) => `Edit Stage ${idx}`,
      moveUpTitle: 'Move earlier',
      moveDownTitle: 'Move later',
      duplicateStageTitle: 'Duplicate stage',
      deleteStageTitle: 'Delete stage',
      stageTitleLabel: 'Stage Title',
      durationLabel: 'Duration (sec)',
      transitionLabel: 'Transition Time (sec)',
      rhythmLabel: 'ECG Rhythm',
      shockableTag: ' ⚡Shockable',
      hrLabel: 'HR (bpm)',
      spo2Label: 'SpO₂ (%)',
      abpSysLabel: 'ABP Sys',
      abpDiaLabel: 'ABP Dia',
      nibpSysLabel: 'NIBP Sys',
      nibpDiaLabel: 'NIBP Dia',
      rrLabel: 'Resp (RR)',
      etco2Label: 'EtCO₂ (mmHg)',
      tempLabel: 'Temp (°C)',
      perfusionLabel: (pct) => `Perfusion Index (Pleth Amplitude: ${pct}%)`,
      artifactsTitle: 'Interventions & Artifacts',
      cprArtifactLabel: 'CPR Compression Artifact',
      pulselessLabel: 'Pulseless (Flat ABP / Pleth)',
      ecgLeadOffLabel: 'ECG Lead Off',
      spo2SensorOffLabel: 'SpO₂ Sensor Off',
      etco2SharkFinLabel: 'EtCO₂ Shark-Fin (Bronchospasm)',
      pvcArtifactLabel: 'Occasional PVCs',
      pulsusParadoxusLabel: 'Pulsus Paradoxus (Inspiratory BP Drop)',
      seizureTremorLabel: 'Tremor / Seizure Artifact (Pseudo-VT)',
      pacingNoCaptureLabel: 'Transcutaneous Pacing Non-Capture',
      syncCardioversionLabel: 'Synchronized Cardioversion (SYNC Markers)',
      etco2PatternLabel: 'EtCO₂ Capnogram Pattern',
      etco2PatternNormal: 'Normal 4-Phase Rectangular',
      etco2PatternSharkFin: 'Shark-Fin (Asthma / Anaphylaxis)',
      etco2PatternEsophageal: 'Esophageal Intubation (Flatline Loss)',
      etco2PatternRoscSurge: 'ROSC EtCO₂ Washout Surge',
      respPatternLabel: 'Respiration (RESP) Pattern',
      respPatternNormal: 'Normal Regular Breathing',
      respPatternCheyneStokes: 'Cheyne-Stokes (Waxing/Waning + Apnea)',
      respPatternKussmaul: 'Kussmaul Breathing (Deep Rapid DKA)',
      respPatternAgonalGasp: 'Agonal Gasping (Sparse Terminal Gasps)',
      abpDampingLabel: 'Invasive ABP Line Damping',
      abpDampingNormal: 'Normal Arterial (Dicrotic Notch)',
      abpDampingOverdamped: 'Overdamped (Bubble / Clot Blunting)',
      abpDampingUnderdamped: 'Underdamped (Catheter Whip / Ringing)',
      eventsTitle: 'Stage Events',
      addChargeBtn: '+Charge',
      addShockBtn: '+Shock',
      addNibpBtn: '+NIBP',
      addMedBtn: '+Med',
      addO2Btn: '+O₂',
      noEventsText: 'No events scheduled in this stage.',
      eventOffsetTooltip: 'Offset seconds from stage start',
      secUnit: 's',
      clinicalNoteLabel: 'Clinical Note (shown on cue sheet)',
      actorCueLabel: 'Actor / Director Cue',
      actorCuePlaceholder: 'e.g., Start compressions, charge to 200 joules!',
    },
    ai: {
      welcomeText:
        'Hello! I am the VitalStage Medical Advisor.\n• [Create New] mode: Describe your scene and we will consult briefly on directing choices & clinical accuracy, preview a stage outline, and generate the timeline once approved. (Try 4 sample scenes without an API key.)\n• [Audit / Revise] mode: Review or edit the currently loaded scenario using Gemini API or a local Ollama model (e.g., medgemma2:26b).',
      resetReviseText: (title) =>
        `Reset audit & revision chat for "${title}". Click a quick-audit action below or describe the edits you want.`,
      resetCreateText:
        'Starting a new scenario interview. Click a sample scene to try offline, or connect Gemini API / local Ollama to design any custom medical scene!',
      localModelUnset: 'No local model set',
      statusOllama: 'Local Ollama · Setup',
      statusOpenAi: 'OpenAI URL · Setup',
      statusKeyConnected: 'Key Set · Change',
      statusKeyMissing: 'No Key · Setup',
      resetChatTooltip: 'Reset conversation',
      newChatBtn: 'New Chat',
      engineSelectLabel: 'AI Engine',
      cloudGeminiBtn: '☁️ Gemini API',
      localModelBtn: '🖥️ Local Model (Ollama / URL)',
      geminiKeyLabel: 'Gemini API Key (Direct browser call · No backend)',
      hideKeyTitle: 'Hide',
      showKeyTitle: 'Show',
      rememberKeyLabel: 'Save API key in this browser (LocalStorage)',
      modelSelectLabel: 'Model (Switch anytime to cross-check or revise)',
      freeTierGroup: 'Free Tier Available (Newest First)',
      paidTierGroup: 'Paid Tier (Gemini 3.1+ / 4)',
      customModelOption: 'Enter custom model ID...',
      customModelPlaceholder: (defModel) => `e.g. ${defModel}`,
      localProtocolLabel: 'Local API Protocol',
      ollamaProtocolBtn: 'Ollama (/api/chat)',
      openAiProtocolBtn: 'OpenAI Compat (/v1)',
      ollamaUrlLabel: 'Ollama Server URL (default http://localhost:11434)',
      openAiUrlLabel: 'OpenAI-Compatible URL (e.g. http://localhost:1234/v1)',
      fetchModelsTooltip: 'Test server connection and load installed models',
      fetchingBtn: 'Loading',
      connectListBtn: 'Connect',
      localNoModels: 'Connected · No models found. Enter a model name manually.',
      localModelsFound: (count) => `Connected · ${count} installed model(s) detected`,
      localConnectFail: 'Failed to connect to local server.',
      selectLocalModelLabel: 'Select Installed Local Model',
      manualModelOption: 'Enter model name manually...',
      localModelNameLabel: 'Local Model Name (editable)',
      contextLengthLabel: 'Context Window (num_ctx)',
      ctx8k: '8,192 (Light)',
      ctx16k: '16,384 (Recommended · Audit/Revise)',
      ctx32k: '32,768 (Long Chat)',
      optionalApiKeyLabel: 'API Key (Optional)',
      optionalApiKeyPlaceholder: 'Leave blank if unused',
      localCorsHintBefore: 'Same-PC ',
      localCorsHintMid: ' connects without extra setup. If accessing from another IP/domain and blocked by CORS, set ',
      localCorsHintAfter: ' and restart Ollama.',
      modeCreateBtn: '✨ Create New Scenario',
      modeReviseBtn: '🩺 Audit / Revise Current',
      reviseTargetPrefix: 'Target:',
      overwriteCheckbox: 'Overwrite saved scenario (uncheck to save as new copy)',
      starterConfiguredTitle: (model) => `Start an interview with ${model} using a sample scene`,
      starterDemoTitle: 'Try a sample scene right away (No API key required)',
      reviseQuickTitle: 'One-Click AI Clinical Audit & Auto-Fix',
      reviseReportBtn: '🩺 Get Medical Accuracy Audit Report',
      reviseReportPrompt:
        'Please carefully audit every stage of the current scenario (ECG rhythms, ST elevation, BP/SpO2 correlation, transition times, medical equipment, and actor dialogue) from an emergency physician perspective and list any clinical issues.',
      reviseAutoFixBtn: '✨ Find & Auto-Fix Accuracy Issues',
      reviseAutoFixPrompt:
        'Identify any clinically unrealistic vitals, waveforms (ST elevation, transition durations, BP/SpO2 coupling), equipment choices, or dialogue in the current scenario and automatically revise them to be medically accurate.',
      advisorRoleTag: 'VitalStage Medical Advisor',
      advisoryHeader: 'Medical Accuracy Check',
      draftCardTitle: (title) => `📋 Draft: ${title}`,
      draftDurStages: (sec, stages) => `Total ${sec}s · ${stages} stages`,
      draftStageMeta: (sec, rhythm) => `${sec}s · ${rhythm}`,
      applyDraftBtn: 'Apply Draft to Monitor',
      continueDiscussBtn: '💬 Keep Discussing / Tweak',
      holdDraftText:
        'I drafted a scenario outline based on our discussion. Review the stages below and choose whether to apply it straight to the monitor or keep refining it!',
      appliedSuffix: ' applied',
      scenariosTabBtn: 'Scenarios Tab',
      viewCueSheetBtn: 'View Cue Sheet →',
      loadingRevise: (model, isLocal) =>
        `Auditing & revising with ${model}...${
          isLocal ? ' (local models may take 10–60s)' : ''
        }`,
      loadingCreate: (model, isLocal) =>
        `Consulting & designing with ${model}...${
          isLocal ? ' (local models may take 10–60s)' : ''
        }`,
      placeholderRevise:
        'e.g., "Swap the short needle in Stage 3 for a long 16G IV catheter from the in-flight EMK, and extend Stage 4 transition to 4s"',
      placeholderCreateReady:
        'Describe a medical drama scene or patient case (Enter to send, Shift+Enter for newline)',
      placeholderCreateNoKey:
        'Connect a Gemini API key or local Ollama URL above for freeform scenes (or click the 4 sample scenes offline)',
      forceApplyTooltip: 'Generate and apply immediately without further questions',
      forceReviseBtn: 'Apply Revision Now',
      forceCreateBtn: 'Generate Scenario Now',
      sendBtn: 'Send',
      defaultReviseMsg:
        'Please apply the revised scenario incorporating all clinical review findings and edits discussed so far.',
      defaultCreateMsg:
        'Please finalize and generate the scenario based on everything we discussed.',
      errLocalUnset:
        'Please enter your local server URL (e.g., http://localhost:11434) and model name (e.g., medgemma2:26b) above.',
      errReviseNoKey:
        'To audit or revise scenarios with AI, enter a Gemini API key or switch to [Local Model (Ollama)] above.',
      errCreateNoKey:
        'To generate custom freeform scenarios, enter a Gemini API key or connect [Local Model (Ollama)] above. (Or try the 4 sample scenes / built-in presets with no key!)',
      errUnknown: 'An unexpected error occurred while processing the request.',
      demoAppliedFallback: (title) => `Applied "${title}" directly to the monitor!`,
      demoFlows: [
        {
          id: 'demo-defib',
          prompt: 'A patient collapses into flatline and gets shocked back to life with a defibrillator',
          advisory:
            'Medically, a flatline (Asystole) has no electrical activity left to reset, so defibrillation does not work. For an authentic shock-and-revive scene, the arrest rhythm should be Ventricular Fibrillation (V-Fib).',
          questionText:
            'Which clinically accurate direction fits your scene? Pick one to load the monitor & cue sheet immediately.',
          choices: [
            {
              label: 'Use V-Fib for an accurate 200J defibrillation ROSC scene',
              presetId: 'preset-stemi-vfib-rosc',
              completionText:
                'Applied the classic Acute STEMI → V-Fib arrest → CPR → 200J shock → ROSC scenario to the monitor!',
            },
            {
              label: 'Switch to a tragic pVT → Asystole time-of-death scene',
              presetId: 'preset-pvt-to-asystole',
              completionText:
                'Applied the pVT → 200J shock → Asystole (no further shock, CPR & epinephrine) → Time of Death scenario!',
            },
          ],
          defaultPresetId: 'preset-stemi-vfib-rosc',
        },
        {
          id: 'demo-shock',
          prompt: 'ER trauma scene where internal bleeding tanks blood pressure before massive transfusion',
          advisory:
            'In early hemorrhagic shock, heart rate climbs above 115–130 bpm while blood pressure still looks deceptively normal. As bleeding worsens, BP crashes (60s–70s) and the pleth waveform flattens from poor peripheral perfusion.',
          questionText:
            'Load the Compensated Tachycardia → 68/40 Shock Crash → Type-O Massive Transfusion Recovery flow?',
          choices: [
            {
              label: 'Apply Traumatic Hemorrhagic Shock scenario (50s)',
              presetId: 'preset-hemorrhagic-shock',
              completionText:
                'Applied Compensated Tachycardia (118 bpm) → Decompensated Shock (144 bpm, 68/40, flat pleth) → Transfusion Stabilization!',
            },
          ],
          defaultPresetId: 'preset-hemorrhagic-shock',
        },
        {
          id: 'demo-anaphylaxis',
          prompt: 'Ambulance drug-allergy scene with airway distress and plummeting oxygen saturation',
          advisory:
            'On real monitors, as SpO₂ drops from 92% to 78%, the pulse oximeter beep drops noticeably in pitch—creating visceral audio tension even when the monitor is off-camera.',
          questionText:
            'Apply the Anaphylaxis Hypoxia (SpO₂ 78% pitch drop) → IM Epinephrine & High-Flow O₂ recovery scene?',
          choices: [
            {
              label: 'Apply Anaphylaxis / Acute Hypoxemia scenario (48s)',
              presetId: 'preset-anaphylaxis-hypoxia',
              completionText:
                'Applied the SpO₂ desaturation (variable-pitch pulse tone) → IM Epinephrine & Non-Rebreather O₂ recovery scenario! Turn audio on to hear the pitch shift.',
            },
            {
              label: 'Preview Ambulance ECG Lead-Off false-alarm scene instead',
              presetId: 'preset-lead-off-happening',
              completionText:
                'Applied the ECG Lead-Off technical alarm scene — dashed ECG trace while SpO₂ (99%) and pleth pulse stay completely normal!',
            },
          ],
          defaultPresetId: 'preset-anaphylaxis-hypoxia',
        },
        {
          id: 'demo-svt',
          prompt: 'Heart rate races to 200 bpm and resets to normal after rapid IV adenosine',
          advisory:
            'Right after a rapid IV adenosine push, temporary AV nodal blockade produces a dramatic 2–4 second flatline pause before normal sinus rhythm snaps back—no defibrillation needed.',
          questionText:
            'Load the 198 bpm SVT → Rapid Adenosine → 3s Pause → 78 bpm Normal Sinus Rhythm scene?',
          choices: [
            {
              label: 'Apply SVT → Adenosine Pause → Normal Conversion (42s)',
              presetId: 'preset-svt-adenosine',
              completionText:
                'Applied 198 bpm SVT → dramatic Adenosine Pause → clean 78 bpm Normal Sinus Rhythm conversion!',
            },
          ],
          defaultPresetId: 'preset-svt-adenosine',
        },
      ],
    },
    recorder: {
      unsupportedError: 'MediaRecorder video capture is not supported in this browser.',
      notRecordingError: 'No active recording to stop.',
      recordingError: 'An error occurred during video recording.',
    },
    glossaryCategories: {
      리듬: 'Rhythm',
      처치: 'Intervention',
      지표: 'Metric',
      장비: 'Equipment',
      질환: 'Condition',
      Rhythm: 'Rhythm',
      Intervention: 'Intervention',
      Metric: 'Metric',
      Equipment: 'Equipment',
      Condition: 'Condition',
    },
  },
};
