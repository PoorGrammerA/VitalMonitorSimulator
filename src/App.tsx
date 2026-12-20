import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  FolderOpen,
  Globe,
  Sliders,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AudioSettings,
  DEFAULT_ALARM_LIMITS,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_MONITOR_SETTINGS,
  DISPLAY_PROFILES,
  EvaluatedVitals,
  MonitorSettings,
  PatientMode,
  RHYTHM_CATALOG,
  Scenario,
  getScenarioDuration,
} from './types/vital';
import {
  findDramaPresetById,
  getDramaPresets,
  isBuiltInPresetId,
} from './presets/dramaPresets';
import {
  AiProviderId,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_LOCAL_LLM_CONFIG,
  GEMINI_MODELS,
  LocalLlmConfig,
} from './ai/geminiAdvisor';
import { MONITOR_THEMES } from './renderer/themes';
import { evaluateScenarioAtTime, getStageSpans } from './engine/scenarioEvaluator';
import { MonitorAudioEngine } from './audio/monitorAudio';
import { CanvasVideoRecorder, downloadBlob } from './utils/canvasRecorder';
import { MonitorViewport } from './components/MonitorViewport';
import { TimelineControls } from './components/TimelineControls';
import { ScenariosPanel } from './components/ScenariosPanel';
import { AiAdvisorPanel, AiPanelMode } from './components/AiAdvisorPanel';
import { DirectorGuidePanel } from './components/DirectorGuidePanel';
import { MonitorSettingsPanel } from './components/MonitorSettingsPanel';
import { TimelineEditorPanel } from './components/TimelineEditorPanel';
import {
  UiLocale,
  getGlossaryCategoryLabel,
  getRhythmLabel,
  useI18n,
} from './i18n';

type RightTabId = 'scenarios' | 'ai' | 'guide' | 'settings' | 'editor';

const LS_SETTINGS_KEY = 'vitalstage_monitor_settings_v1';
const LS_AUDIO_KEY = 'vitalstage_audio_settings_v1';
const LS_API_KEY = 'vitalstage_gemini_api_key_v1';
const LS_MODEL_KEY = 'vitalstage_gemini_model_v1';
const LS_AI_PROVIDER = 'vitalstage_ai_provider_v1';
const LS_LOCAL_LLM = 'vitalstage_local_llm_v1';
const LS_CUSTOM_SCENARIOS = 'vitalstage_saved_scenarios_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadSavedScenarios(): Scenario[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_SCENARIOS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const prevLocaleRef = useRef<UiLocale>(locale);

  const [savedScenarios, setSavedScenarios] = useState<Scenario[]>(loadSavedScenarios);
  const [scenario, setScenario] = useState<Scenario>(() => getDramaPresets(locale)[0]);
  const [settings, setSettings] = useState<MonitorSettings>(() => {
    const initialPreset = getDramaPresets(locale)[0];
    const fallback: MonitorSettings = {
      ...DEFAULT_MONITOR_SETTINGS,
      patientName: initialPreset.patientDefault.name,
      alarmLimits: { ...DEFAULT_ALARM_LIMITS.adult },
    };
    const merged = loadJson(LS_SETTINGS_KEY, fallback);
    const mode: PatientMode =
      merged.patientMode === 'pediatric' || merged.patientMode === 'neonate'
        ? merged.patientMode
        : 'adult';
    return {
      ...merged,
      patientMode: mode,
      alarmLimits: {
        ...DEFAULT_ALARM_LIMITS[mode],
        ...(merged.alarmLimits ?? {}),
      },
      channels: {
        ...DEFAULT_MONITOR_SETTINGS.channels,
        ...(merged.channels ?? {}),
      },
    };
  });
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadJson(LS_AUDIO_KEY, DEFAULT_AUDIO_SETTINGS)
  );

  // Gemini BYOK state
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_API_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberApiKey, setRememberApiKey] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(LS_API_KEY));
    } catch {
      return false;
    }
  });
  const [geminiModel, setGeminiModel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LS_MODEL_KEY);
      if (
        saved &&
        (saved === '__custom__' || GEMINI_MODELS.some((m) => m.id === saved))
      ) {
        return saved;
      }
      return DEFAULT_GEMINI_MODEL;
    } catch {
      return DEFAULT_GEMINI_MODEL;
    }
  });
  const [aiProvider, setAiProvider] = useState<AiProviderId>(() => {
    try {
      const saved = localStorage.getItem(LS_AI_PROVIDER);
      if (saved === 'ollama' || saved === 'openai_compat' || saved === 'gemini') {
        return saved;
      }
      return 'gemini';
    } catch {
      return 'gemini';
    }
  });
  const [localLlm, setLocalLlm] = useState<LocalLlmConfig>(() =>
    loadJson(LS_LOCAL_LLM, DEFAULT_LOCAL_LLM_CONFIG)
  );

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [loop, setLoop] = useState<boolean>(true);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [seekTargetSec, setSeekTargetSec] = useState<number>(0);
  const [seekVersion, setSeekVersion] = useState<number>(0);
  const [currentVitals, setCurrentVitals] = useState<EvaluatedVitals>(() =>
    evaluateScenarioAtTime(getDramaPresets(locale)[0], 0, {
      patientMode: settings.patientMode,
      alarmLimits: settings.alarmLimits,
    })
  );

  // 2-Minute IEC 60601-1-8 Audio Pause countdown (120s -> 0s)
  const [audioPauseUntilMs, setAudioPauseUntilMs] = useState<number | null>(null);
  const [audioPauseRemainingSec, setAudioPauseRemainingSec] = useState<number>(0);

  // Right sidebar active tab (default to Scenarios so presets & AI scenarios are immediately visible)
  const [activeTab, setActiveTab] = useState<RightTabId>('scenarios');
  const [aiPanelMode, setAiPanelMode] = useState<AiPanelMode>('create');

  // Recording & Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingMode, setRecordingMode] = useState<'auto' | 'manual' | null>(null);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState<number>(0);
  const [recordingFormatLabel, setRecordingFormatLabel] = useState<string>('MP4');
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const audioEngineRef = useRef<MonitorAudioEngine | null>(null);
  const recorderRef = useRef<CanvasVideoRecorder | null>(null);
  const recStartMsRef = useRef<number>(0);
  const prevLoopBeforeAutoRecRef = useRef<boolean>(true);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new MonitorAudioEngine();
  }
  if (!recorderRef.current) {
    recorderRef.current = new CanvasVideoRecorder();
  }

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Keep audio synthesizer synced to active monitor/watch theme (used when soundProfile === 'auto')
  useEffect(() => {
    audioEngineRef.current?.setActiveTheme(settings.themeId);
  }, [settings.themeId]);

  // Seamlessly swap active built-in preset & uncustomized default patient name when UI locale switches
  useEffect(() => {
    const prevLocale = prevLocaleRef.current;
    if (prevLocale === locale) return;
    prevLocaleRef.current = locale;

    const oldPreset = findDramaPresetById(scenario.id, prevLocale);
    const nextPreset = findDramaPresetById(scenario.id, locale);
    if (nextPreset) {
      setScenario(nextPreset);
      setSettings((prev) => {
        const shouldSwapName =
          Boolean(oldPreset) &&
          prev.patientName.trim() === oldPreset!.patientDefault.name;
        const shouldSwitchMonitorLang = locale === 'en' && prev.language === 'ko';
        if (!shouldSwapName && !shouldSwitchMonitorLang) return prev;
        return {
          ...prev,
          ...(shouldSwapName
            ? { patientName: nextPreset.patientDefault.name }
            : {}),
          ...(shouldSwitchMonitorLang ? { language: 'en' } : {}),
        };
      });
    } else if (locale === 'en') {
      setSettings((prev) =>
        prev.language === 'ko' ? { ...prev, language: 'en' } : prev
      );
    }
  }, [locale, scenario.id]);

  // Persist settings cleanly
  useEffect(() => {
    try {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_AUDIO_KEY, JSON.stringify(audioSettings));
    } catch {
      // ignore
    }
  }, [audioSettings]);

  useEffect(() => {
    try {
      if (rememberApiKey && apiKey.trim()) {
        localStorage.setItem(LS_API_KEY, apiKey.trim());
      } else {
        localStorage.removeItem(LS_API_KEY);
      }
    } catch {
      // ignore
    }
  }, [apiKey, rememberApiKey]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_MODEL_KEY, geminiModel);
    } catch {
      // ignore
    }
  }, [geminiModel]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_AI_PROVIDER, aiProvider);
    } catch {
      // ignore
    }
  }, [aiProvider]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_LOCAL_LLM, JSON.stringify(localLlm));
    } catch {
      // ignore
    }
  }, [localLlm]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LS_CUSTOM_SCENARIOS,
        JSON.stringify(savedScenarios.slice(0, 15))
      );
    } catch {
      // ignore
    }
  }, [savedScenarios]);

  // Attempt immediate Web Audio init & auto-unlock on ANY first user click/keypress
  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;

    const unlock = () => {
      engine.ensureInitialized();
    };

    const unsubscribe = engine.subscribeState((running) => {
      setAudioUnlocked(running);
      if (running) {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      }
    });

    // Try immediately on load (succeeds right away if browser permits autoplay)
    engine.ensureInitialized();

    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);

    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      engine.dispose();
    };
  }, []);

  // Listen to browser fullscreenchange (e.g., user presses ESC)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) {
      setRecordingElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setRecordingElapsedSec((Date.now() - recStartMsRef.current) / 1000);
    }, 250);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const stopAndDownloadRecording = useCallback(async () => {
    if (!recorderRef.current) return;
    try {
      const result = await recorderRef.current.stop(locale);
      const slug = scenario.id.replace(/[^a-zA-Z0-9_-]/g, '');
      const watchKind = MONITOR_THEMES[settings.themeId].isWatch;
      const ratio = watchKind
        ? `watch-${watchKind}`
        : settings.aspectRatio === '4:3'
          ? '4x3'
          : '16x9';
      const filename = `vitalstage-${slug}-${ratio}.${result.extension}`;
      downloadBlob(result.blob, filename);
      showToast(t.toasts.videoSaved(filename));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toasts.videoSaveError);
    } finally {
      setIsRecording(false);
      setRecordingMode(null);
    }
  }, [locale, scenario.id, settings.aspectRatio, settings.themeId, showToast, t.toasts]);

  const handleTogglePlay = useCallback(() => {
    audioEngineRef.current?.ensureInitialized();
    setIsPlaying((prev) => {
      if (!prev && currentTimeSec >= getScenarioDuration(scenario) - 0.1) {
        setSeekTargetSec(0);
        setSeekVersion((v) => v + 1);
      }
      return !prev;
    });
  }, [currentTimeSec, scenario]);

  // 2-Minute Audio Pause countdown tick
  useEffect(() => {
    if (audioPauseUntilMs === null) {
      setAudioPauseRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const rem = (audioPauseUntilMs - Date.now()) / 1000;
      if (rem <= 0) {
        setAudioPauseUntilMs(null);
        setAudioPauseRemainingSec(0);
      } else {
        setAudioPauseRemainingSec(rem);
      }
    };
    updateRemaining();
    const id = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(id);
  }, [audioPauseUntilMs]);

  const handleToggleAudioPause = useCallback(() => {
    audioEngineRef.current?.ensureInitialized();
    setAudioPauseUntilMs((prev) => {
      if (prev !== null && prev > Date.now()) {
        showToast(t.toasts.audioPauseResumed);
        return null;
      }
      showToast(t.toasts.audioPauseStarted);
      return Date.now() + 120_000;
    });
  }, [showToast, t.toasts]);

  // Spacebar toggles play/pause, P toggles 2-min Audio Pause when not typing in form fields
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'KeyP' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleAudioPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleToggleAudioPause]);

  const handleSeek = useCallback((sec: number) => {
    audioEngineRef.current?.ensureInitialized();
    setSeekTargetSec(sec);
    setCurrentTimeSec(sec);
    setSeekVersion((v) => v + 1);
  }, []);

  const handleRestart = useCallback(() => {
    handleSeek(0);
    setIsPlaying(true);
  }, [handleSeek]);

  const applyScenario = useCallback(
    (next: Scenario, applyRecommendedProfile = true) => {
      setScenario(next);
      setSeekTargetSec(0);
      setCurrentTimeSec(0);
      setSeekVersion((v) => v + 1);
      setIsPlaying(true);

      setSettings((prev) => {
        const isWatch = Boolean(MONITOR_THEMES[prev.themeId].isWatch);
        const profPatch =
          !isWatch &&
          applyRecommendedProfile &&
          next.recommendedProfile !== 'custom' &&
          DISPLAY_PROFILES[next.recommendedProfile]
            ? {
                profileId: next.recommendedProfile,
                channels: { ...DISPLAY_PROFILES[next.recommendedProfile].channels },
              }
            : {};

        // Auto-calibrate Patient Mode & Alarm Limits when switching into or out of Pediatric/Neonate scenarios
        const targetPatientMode: PatientMode | null = next.recommendedPatientMode
          ? next.recommendedPatientMode
          : applyRecommendedProfile && prev.patientMode !== 'adult'
            ? 'adult'
            : null;
        const patientModePatch =
          targetPatientMode && targetPatientMode !== prev.patientMode
            ? {
                patientMode: targetPatientMode,
                alarmLimits: { ...DEFAULT_ALARM_LIMITS[targetPatientMode] },
              }
            : {};

        const ageUnit =
          next.recommendedPatientMode === 'neonate' && next.patientDefault.age === 0
            ? 'NEWBORN'
            : `${next.patientDefault.age}Y`;

        return {
          ...prev,
          ...profPatch,
          ...patientModePatch,
          patientName: next.patientDefault.name,
          patientMeta: `${next.patientDefault.sex} / ${ageUnit} · ${next.patientDefault.room}`,
        };
      });
    },
    []
  );

  const handleScenarioGenerated = useCallback(
    (generated: Scenario) => {
      if (generated.createdBy !== 'preset') {
        setSavedScenarios((prev) => [
          generated,
          ...prev.filter((s) => s.id !== generated.id),
        ]);
        applyScenario(generated, true);
        showToast(t.toasts.scenarioSaved(generated.title));
      } else {
        applyScenario(generated, true);
        showToast(t.toasts.scenarioApplied(generated.title));
      }
    },
    [applyScenario, showToast, t.toasts]
  );

  const handleScenarioRevised = useCallback(
    (revised: Scenario, overwriteExisting: boolean) => {
      const isBuiltIn = isBuiltInPresetId(scenario.id);
      if (overwriteExisting && !isBuiltIn) {
        const merged: Scenario = {
          ...revised,
          id: scenario.id,
          createdBy: scenario.createdBy === 'ai' ? 'ai' : 'custom',
        };
        setSavedScenarios((prev) => {
          const exists = prev.some((s) => s.id === merged.id);
          return exists
            ? prev.map((s) => (s.id === merged.id ? merged : s))
            : [merged, ...prev];
        });
        applyScenario(merged, false);
        showToast(t.toasts.scenarioUpdatedAi(merged.title));
      } else {
        const savedCopy: Scenario = {
          ...revised,
          id: `ai-revised-${Date.now()}`,
          createdBy: 'ai',
        };
        setSavedScenarios((prev) => [savedCopy, ...prev]);
        applyScenario(savedCopy, false);
        showToast(t.toasts.scenarioRevisedSaved(savedCopy.title));
      }
    },
    [applyScenario, scenario.createdBy, scenario.id, showToast, t.toasts]
  );

  const handleImportScenario = useCallback(
    (imported: Scenario) => {
      setSavedScenarios((prev) => [imported, ...prev]);
      applyScenario(imported, true);
      showToast(t.toasts.scenarioImported(imported.title));
    },
    [applyScenario, showToast, t.toasts]
  );

  const handleTimeUpdate = useCallback(
    (tSec: number, vitals: EvaluatedVitals) => {
      setCurrentTimeSec(tSec);
      setCurrentVitals(vitals);
    },
    []
  );

  const handlePlaybackEnded = useCallback(() => {
    setIsPlaying(false);
    if (isRecording && recordingMode === 'auto') {
      setLoop(prevLoopBeforeAutoRecRef.current);
      void stopAndDownloadRecording();
    }
  }, [isRecording, recordingMode, stopAndDownloadRecording]);

  const handleStartAutoRecord = useCallback(() => {
    const canvas = canvasRef.current;
    const engine = audioEngineRef.current;
    const recorder = recorderRef.current;
    if (!canvas || !engine || !recorder) return;

    engine.ensureInitialized();
    const audioTrack = audioSettings.includeAudioInRecording
      ? engine.getRecordingAudioTrack()
      : null;

    prevLoopBeforeAutoRecRef.current = loop;
    setLoop(false);
    setSeekTargetSec(0);
    setCurrentTimeSec(0);
    setSeekVersion((v) => v + 1);
    setIsPlaying(true);

    try {
      const { formatLabel } = recorder.start(canvas, audioTrack, locale);
      recStartMsRef.current = Date.now();
      setRecordingFormatLabel(formatLabel);
      setRecordingMode('auto');
      setIsRecording(true);
      showToast(t.toasts.autoRecStarted(formatLabel));
    } catch (err) {
      setLoop(prevLoopBeforeAutoRecRef.current);
      showToast(err instanceof Error ? err.message : t.toasts.recStartError);
    }
  }, [audioSettings.includeAudioInRecording, locale, loop, showToast, t.toasts]);

  const handleToggleManualRecord = useCallback(() => {
    if (isRecording) {
      if (recordingMode === 'auto') {
        setLoop(prevLoopBeforeAutoRecRef.current);
      }
      void stopAndDownloadRecording();
      return;
    }

    const canvas = canvasRef.current;
    const engine = audioEngineRef.current;
    const recorder = recorderRef.current;
    if (!canvas || !engine || !recorder) return;

    engine.ensureInitialized();
    const audioTrack = audioSettings.includeAudioInRecording
      ? engine.getRecordingAudioTrack()
      : null;

    try {
      const { formatLabel } = recorder.start(canvas, audioTrack, locale);
      recStartMsRef.current = Date.now();
      setRecordingFormatLabel(formatLabel);
      setRecordingMode('manual');
      setIsRecording(true);
      if (!isPlaying) setIsPlaying(true);
      showToast(t.toasts.manualRecStarted(formatLabel));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toasts.recStartError);
    }
  }, [
    audioSettings.includeAudioInRecording,
    isPlaying,
    isRecording,
    locale,
    recordingMode,
    showToast,
    stopAndDownloadRecording,
    t.toasts,
  ]);

  const handleEnterFullscreen = useCallback(async () => {
    audioEngineRef.current?.ensureInitialized();
    const el = viewportContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      }
    } catch {
      showToast(t.toasts.fullscreenBlocked);
    }
  }, [showToast, t.toasts]);

  const handleExitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const handleDeleteSavedScenario = useCallback(
    (id: string) => {
      setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
      if (scenario.id === id) {
        applyScenario(getDramaPresets(locale)[0], true);
      }
      showToast(t.toasts.scenarioDeleted);
    },
    [applyScenario, locale, scenario.id, showToast, t.toasts]
  );

  const handleDuplicateToSaved = useCallback(
    (source: Scenario) => {
      const suffix = t.toasts.copySuffix;
      const copy: Scenario = {
        ...source,
        id: `custom-${Date.now()}`,
        title: source.title.includes(suffix)
          ? source.title
          : `${source.title} ${suffix}`,
        createdBy: 'custom',
        stages: source.stages.map((st, idx) => ({
          ...st,
          id: `st-${Date.now()}-${idx}`,
          vitals: { ...st.vitals },
          artifacts: { ...st.artifacts },
          events: st.events.map((ev, eIdx) => ({
            ...ev,
            id: `ev-${Date.now()}-${idx}-${eIdx}`,
          })),
        })),
      };
      setSavedScenarios((prev) => [copy, ...prev]);
      applyScenario(copy, false);
      showToast(t.toasts.scenarioDuplicated(copy.title));
    },
    [applyScenario, showToast, t.toasts]
  );

  const handleJumpToStage = (stageIdx: number) => {
    const spans = getStageSpans(scenario);
    if (spans[stageIdx]) {
      handleSeek(spans[stageIdx].startSec);
    }
  };

  const handleUpdateScenarioInline = (updated: Scenario) => {
    const isBuiltInPreset = isBuiltInPresetId(updated.id);
    if (isBuiltInPreset) {
      // Fork built-in preset into saved scenarios so edits persist cleanly in the Scenarios tab
      const suffix = t.toasts.editedSuffix;
      const forked: Scenario = {
        ...updated,
        id: `custom-${Date.now()}`,
        title: updated.title.includes(suffix)
          ? updated.title
          : `${updated.title} ${suffix}`,
        createdBy: 'custom',
      };
      setScenario(forked);
      setSavedScenarios((prev) => [forked, ...prev]);
      showToast(t.toasts.editsAutoSaved);
      return;
    }

    setScenario(updated);
    setSavedScenarios((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      if (exists) {
        return prev.map((s) => (s.id === updated.id ? updated : s));
      }
      return [updated, ...prev];
    });
  };

  const spans = getStageSpans(scenario);

  return (
    <>
      <div className="studio-shell">
        {/* Top Studio App Bar */}
        <header className="studio-topbar">
          <div className="brand-lockup">
            <div className="brand-icon">
              <Activity size={18} />
            </div>
            <div>
              <div className="brand-name">VitalStage</div>
              <div className="brand-sub">{t.meta.brandSub}</div>
            </div>
          </div>

          <button
            type="button"
            className="topbar-active-scenario"
            onClick={() => setActiveTab('scenarios')}
            title={t.topbar.openScenariosTooltip}
          >
            <FolderOpen size={14} className="accent-icon" />
            <span className="active-sc-cat">
              {scenario.createdBy === 'ai' ? t.topbar.aiTag : scenario.category}
            </span>
            <span className="active-sc-title">{scenario.title}</span>
            <span className="active-sc-hint">{t.topbar.changeHint}</span>
          </button>

          <div className="topbar-status-pills">
            {settings.patientMode !== 'adult' && (
              <button
                type="button"
                className={`patient-mode-pill-top ${settings.patientMode}`}
                onClick={() => setActiveTab('settings')}
                title={t.settings.patientModeSectionTitle}
              >
                {settings.patientMode === 'neonate'
                  ? t.topbar.patientModeNeonate
                  : t.topbar.patientModePediatric}
              </button>
            )}
            <span className="meta-pill">
              {MONITOR_THEMES[settings.themeId].isWatch
                ? t.topbar.watchRes
                : settings.aspectRatio === '16:9'
                  ? '1920×1080'
                  : '1280×960'}
            </span>
            <div
              className="lang-switcher"
              role="group"
              aria-label={t.meta.langSwitchTooltip}
              title={t.meta.langSwitchTooltip}
            >
              <Globe size={13} className="lang-globe-icon" />
              <button
                type="button"
                className={locale === 'ko' ? 'active' : ''}
                onClick={() => setLocale('ko')}
              >
                한국어
              </button>
              <button
                type="button"
                className={locale === 'en' ? 'active' : ''}
                onClick={() => setLocale('en')}
              >
                English
              </button>
            </div>
          </div>
        </header>

        {/* Main Video-Editor Split Workspace */}
        <main className="studio-workspace">
          {/* Left: Monitor Viewport + Timeline & Recording Dock */}
          <section className="stage-column">
            <MonitorViewport
              scenario={scenario}
              settings={settings}
              audioSettings={audioSettings}
              isPlaying={isPlaying}
              loop={loop}
              seekVersion={seekVersion}
              seekTargetSec={seekTargetSec}
              isRecording={isRecording}
              recordingMode={recordingMode}
              recordingElapsedSec={recordingElapsedSec}
              recordingFormatLabel={recordingFormatLabel}
              audioEngine={audioEngineRef.current}
              canvasRef={canvasRef}
              viewportContainerRef={viewportContainerRef}
              isFullscreen={isFullscreen}
              audioUnlocked={audioUnlocked}
              audioPauseRemainingSec={audioPauseRemainingSec}
              onUnlockAudio={() => {
                audioEngineRef.current?.ensureInitialized();
              }}
              onTimeUpdate={handleTimeUpdate}
              onPlaybackEnded={handlePlaybackEnded}
              onTogglePlay={handleTogglePlay}
              onExitFullscreen={() => void handleExitFullscreen()}
            />

            <TimelineControls
              scenario={scenario}
              currentTimeSec={currentTimeSec}
              currentVitals={currentVitals}
              isPlaying={isPlaying}
              loop={loop}
              audioSettings={audioSettings}
              audioPauseRemainingSec={audioPauseRemainingSec}
              isRecording={isRecording}
              recordingMode={recordingMode}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
              onToggleLoop={() => setLoop((v) => !v)}
              onSeek={handleSeek}
              onEnterFullscreen={() => void handleEnterFullscreen()}
              onStartAutoRecord={handleStartAutoRecord}
              onToggleManualRecord={handleToggleManualRecord}
              onToggleAudioPause={handleToggleAudioPause}
              onUpdateAudio={(patch) =>
                setAudioSettings((prev) => ({ ...prev, ...patch }))
              }
              onPreviewSound={(kind) =>
                audioEngineRef.current?.previewSound(kind)
              }
            />
          </section>

          {/* Right: 5-Tab Side Inspector */}
          <aside className="inspector-column">
            <nav className="inspector-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scenarios'}
                className={`tab-btn ${activeTab === 'scenarios' ? 'active' : ''}`}
                onClick={() => setActiveTab('scenarios')}
              >
                <FolderOpen size={15} />
                <span>
                  {t.tabs.scenarios}
                  {savedScenarios.length > 0 && (
                    <em className="tab-count-dot">{savedScenarios.length}</em>
                  )}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ai'}
                className={`tab-btn ${activeTab === 'ai' ? 'active' : ''}`}
                onClick={() => setActiveTab('ai')}
              >
                <Bot size={15} />
                <span>{t.tabs.ai}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'guide'}
                className={`tab-btn ${activeTab === 'guide' ? 'active' : ''}`}
                onClick={() => setActiveTab('guide')}
              >
                <BookOpen size={15} />
                <span>{t.tabs.guide}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'settings'}
                className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <Sliders size={15} />
                <span>{t.tabs.settings}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'editor'}
                className={`tab-btn ${activeTab === 'editor' ? 'active' : ''}`}
                onClick={() => setActiveTab('editor')}
              >
                <SlidersHorizontal size={15} />
                <span>{t.tabs.editor}</span>
              </button>
            </nav>

            <div className="inspector-body">
              {activeTab === 'scenarios' && (
                <ScenariosPanel
                  activeScenario={scenario}
                  savedScenarios={savedScenarios}
                  onSelectScenario={(sc) => applyScenario(sc, true)}
                  onDeleteSavedScenario={handleDeleteSavedScenario}
                  onDuplicateToSaved={handleDuplicateToSaved}
                  onImportScenario={handleImportScenario}
                  onOpenAiTab={() => {
                    setAiPanelMode('create');
                    setActiveTab('ai');
                  }}
                  onOpenAiRevise={(sc) => {
                    if (sc.id !== scenario.id) applyScenario(sc, true);
                    setAiPanelMode('revise');
                    setActiveTab('ai');
                  }}
                  onOpenGuideTab={() => setActiveTab('guide')}
                />
              )}

              {activeTab === 'ai' && (
                <AiAdvisorPanel
                  aiProvider={aiProvider}
                  apiKey={apiKey}
                  rememberApiKey={rememberApiKey}
                  geminiModel={geminiModel}
                  localLlm={localLlm}
                  currentScenario={scenario}
                  mode={aiPanelMode}
                  onModeChange={setAiPanelMode}
                  onAiProviderChange={setAiProvider}
                  onApiKeyChange={setApiKey}
                  onRememberApiKeyChange={setRememberApiKey}
                  onGeminiModelChange={setGeminiModel}
                  onLocalLlmChange={(patch) =>
                    setLocalLlm((prev) => ({ ...prev, ...patch }))
                  }
                  onScenarioGenerated={handleScenarioGenerated}
                  onScenarioRevised={handleScenarioRevised}
                  onOpenGuideTab={() => setActiveTab('guide')}
                  onOpenScenariosTab={() => setActiveTab('scenarios')}
                />
              )}

              {activeTab === 'guide' && (
                <DirectorGuidePanel
                  scenario={scenario}
                  activeStageIndex={currentVitals.stageIndex}
                  onJumpToTime={handleSeek}
                  onImportScenario={handleImportScenario}
                  onUpdateScenario={handleUpdateScenarioInline}
                  onOpenAiRevise={() => {
                    setAiPanelMode('revise');
                    setActiveTab('ai');
                  }}
                />
              )}

              {activeTab === 'settings' && (
                <MonitorSettingsPanel
                  settings={settings}
                  onChange={(patch) =>
                    setSettings((prev) => ({ ...prev, ...patch }))
                  }
                />
              )}

              {activeTab === 'editor' && (
                <TimelineEditorPanel
                  scenario={scenario}
                  activeStageIndex={currentVitals.stageIndex}
                  onUpdateScenario={handleUpdateScenarioInline}
                  onJumpToStage={handleJumpToStage}
                />
              )}
            </div>
          </aside>
        </main>

        {toastMsg && <div className="studio-toast">{toastMsg}</div>}
      </div>

      {/* Dedicated Clean Print / PDF Cue Sheet Layout */}
      <div className="print-sheet">
        <h1>{t.print.title}</h1>
        <div className="print-meta">
          <strong>{scenario.title}</strong> · {t.print.patientLabel}{' '}
          {settings.patientName} ({settings.patientMeta}) ·{' '}
          {t.print.totalSec(Math.round(getScenarioDuration(scenario)))}
        </div>
        <p className="print-synopsis">{scenario.synopsis}</p>

        <h2>{t.print.section1Title}</h2>
        <table className="print-table">
          <thead>
            <tr>
              <th>{t.print.colTime}</th>
              <th>{t.print.colStageRhythm}</th>
              <th>{t.print.colVitals}</th>
              <th>{t.print.colNotesCue}</th>
            </tr>
          </thead>
          <tbody>
            {spans.map((sp) => (
              <tr key={sp.stage.id}>
                <td>
                  {sp.startSec}s – {sp.endSec}s
                </td>
                <td>
                  <strong>
                    {sp.index + 1}. {sp.stage.title}
                  </strong>
                  <br />
                  {getRhythmLabel(sp.stage.vitals.rhythm, locale)} (
                  {RHYTHM_CATALOG[sp.stage.vitals.rhythm].shortLabel})
                </td>
                <td>
                  HR {sp.stage.vitals.hr || '---'} / SpO₂ {sp.stage.vitals.spo2}%
                  <br />
                  ABP {sp.stage.vitals.abpSys}/{sp.stage.vitals.abpDia} · EtCO₂{' '}
                  {sp.stage.vitals.etco2}
                </td>
                <td>
                  {sp.stage.clinicalNote}
                  {sp.stage.actorCue && (
                    <div className="print-cue">
                      <strong>{t.print.cuePrefix}</strong> {sp.stage.actorCue}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {scenario.directorNotes.length > 0 && (
          <>
            <h2>{t.print.section2Title}</h2>
            <ul>
              {scenario.directorNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </>
        )}

        {scenario.glossary.length > 0 && (
          <>
            <h2>{t.print.section3Title}</h2>
            {scenario.glossary.map((g, i) => (
              <div key={i} className="print-glossary-item">
                <strong>
                  {g.term} [{getGlossaryCategoryLabel(g.category, locale)}]
                </strong>
                : {g.summary}
                {g.dramaTip && (
                  <div>
                    {t.print.tipPrefix} {g.dramaTip}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
};

export default App;
