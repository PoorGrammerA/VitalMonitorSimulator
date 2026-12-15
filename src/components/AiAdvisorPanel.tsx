import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FileEdit,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  Sparkles,
  Stethoscope,
  Wand2,
} from 'lucide-react';
import {
  AdvisorChatMessage,
  AdvisorTaskMode,
  AiProviderId,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  LocalLlmConfig,
  LocalModelInfo,
  fetchLocalModels,
  isExplicitGenerateConfirmation,
  sendAdvisorTurn,
} from '../ai/geminiAdvisor';
import { DRAMA_PRESETS } from '../presets/dramaPresets';
import { Scenario, getScenarioDuration } from '../types/vital';

export type AiPanelMode = 'create' | 'revise';

interface AiAdvisorPanelProps {
  aiProvider: AiProviderId;
  apiKey: string;
  rememberApiKey: boolean;
  geminiModel: string;
  localLlm: LocalLlmConfig;
  currentScenario: Scenario;
  mode: AiPanelMode;
  onModeChange: (mode: AiPanelMode) => void;
  onAiProviderChange: (provider: AiProviderId) => void;
  onApiKeyChange: (key: string) => void;
  onRememberApiKeyChange: (remember: boolean) => void;
  onGeminiModelChange: (model: string) => void;
  onLocalLlmChange: (patch: Partial<LocalLlmConfig>) => void;
  onScenarioGenerated: (scenario: Scenario) => void;
  onScenarioRevised: (scenario: Scenario, overwriteExisting: boolean) => void;
  onOpenGuideTab: () => void;
  onOpenScenariosTab: () => void;
}

interface DemoFlow {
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

const OFFLINE_DEMO_FLOWS: DemoFlow[] = [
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
];

function findPresetById(id: string): Scenario | undefined {
  return DRAMA_PRESETS.find((p) => p.id === id);
}

export const AiAdvisorPanel: React.FC<AiAdvisorPanelProps> = ({
  aiProvider,
  apiKey,
  rememberApiKey,
  geminiModel,
  localLlm,
  currentScenario,
  mode,
  onModeChange,
  onAiProviderChange,
  onApiKeyChange,
  onRememberApiKeyChange,
  onGeminiModelChange,
  onLocalLlmChange,
  onScenarioGenerated,
  onScenarioRevised,
  onOpenGuideTab,
  onOpenScenariosTab,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [customModel, setCustomModel] = useState('');
  const [overwriteOnRevise, setOverwriteOnRevise] = useState(true);
  const [activeDemoFlow, setActiveDemoFlow] = useState<DemoFlow | null>(null);
  const [localModels, setLocalModels] = useState<LocalModelInfo[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [localConnStatus, setLocalConnStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [messages, setMessages] = useState<AdvisorChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '안녕하세요! VitalStage 의학 자문가입니다.\n• [새 시나리오] 모드: 장면을 설명하면 핵심 연출·의학 고증을 몇 차례 가볍게 상의하고 초안을 확인받은 뒤 시나리오를 생성합니다. (예시 4종은 키 없이 체험 가능)\n• [현재 시나리오 검수·수정] 모드: 지금 열려 있는 시나리오를 Gemini 또는 로컬 Ollama 모델(예: medgemma2:26b)로 재검수·수정할 수 있습니다.',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const isLocalProvider = aiProvider === 'ollama' || aiProvider === 'openai_compat';

  const activeGeminiModel =
    geminiModel === '__custom__'
      ? customModel.trim() || DEFAULT_GEMINI_MODEL
      : geminiModel;

  const activeModelShortName = isLocalProvider
    ? localLlm.model.trim() || '로컬 모델 미지정'
    : GEMINI_MODELS.find((m) => m.id === activeGeminiModel)?.label.split(' (')[0] ||
      activeGeminiModel;

  const isEngineConfigured = isLocalProvider
    ? Boolean(localLlm.baseUrl.trim() && localLlm.model.trim())
    : Boolean(apiKey.trim());

  const freeModels = GEMINI_MODELS.filter((m) => m.tier === 'free');
  const paidModels = GEMINI_MODELS.filter((m) => m.tier === 'paid');
  const isBuiltInPreset = DRAMA_PRESETS.some((p) => p.id === currentScenario.id);

  const handleFetchLocalModels = async (
    targetProvider: 'ollama' | 'openai_compat' = aiProvider === 'openai_compat'
      ? 'openai_compat'
      : 'ollama'
  ) => {
    setFetchingModels(true);
    setLocalConnStatus(null);
    setError(null);
    try {
      const list = await fetchLocalModels(
        targetProvider,
        localLlm.baseUrl,
        localLlm.apiKey
      );
      setLocalModels(list);
      if (list.length === 0) {
        setLocalConnStatus({
          ok: true,
          message: '서버 연결 성공 · 설치된 모델이 없습니다. 모델명을 직접 입력해 주세요.',
        });
      } else {
        setLocalConnStatus({
          ok: true,
          message: `연결 성공 · 설치된 모델 ${list.length}개 감지됨`,
        });
        // Auto-select medgemma if current model is missing from installed list
        const currentExists = list.some((m) => m.name === localLlm.model.trim());
        if (!currentExists) {
          const preferred =
            list.find((m) => /medgemma/i.test(m.name)) ?? list[0];
          onLocalLlmChange({ model: preferred.name });
        }
      }
    } catch (err) {
      setLocalConnStatus({
        ok: false,
        message:
          err instanceof Error ? err.message : '로컬 서버 연결에 실패했습니다.',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const runOfflineDemoReply = (
    userText: string,
    matchedFlow?: DemoFlow,
    forceGenerate = false
  ): boolean => {
    if (mode !== 'create') return false;
    const flow =
      matchedFlow ??
      OFFLINE_DEMO_FLOWS.find((f) => f.prompt === userText) ??
      activeDemoFlow;

    if (!flow) return false;

    const userMsg: AdvisorChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError(null);
    setLoading(true);

    const matchedChoice = flow.choices.find((c) => c.label === userText);

    window.setTimeout(() => {
      if (matchedChoice || forceGenerate) {
        const targetPresetId = matchedChoice?.presetId ?? flow.defaultPresetId;
        const preset = findPresetById(targetPresetId);
        if (preset) {
          onScenarioGenerated(preset);
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text:
                matchedChoice?.completionText ??
                `"${preset.title}" 고증 시나리오를 모니터에 바로 적용했습니다!`,
              generatedScenarioTitle: preset.title,
              timestamp: Date.now(),
            },
          ]);
        }
        setActiveDemoFlow(null);
      } else {
        setActiveDemoFlow(flow);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            medicalAdvisory: flow.advisory,
            text: flow.questionText,
            quickOptions: flow.choices.map((c) => c.label),
            timestamp: Date.now(),
          },
        ]);
      }
      setLoading(false);
    }, 320);

    return true;
  };

  const handleSend = async (
    textOverride?: string,
    forceGenerate = false,
    demoFlowOverride?: DemoFlow,
    explicitTaskMode?: AdvisorTaskMode
  ) => {
    const content = (textOverride ?? input).trim();
    if (!content && !forceGenerate) return;

    const userText =
      content ||
      (mode === 'revise'
        ? '지금까지 논의된 검수 소견과 수정 요청을 반영해 수정된 시나리오를 바로 적용해 주세요.'
        : '지금까지 논의된 내용을 바탕으로 시나리오를 완성해 주세요.');

    if (!isEngineConfigured) {
      const handledOffline = runOfflineDemoReply(
        userText,
        demoFlowOverride,
        forceGenerate
      );
      if (handledOffline) return;

      setShowKeyConfig(true);
      setError(
        isLocalProvider
          ? '로컬 서버 URL(예: http://localhost:11434)과 모델명(예: medgemma2:26b)을 상단에서 입력해 주세요.'
          : mode === 'revise'
            ? '기존 시나리오를 AI로 검수·수정하려면 상단에서 Gemini API 키를 입력하거나 [로컬 모델(Ollama)]로 전환해 주세요.'
            : '자유 입력으로 새 시나리오를 생성하려면 Gemini API 키를 입력하거나 [로컬 모델(Ollama)]을 연결해 주세요. (키 없이 쓰시려면 예시 장면 4종이나 [시나리오] 탭 프리셋을 선택하세요!)'
      );
      return;
    }

    const effectiveTaskMode: AdvisorTaskMode =
      explicitTaskMode ?? (mode === 'revise' ? 'revise' : 'create');

    const userMsg: AdvisorChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages.filter((m) => m.id !== 'welcome')];
    const allowImmediateScenario =
      Boolean(forceGenerate) ||
      effectiveTaskMode === 'revise' ||
      (effectiveTaskMode === 'create' &&
        isExplicitGenerateConfirmation(userText, nextHistory.length > 0));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await sendAdvisorTurn({
        provider: aiProvider,
        apiKey,
        model: activeGeminiModel,
        localConfig: localLlm,
        history: nextHistory,
        userText,
        currentScenario,
        taskMode: effectiveTaskMode,
        forceGenerate,
      });

      // Safety gate: if the model eagerly produced a full scenario before the user confirmed
      // in 'create' (or non-forced 'review') mode, hold it as an interactive draft preview
      // so the director can either apply it in 1 click OR keep consulting & tweaking!
      const holdAsDraft = Boolean(response.scenario) && !allowImmediateScenario;

      const assistantMsg: AdvisorChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: holdAsDraft
          ? '논의된 내용을 바탕으로 시나리오 초안을 먼저 정리해 보았습니다. 아래 구성을 확인해 보시고 바로 모니터에 적용할지, 아니면 더 상의해서 조정할지 알려 주세요!'
          : response.replyText,
        medicalAdvisory: response.medicalAdvisory,
        quickOptions: holdAsDraft ? undefined : response.quickOptions,
        generatedScenarioTitle: holdAsDraft ? undefined : response.scenario?.title,
        pendingScenario: holdAsDraft ? response.scenario : undefined,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (response.scenario && !holdAsDraft) {
        if (mode === 'revise') {
          onScenarioRevised(
            response.scenario,
            overwriteOnRevise && !isBuiltInPreset
          );
        } else {
          onScenarioGenerated(response.scenario);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '요청 처리 중 알 수 없는 오류가 발생했습니다.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleApplyDraftScenario = (msgId: string, draft: Scenario) => {
    if (mode === 'revise') {
      onScenarioRevised(draft, overwriteOnRevise && !isBuiltInPreset);
    } else {
      onScenarioGenerated(draft);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              appliedFromDraft: true,
              generatedScenarioTitle: draft.title,
            }
          : m
      )
    );
  };

  const handleResetChat = () => {
    setActiveDemoFlow(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text:
          mode === 'revise'
            ? `"${currentScenario.title}" 시나리오 검수·수정 대화를 초기화했습니다. 아래 빠른 검수 버튼을 누르거나 수정할 내용을 입력해 주세요.`
            : '새 시나리오 인터뷰를 시작합니다. 예시 장면을 클릭해 키 없이 체험하거나, Gemini API 키를 연결해 원하는 장면을 자유롭게 적어 주세요!',
        timestamp: Date.now(),
      },
    ]);
    setError(null);
  };

  return (
    <div className="panel-stack ai-panel">
      {/* Engine / API Key / Local Ollama URL Config Accordion */}
      <div className="card-box">
        <div className="card-head-row">
          <button
            type="button"
            className="accordion-trigger"
            onClick={() => setShowKeyConfig((v) => !v)}
          >
            {isLocalProvider ? <Server size={15} /> : <KeyRound size={15} />}
            <span className="truncate-model-name">{activeModelShortName}</span>
            <span className={`key-status-dot ${isEngineConfigured ? 'ok' : ''}`}>
              {isLocalProvider
                ? aiProvider === 'ollama'
                  ? '로컬 Ollama · 설정'
                  : 'OpenAI URL · 설정'
                : apiKey
                  ? '키 연결됨 · 변경'
                  : '키 미입력 · 설정'}
            </span>
          </button>
          <button
            type="button"
            className="btn-text-xs"
            onClick={handleResetChat}
            title="대화 초기화"
          >
            <RotateCcw size={12} /> 새 대화
          </button>
        </div>

        {showKeyConfig && (
          <div className="api-config-body">
            {/* Engine Switcher: Cloud Gemini vs Local Ollama/URL */}
            <div className="field-label">
              <span>AI 엔진 선택</span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={!isLocalProvider ? 'active' : ''}
                  onClick={() => {
                    onAiProviderChange('gemini');
                    setError(null);
                  }}
                >
                  ☁️ Gemini API
                </button>
                <button
                  type="button"
                  className={isLocalProvider ? 'active' : ''}
                  onClick={() => {
                    onAiProviderChange(
                      aiProvider === 'openai_compat' ? 'openai_compat' : 'ollama'
                    );
                    setError(null);
                  }}
                >
                  🖥️ 로컬 모델 (Ollama / URL)
                </button>
              </div>
            </div>

            {!isLocalProvider ? (
              <>
                <label className="field-label">
                  <span>Gemini API Key (브라우저 직접 호출 · 별도 백엔드 없음)</span>
                  <div className="input-with-btn">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => onApiKeyChange(e.target.value)}
                      placeholder="AIzaSy..."
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="btn-icon-inline"
                      onClick={() => setShowKey((v) => !v)}
                      title={showKey ? '숨기기' : '보기'}
                    >
                      {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </label>

                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={rememberApiKey}
                    onChange={(e) => onRememberApiKeyChange(e.target.checked)}
                  />
                  <span>이 브라우저(LocalStorage)에 API 키 저장</span>
                </label>

                <label className="field-label">
                  <span>모델 선택 (언제든 다른 모델로 바꿔 검수/수정 가능)</span>
                  <select
                    value={geminiModel}
                    onChange={(e) => onGeminiModelChange(e.target.value)}
                  >
                    <optgroup label="프리티어 이용 가능 (최신순)">
                      {freeModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="유료 전용 (Gemini 3.1+ / 4)">
                      {paidModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                    <option value="__custom__">직접 모델명 입력...</option>
                  </select>
                </label>

                {geminiModel === '__custom__' && (
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder={`예: ${DEFAULT_GEMINI_MODEL}`}
                  />
                )}
              </>
            ) : (
              <>
                <div className="field-label">
                  <span>로컬 API 규격</span>
                  <div className="segmented-btns">
                    <button
                      type="button"
                      className={aiProvider === 'ollama' ? 'active' : ''}
                      onClick={() => {
                        onAiProviderChange('ollama');
                        setLocalConnStatus(null);
                      }}
                    >
                      Ollama (/api/chat)
                    </button>
                    <button
                      type="button"
                      className={aiProvider === 'openai_compat' ? 'active' : ''}
                      onClick={() => {
                        onAiProviderChange('openai_compat');
                        setLocalConnStatus(null);
                      }}
                    >
                      OpenAI 호환 (/v1)
                    </button>
                  </div>
                </div>

                <label className="field-label">
                  <span>
                    {aiProvider === 'ollama'
                      ? 'Ollama 서버 URL (기본 http://localhost:11434)'
                      : 'OpenAI 호환 서버 URL (예: http://localhost:1234/v1)'}
                  </span>
                  <div className="input-with-btn">
                    <input
                      type="text"
                      value={localLlm.baseUrl}
                      onChange={(e) =>
                        onLocalLlmChange({ baseUrl: e.target.value })
                      }
                      placeholder={
                        aiProvider === 'ollama'
                          ? 'http://localhost:11434'
                          : 'http://localhost:1234/v1'
                      }
                    />
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={fetchingModels}
                      onClick={() =>
                        void handleFetchLocalModels(
                          aiProvider === 'openai_compat'
                            ? 'openai_compat'
                            : 'ollama'
                        )
                      }
                      title="서버 연결 확인 및 설치된 모델 목록 불러오기"
                    >
                      <RefreshCw
                        size={12}
                        className={fetchingModels ? 'spin-slow' : ''}
                      />
                      <span>{fetchingModels ? '조회 중' : '연결·목록'}</span>
                    </button>
                  </div>
                </label>

                {localConnStatus && (
                  <div
                    className={`local-conn-status ${
                      localConnStatus.ok ? 'ok' : 'err'
                    }`}
                  >
                    {localConnStatus.message}
                  </div>
                )}

                {localModels.length > 0 && (
                  <label className="field-label">
                    <span>설치된 로컬 모델 선택</span>
                    <select
                      value={
                        localModels.some((m) => m.name === localLlm.model)
                          ? localLlm.model
                          : '__manual__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__manual__') {
                          onLocalLlmChange({ model: e.target.value });
                        }
                      }}
                    >
                      {localModels.map((m) => {
                        const meta = [m.parameterSize, m.sizeLabel]
                          .filter(Boolean)
                          .join(' · ');
                        return (
                          <option key={m.name} value={m.name}>
                            {meta ? `${m.name} (${meta})` : m.name}
                          </option>
                        );
                      })}
                      <option value="__manual__">직접 모델명 입력...</option>
                    </select>
                  </label>
                )}

                <div className="form-two-col">
                  <label className="field-label">
                    <span>로컬 모델명 (직접 입력 가능)</span>
                    <input
                      type="text"
                      value={localLlm.model}
                      onChange={(e) =>
                        onLocalLlmChange({ model: e.target.value })
                      }
                      placeholder="medgemma2:26b"
                    />
                  </label>

                  {aiProvider === 'ollama' ? (
                    <label className="field-label">
                      <span>컨텍스트 길이 (num_ctx)</span>
                      <select
                        value={localLlm.numCtx}
                        onChange={(e) =>
                          onLocalLlmChange({ numCtx: Number(e.target.value) })
                        }
                      >
                        <option value={8192}>8,192 (가벼움)</option>
                        <option value={16384}>16,384 (권장 · 검수/수정)</option>
                        <option value={32768}>32,768 (긴 대화)</option>
                      </select>
                    </label>
                  ) : (
                    <label className="field-label">
                      <span>API 키 (선택 · 필요 시만)</span>
                      <input
                        type="password"
                        value={localLlm.apiKey}
                        onChange={(e) =>
                          onLocalLlmChange({ apiKey: e.target.value })
                        }
                        placeholder="비워둬도 됨"
                      />
                    </label>
                  )}
                </div>

                <div className="local-llm-hint">
                  동일 PC의 <code>http://localhost:11434</code>는 별도 설정 없이 바로 연결됩니다.
                  외부/LAN IP로 접속해 CORS 오류가 나면 <code>OLLAMA_ORIGINS="*"</code> 설정 후
                  Ollama를 재시작해 주세요.
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mode Switcher: Create New vs Review/Revise Current Scenario */}
      <div className="ai-mode-card">
        <div className="segmented-btns">
          <button
            type="button"
            className={mode === 'create' ? 'active' : ''}
            onClick={() => onModeChange('create')}
          >
            ✨ 새 시나리오 만들기
          </button>
          <button
            type="button"
            className={mode === 'revise' ? 'active' : ''}
            onClick={() => onModeChange('revise')}
          >
            🩺 현재 시나리오 검수·수정
          </button>
        </div>

        {mode === 'revise' && (
          <div className="revise-target-bar">
            <div className="revise-target-title">
              <FileEdit size={13} />
              <span>대상: {currentScenario.title}</span>
            </div>
            {!isBuiltInPreset && (
              <label className="checkbox-inline" style={{ fontSize: 11 }}>
                <input
                  type="checkbox"
                  checked={overwriteOnRevise}
                  onChange={(e) => setOverwriteOnRevise(e.target.checked)}
                />
                <span>기존 저장본에 덮어쓰기 (해제 시 새 사본 저장)</span>
              </label>
            )}
          </div>
        )}
      </div>

      {/* Contextual Quick Actions */}
      {mode === 'create' && messages.length <= 1 && (
        <div className="starter-prompts">
          <div className="section-mini-title">
            <Sparkles size={13} />{' '}
            {isEngineConfigured
              ? `예시 장면으로 ${activeModelShortName} 인터뷰 시작하기`
              : '예시 장면으로 바로 체험하기 (API 키 없이 가능)'}
          </div>
          <div className="starter-chip-list">
            {OFFLINE_DEMO_FLOWS.map((flow) => (
              <button
                key={flow.id}
                type="button"
                className="starter-chip"
                onClick={() => void handleSend(flow.prompt, false, flow, 'create')}
                disabled={loading}
              >
                “{flow.prompt}”
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'revise' && (
        <div className="starter-prompts">
          <div className="section-mini-title">
            <Stethoscope size={13} /> 현재 시나리오 원클릭 AI 검수·수정
          </div>
          <div className="revise-quick-grid">
            <button
              type="button"
              className="starter-chip"
              disabled={loading}
              onClick={() =>
                void handleSend(
                  '현재 시나리오의 모든 구간(심전도 리듬, ST 상승, 혈압·산소포화도 연동, 전환 시간, 처치 도구, 배우 대사)을 응급의학과 전문의 관점에서 꼼꼼히 의학 고증 검수해 주고 문제점을 알려줘.',
                  false,
                  undefined,
                  'review'
                )
              }
            >
              🩺 의학 고증 검수 리포트 받기
            </button>
            <button
              type="button"
              className="starter-chip"
              disabled={loading}
              onClick={() =>
                void handleSend(
                  '현재 시나리오에서 의학적으로 어색한 파형 수치(ST 상승, 전환 시간, 혈압/SpO2 연동)나 비현실적인 처치 도구·대사를 모두 찾아서 의학적으로 가장 자연스럽게 자동 교정해 줘.',
                  true,
                  undefined,
                  'review'
                )
              }
            >
              ✨ 고증 오류 찾고 즉시 자동 교정
            </button>
          </div>
        </div>
      )}

      {/* Chat Thread */}
      <div className="chat-thread">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble-wrap ${msg.role}`}>
            <div className={`chat-bubble ${msg.role}`}>
              {msg.role === 'assistant' && (
                <div className="bubble-role-tag">
                  <Bot size={13} /> VitalStage 의학 자문가
                </div>
              )}

              {msg.medicalAdvisory && (
                <div className="medical-advisory-box">
                  <div className="advisory-head">
                    <AlertTriangle size={14} /> 의학 고증 체크
                  </div>
                  <p>{msg.medicalAdvisory}</p>
                </div>
              )}

              <p className="bubble-text">{msg.text}</p>

              {msg.pendingScenario && !msg.appliedFromDraft && (
                <div className="draft-preview-card">
                  <div className="draft-preview-head">
                    <strong>📋 초안: {msg.pendingScenario.title}</strong>
                    <span className="draft-dur-pill">
                      총 {getScenarioDuration(msg.pendingScenario)}초 ·{' '}
                      {msg.pendingScenario.stages.length}구간
                    </span>
                  </div>
                  <ol className="draft-stage-list">
                    {msg.pendingScenario.stages.map((st, idx) => (
                      <li key={st.id || idx}>
                        <span className="draft-st-title">{st.title}</span>
                        <span className="draft-st-meta">
                          {st.durationSec}초 · {st.vitals.rhythm}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="draft-preview-actions">
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      disabled={loading}
                      onClick={() =>
                        handleApplyDraftScenario(msg.id, msg.pendingScenario!)
                      }
                    >
                      <CheckCircle2 size={13} /> 이 구성으로 모니터에 적용하기
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={loading}
                      onClick={() => textareaRef.current?.focus()}
                    >
                      💬 더 상의 / 수정 요청
                    </button>
                  </div>
                </div>
              )}

              {msg.generatedScenarioTitle && (
                <div className="generated-banner">
                  <div className="gen-banner-left">
                    <CheckCircle2 size={15} />
                    <span>
                      <strong>{msg.generatedScenarioTitle}</strong> 적용 완료
                    </span>
                  </div>
                  <div className="gen-banner-actions">
                    <button
                      type="button"
                      className="btn-text-xs"
                      onClick={onOpenScenariosTab}
                    >
                      시나리오 탭
                    </button>
                    <button
                      type="button"
                      className="btn-text-xs accent"
                      onClick={onOpenGuideTab}
                    >
                      큐시트 보기 →
                    </button>
                  </div>
                </div>
              )}

              {msg.quickOptions && msg.quickOptions.length > 0 && (
                <div className="quick-options-row">
                  {msg.quickOptions.map((opt) => {
                    const isConfirmChip =
                      isExplicitGenerateConfirmation(opt, true) ||
                      (mode === 'revise' && /자동\s*수정|교정해|적용해/.test(opt));
                    return (
                      <button
                        key={opt}
                        type="button"
                        className={`quick-option-chip ${
                          isConfirmChip ? 'confirm-chip' : ''
                        }`}
                        disabled={loading}
                        onClick={() =>
                          void handleSend(
                            opt,
                            isConfirmChip,
                            undefined,
                            mode === 'revise' ? 'revise' : 'create'
                          )
                        }
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="chat-bubble-wrap assistant">
            <div className="chat-bubble assistant loading-bubble">
              <Sparkles size={14} className="spin-slow" />
              <span>
                {mode === 'revise'
                  ? `${activeModelShortName}로 현재 시나리오 검수·수정 중...${
                      isLocalProvider ? ' (로컬 모델은 10~60초 걸릴 수 있습니다)' : ''
                    }`
                  : `${activeModelShortName}로 의학 고증 검토 및 시나리오 설계 중...${
                      isLocalProvider ? ' (로컬 모델은 10~60초 걸릴 수 있습니다)' : ''
                    }`}
              </span>
            </div>
          </div>
        )}

        {error && <div className="inline-error-box">{error}</div>}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="chat-composer">
        <textarea
          ref={textareaRef}
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder={
            mode === 'revise'
              ? '예: "3단계 주사바늘 대신 기내 응급키트의 긴 정맥 카테터로 심낭천자하도록 큐시트와 대사를 수정하고, 4단계 전환을 4초로 늘려줘"'
              : isEngineConfigured
                ? '새 드라마 장면이나 환자 상황을 입력하세요 (Enter 전송, Shift+Enter 줄바꿈)'
                : '자유 입력 생성은 상단에서 Gemini API 키 또는 로컬 Ollama URL을 연결하세요 (예시 4종은 키 없이 클릭 가능)'
          }
          disabled={loading}
        />
        <div className="composer-actions">
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={loading || (mode === 'create' && messages.length <= 1)}
            onClick={() =>
              void handleSend(
                input || undefined,
                true,
                undefined,
                mode === 'revise' ? 'revise' : 'create'
              )
            }
            title="추가 질문 없이 즉시 시나리오 반영"
          >
            <Wand2 size={14} />{' '}
            {mode === 'revise' ? '수정본 즉시 적용' : '지금 바로 시나리오 생성'}
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={loading || !input.trim()}
            onClick={() => void handleSend()}
          >
            <Send size={14} /> 보내기
          </button>
        </div>
      </div>
    </div>
  );
};
