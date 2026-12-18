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
  getGeminiModelLabel,
  isExplicitGenerateConfirmation,
  sendAdvisorTurn,
} from '../ai/geminiAdvisor';
import { findDramaPresetById, isBuiltInPresetId } from '../presets/dramaPresets';
import { Scenario, getScenarioDuration } from '../types/vital';
import { useI18n } from '../i18n';
import type { OfflineDemoFlowCopy } from '../i18n/translations';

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
  const { locale, t } = useI18n();
  const [showKey, setShowKey] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [customModel, setCustomModel] = useState('');
  const [overwriteOnRevise, setOverwriteOnRevise] = useState(true);
  const [activeDemoFlow, setActiveDemoFlow] = useState<OfflineDemoFlowCopy | null>(null);
  const [localModels, setLocalModels] = useState<LocalModelInfo[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [localConnStatus, setLocalConnStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [messages, setMessages] = useState<AdvisorChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: t.ai.welcomeText,
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync welcome bubble language if the user switches UI language before starting a chat
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ ...prev[0], text: t.ai.welcomeText }]
        : prev
    );
  }, [locale, t.ai.welcomeText]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const isLocalProvider = aiProvider === 'ollama' || aiProvider === 'openai_compat';

  const activeGeminiModel =
    geminiModel === '__custom__'
      ? customModel.trim() || DEFAULT_GEMINI_MODEL
      : geminiModel;

  const activeModelOption = GEMINI_MODELS.find((m) => m.id === activeGeminiModel);
  const activeModelShortName = isLocalProvider
    ? localLlm.model.trim() || t.ai.localModelUnset
    : activeModelOption
      ? getGeminiModelLabel(activeModelOption, locale).split(' (')[0]
      : activeGeminiModel;

  const isEngineConfigured = isLocalProvider
    ? Boolean(localLlm.baseUrl.trim() && localLlm.model.trim())
    : Boolean(apiKey.trim());

  const freeModels = GEMINI_MODELS.filter((m) => m.tier === 'free');
  const paidModels = GEMINI_MODELS.filter((m) => m.tier === 'paid');
  const isBuiltInPreset = isBuiltInPresetId(currentScenario.id);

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
        localLlm.apiKey,
        locale
      );
      setLocalModels(list);
      if (list.length === 0) {
        setLocalConnStatus({
          ok: true,
          message: t.ai.localNoModels,
        });
      } else {
        setLocalConnStatus({
          ok: true,
          message: t.ai.localModelsFound(list.length),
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
        message: err instanceof Error ? err.message : t.ai.localConnectFail,
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const runOfflineDemoReply = (
    userText: string,
    matchedFlow?: OfflineDemoFlowCopy,
    forceGenerate = false
  ): boolean => {
    if (mode !== 'create') return false;
    const flow =
      matchedFlow ??
      t.ai.demoFlows.find((f) => f.prompt === userText) ??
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
        const preset = findDramaPresetById(targetPresetId, locale);
        if (preset) {
          onScenarioGenerated(preset);
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text:
                matchedChoice?.completionText ??
                t.ai.demoAppliedFallback(preset.title),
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
    demoFlowOverride?: OfflineDemoFlowCopy,
    explicitTaskMode?: AdvisorTaskMode
  ) => {
    const content = (textOverride ?? input).trim();
    if (!content && !forceGenerate) return;

    const userText =
      content ||
      (mode === 'revise' ? t.ai.defaultReviseMsg : t.ai.defaultCreateMsg);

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
          ? t.ai.errLocalUnset
          : mode === 'revise'
            ? t.ai.errReviseNoKey
            : t.ai.errCreateNoKey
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
        locale,
      });

      // Safety gate: if the model eagerly produced a full scenario before the user confirmed
      // in 'create' (or non-forced 'review') mode, hold it as an interactive draft preview
      // so the director can either apply it in 1 click OR keep consulting & tweaking!
      const holdAsDraft = Boolean(response.scenario) && !allowImmediateScenario;

      const assistantMsg: AdvisorChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: holdAsDraft ? t.ai.holdDraftText : response.replyText,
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
      setError(err instanceof Error ? err.message : t.ai.errUnknown);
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
            ? t.ai.resetReviseText(currentScenario.title)
            : t.ai.resetCreateText,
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
                  ? t.ai.statusOllama
                  : t.ai.statusOpenAi
                : apiKey
                  ? t.ai.statusKeyConnected
                  : t.ai.statusKeyMissing}
            </span>
          </button>
          <button
            type="button"
            className="btn-text-xs"
            onClick={handleResetChat}
            title={t.ai.resetChatTooltip}
          >
            <RotateCcw size={12} /> {t.ai.newChatBtn}
          </button>
        </div>

        {showKeyConfig && (
          <div className="api-config-body">
            {/* Engine Switcher: Cloud Gemini vs Local Ollama/URL */}
            <div className="field-label">
              <span>{t.ai.engineSelectLabel}</span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={!isLocalProvider ? 'active' : ''}
                  onClick={() => {
                    onAiProviderChange('gemini');
                    setError(null);
                  }}
                >
                  {t.ai.cloudGeminiBtn}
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
                  {t.ai.localModelBtn}
                </button>
              </div>
            </div>

            {!isLocalProvider ? (
              <>
                <label className="field-label">
                  <span>{t.ai.geminiKeyLabel}</span>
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
                      title={showKey ? t.ai.hideKeyTitle : t.ai.showKeyTitle}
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
                  <span>{t.ai.rememberKeyLabel}</span>
                </label>

                <label className="field-label">
                  <span>{t.ai.modelSelectLabel}</span>
                  <select
                    value={geminiModel}
                    onChange={(e) => onGeminiModelChange(e.target.value)}
                  >
                    <optgroup label={t.ai.freeTierGroup}>
                      {freeModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {getGeminiModelLabel(m, locale)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t.ai.paidTierGroup}>
                      {paidModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {getGeminiModelLabel(m, locale)}
                        </option>
                      ))}
                    </optgroup>
                    <option value="__custom__">{t.ai.customModelOption}</option>
                  </select>
                </label>

                {geminiModel === '__custom__' && (
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder={t.ai.customModelPlaceholder(DEFAULT_GEMINI_MODEL)}
                  />
                )}
              </>
            ) : (
              <>
                <div className="field-label">
                  <span>{t.ai.localProtocolLabel}</span>
                  <div className="segmented-btns">
                    <button
                      type="button"
                      className={aiProvider === 'ollama' ? 'active' : ''}
                      onClick={() => {
                        onAiProviderChange('ollama');
                        setLocalConnStatus(null);
                      }}
                    >
                      {t.ai.ollamaProtocolBtn}
                    </button>
                    <button
                      type="button"
                      className={aiProvider === 'openai_compat' ? 'active' : ''}
                      onClick={() => {
                        onAiProviderChange('openai_compat');
                        setLocalConnStatus(null);
                      }}
                    >
                      {t.ai.openAiProtocolBtn}
                    </button>
                  </div>
                </div>

                <label className="field-label">
                  <span>
                    {aiProvider === 'ollama'
                      ? t.ai.ollamaUrlLabel
                      : t.ai.openAiUrlLabel}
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
                      title={t.ai.fetchModelsTooltip}
                    >
                      <RefreshCw
                        size={12}
                        className={fetchingModels ? 'spin-slow' : ''}
                      />
                      <span>
                        {fetchingModels ? t.ai.fetchingBtn : t.ai.connectListBtn}
                      </span>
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
                    <span>{t.ai.selectLocalModelLabel}</span>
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
                      <option value="__manual__">{t.ai.manualModelOption}</option>
                    </select>
                  </label>
                )}

                <div className="form-two-col">
                  <label className="field-label">
                    <span>{t.ai.localModelNameLabel}</span>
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
                      <span>{t.ai.contextLengthLabel}</span>
                      <select
                        value={localLlm.numCtx}
                        onChange={(e) =>
                          onLocalLlmChange({ numCtx: Number(e.target.value) })
                        }
                      >
                        <option value={8192}>{t.ai.ctx8k}</option>
                        <option value={16384}>{t.ai.ctx16k}</option>
                        <option value={32768}>{t.ai.ctx32k}</option>
                      </select>
                    </label>
                  ) : (
                    <label className="field-label">
                      <span>{t.ai.optionalApiKeyLabel}</span>
                      <input
                        type="password"
                        value={localLlm.apiKey}
                        onChange={(e) =>
                          onLocalLlmChange({ apiKey: e.target.value })
                        }
                        placeholder={t.ai.optionalApiKeyPlaceholder}
                      />
                    </label>
                  )}
                </div>

                <div className="local-llm-hint">
                  {t.ai.localCorsHintBefore}
                  <code>http://localhost:11434</code>
                  {t.ai.localCorsHintMid}
                  <code>OLLAMA_ORIGINS="*"</code>
                  {t.ai.localCorsHintAfter}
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
            {t.ai.modeCreateBtn}
          </button>
          <button
            type="button"
            className={mode === 'revise' ? 'active' : ''}
            onClick={() => onModeChange('revise')}
          >
            {t.ai.modeReviseBtn}
          </button>
        </div>

        {mode === 'revise' && (
          <div className="revise-target-bar">
            <div className="revise-target-title">
              <FileEdit size={13} />
              <span>
                {t.ai.reviseTargetPrefix} {currentScenario.title}
              </span>
            </div>
            {!isBuiltInPreset && (
              <label className="checkbox-inline" style={{ fontSize: 11 }}>
                <input
                  type="checkbox"
                  checked={overwriteOnRevise}
                  onChange={(e) => setOverwriteOnRevise(e.target.checked)}
                />
                <span>{t.ai.overwriteCheckbox}</span>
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
              ? t.ai.starterConfiguredTitle(activeModelShortName)
              : t.ai.starterDemoTitle}
          </div>
          <div className="starter-chip-list">
            {t.ai.demoFlows.map((flow) => (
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
            <Stethoscope size={13} /> {t.ai.reviseQuickTitle}
          </div>
          <div className="revise-quick-grid">
            <button
              type="button"
              className="starter-chip"
              disabled={loading}
              onClick={() =>
                void handleSend(
                  t.ai.reviseReportPrompt,
                  false,
                  undefined,
                  'review'
                )
              }
            >
              {t.ai.reviseReportBtn}
            </button>
            <button
              type="button"
              className="starter-chip"
              disabled={loading}
              onClick={() =>
                void handleSend(
                  t.ai.reviseAutoFixPrompt,
                  true,
                  undefined,
                  'review'
                )
              }
            >
              {t.ai.reviseAutoFixBtn}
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
                  <Bot size={13} /> {t.ai.advisorRoleTag}
                </div>
              )}

              {msg.medicalAdvisory && (
                <div className="medical-advisory-box">
                  <div className="advisory-head">
                    <AlertTriangle size={14} /> {t.ai.advisoryHeader}
                  </div>
                  <p>{msg.medicalAdvisory}</p>
                </div>
              )}

              <p className="bubble-text">{msg.text}</p>

              {msg.pendingScenario && !msg.appliedFromDraft && (
                <div className="draft-preview-card">
                  <div className="draft-preview-head">
                    <strong>{t.ai.draftCardTitle(msg.pendingScenario.title)}</strong>
                    <span className="draft-dur-pill">
                      {t.ai.draftDurStages(
                        getScenarioDuration(msg.pendingScenario),
                        msg.pendingScenario.stages.length
                      )}
                    </span>
                  </div>
                  <ol className="draft-stage-list">
                    {msg.pendingScenario.stages.map((st, idx) => (
                      <li key={st.id || idx}>
                        <span className="draft-st-title">{st.title}</span>
                        <span className="draft-st-meta">
                          {t.ai.draftStageMeta(st.durationSec, st.vitals.rhythm)}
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
                      <CheckCircle2 size={13} /> {t.ai.applyDraftBtn}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={loading}
                      onClick={() => textareaRef.current?.focus()}
                    >
                      {t.ai.continueDiscussBtn}
                    </button>
                  </div>
                </div>
              )}

              {msg.generatedScenarioTitle && (
                <div className="generated-banner">
                  <div className="gen-banner-left">
                    <CheckCircle2 size={15} />
                    <span>
                      <strong>{msg.generatedScenarioTitle}</strong>
                      {t.ai.appliedSuffix}
                    </span>
                  </div>
                  <div className="gen-banner-actions">
                    <button
                      type="button"
                      className="btn-text-xs"
                      onClick={onOpenScenariosTab}
                    >
                      {t.ai.scenariosTabBtn}
                    </button>
                    <button
                      type="button"
                      className="btn-text-xs accent"
                      onClick={onOpenGuideTab}
                    >
                      {t.ai.viewCueSheetBtn}
                    </button>
                  </div>
                </div>
              )}

              {msg.quickOptions && msg.quickOptions.length > 0 && (
                <div className="quick-options-row">
                  {msg.quickOptions.map((opt) => {
                    const isConfirmChip =
                      isExplicitGenerateConfirmation(opt, true) ||
                      (mode === 'revise' &&
                        /(자동\s*수정|교정해|적용해|auto[-\s]?fix|apply\s+all)/i.test(
                          opt
                        ));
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
                  ? t.ai.loadingRevise(activeModelShortName, isLocalProvider)
                  : t.ai.loadingCreate(activeModelShortName, isLocalProvider)}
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
              ? t.ai.placeholderRevise
              : isEngineConfigured
                ? t.ai.placeholderCreateReady
                : t.ai.placeholderCreateNoKey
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
            title={t.ai.forceApplyTooltip}
          >
            <Wand2 size={14} />{' '}
            {mode === 'revise' ? t.ai.forceReviseBtn : t.ai.forceCreateBtn}
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={loading || !input.trim()}
            onClick={() => void handleSend()}
          >
            <Send size={14} /> {t.ai.sendBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
