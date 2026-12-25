import React, { useEffect, useRef, useState } from 'react';
import { Minimize2, Pause, Play, Radio, Volume2 } from 'lucide-react';
import {
  AudioSettings,
  EvaluatedVitals,
  MonitorSettings,
  Scenario,
  getScenarioDuration,
} from '../types/vital';
import { evaluateScenarioAtTime } from '../engine/scenarioEvaluator';
import { WaveformSynthesizer } from '../engine/waveformSynthesizer';
import { MonitorCanvasRenderer } from '../renderer/monitorCanvasRenderer';
import { MONITOR_THEMES } from '../renderer/themes';
import { MonitorAudioEngine } from '../audio/monitorAudio';
import { useI18n } from '../i18n';

interface MonitorViewportProps {
  scenario: Scenario;
  settings: MonitorSettings;
  audioSettings: AudioSettings;
  isPlaying: boolean;
  loop: boolean;
  seekVersion: number;
  seekTargetSec: number;
  isRecording: boolean;
  recordingMode: 'auto' | 'manual' | null;
  recordingElapsedSec: number;
  recordingFormatLabel: string;
  audioEngine: MonitorAudioEngine;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  viewportContainerRef: React.RefObject<HTMLDivElement | null>;
  isFullscreen: boolean;
  audioUnlocked: boolean;
  audioPauseRemainingSec: number;
  onUnlockAudio: () => void;
  onTimeUpdate: (timeSec: number, vitals: EvaluatedVitals) => void;
  onPlaybackEnded: () => void;
  onTogglePlay: () => void;
  onExitFullscreen: () => void;
}

const INTERNAL_SAMPLE_HZ = 240;

export const MonitorViewport: React.FC<MonitorViewportProps> = ({
  scenario,
  settings,
  audioSettings,
  isPlaying,
  loop,
  seekVersion,
  seekTargetSec,
  isRecording,
  recordingMode,
  recordingElapsedSec,
  recordingFormatLabel,
  audioEngine,
  canvasRef,
  viewportContainerRef,
  isFullscreen,
  audioUnlocked,
  audioPauseRemainingSec,
  onUnlockAudio,
  onTimeUpdate,
  onPlaybackEnded,
  onTogglePlay,
  onExitFullscreen,
}) => {
  const { t } = useI18n();
  const synthRef = useRef<WaveformSynthesizer>(new WaveformSynthesizer());
  const rendererRef = useRef<MonitorCanvasRenderer>(new MonitorCanvasRenderer());

  const currentTimeRef = useRef<number>(seekTargetSec);
  const scenarioRef = useRef(scenario);
  const settingsRef = useRef(settings);
  const audioPauseRef = useRef(audioPauseRemainingSec);
  const isPlayingRef = useRef(isPlaying);
  const loopRef = useRef(loop);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onPlaybackEndedRef = useRef(onPlaybackEnded);

  const [fsHudVisible, setFsHudVisible] = useState(true);
  const fsTimerRef = useRef<number | null>(null);

  scenarioRef.current = scenario;
  settingsRef.current = settings;
  audioPauseRef.current = audioPauseRemainingSec;
  isPlayingRef.current = isPlaying;
  loopRef.current = loop;
  onTimeUpdateRef.current = onTimeUpdate;
  onPlaybackEndedRef.current = onPlaybackEnded;

  // Apply audio settings & 2-minute IEC Audio Pause immediately
  useEffect(() => {
    audioEngine.applySettings(audioSettings);
  }, [audioEngine, audioSettings]);

  useEffect(() => {
    audioEngine.setAudioPaused(audioPauseRemainingSec > 0);
  }, [audioEngine, audioPauseRemainingSec]);

  // Pre-fill waveform history cleanly whenever scenario or explicit seek changes
  useEffect(() => {
    const sc = scenarioRef.current;
    const set = settingsRef.current;
    const evalOpts = {
      patientMode: set.patientMode,
      alarmLimits: set.alarmLimits,
    };
    const targetSec = Math.max(0, Math.min(seekTargetSec, getScenarioDuration(sc)));
    currentTimeRef.current = targetSec;

    const renderer = rendererRef.current;
    const synth = synthRef.current;
    renderer.clearBuffers();
    audioEngine.reset();

    // Warm up ~5.5 seconds of historical samples leading up to targetSec
    // so the monitor immediately displays crisp waveforms instead of a blank screen
    const warmupDur = 5.5;
    const warmupStart = targetSec - warmupDur;
    synth.reset(Math.max(0, warmupStart));

    const stepDt = 1 / INTERNAL_SAMPLE_HZ;
    const steps = Math.round(warmupDur / stepDt);
    for (let i = 0; i < steps; i++) {
      const sampleTime = Math.max(0, warmupStart + i * stepDt);
      const vit = evaluateScenarioAtTime(sc, sampleTime, evalOpts);
      const sample = synth.step(vit, stepDt, set.ecgLeadLabel);
      renderer.pushSample(sample, stepDt, set);
    }

    const nowVitals = evaluateScenarioAtTime(sc, targetSec, evalOpts);
    onTimeUpdateRef.current(targetSec, nowVitals);

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderer.render(
          ctx,
          canvas.width,
          canvas.height,
          nowVitals,
          set,
          audioPauseRef.current
        );
      }
    }
  }, [scenario.id, seekVersion, seekTargetSec, audioEngine, canvasRef]);

  // Main 60fps animation loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();
    let uiSyncAccum = 0;
    let sampleAccum = 0;

    const tick = (nowMs: number) => {
      const rawDt = (nowMs - lastFrameMs) / 1000;
      lastFrameMs = nowMs;
      const dt = Math.min(0.08, Math.max(0, rawDt));

      const sc = scenarioRef.current;
      const set = settingsRef.current;
      const evalOpts = {
        patientMode: set.patientMode,
        alarmLimits: set.alarmLimits,
      };
      const totalDur = getScenarioDuration(sc);
      const playing = isPlayingRef.current;

      if (playing && dt > 0) {
        sampleAccum += dt;
        const stepDt = 1 / INTERNAL_SAMPLE_HZ;

        while (sampleAccum >= stepDt) {
          sampleAccum -= stepDt;
          currentTimeRef.current += stepDt;

          if (currentTimeRef.current >= totalDur) {
            if (loopRef.current) {
              currentTimeRef.current = 0;
              audioEngine.reset();
            } else {
              currentTimeRef.current = totalDur;
              onPlaybackEndedRef.current();
              break;
            }
          }

          const vit = evaluateScenarioAtTime(sc, currentTimeRef.current, evalOpts);
          const sample = synthRef.current.step(vit, stepDt, set.ecgLeadLabel);
          rendererRef.current.pushSample(sample, stepDt, set);

          // QRS-synchronous pulse tone (pitch modulated by SpO2) like real bedside monitors.
          // If the ECG leads are off, fall back to the peripheral pleth pulse as tone source.
          if (sample.rPeak && !vit.pulseless) {
            audioEngine.triggerPulseBeep(vit.displaySpo2);
          } else if (
            sample.pulsePeak &&
            vit.artifacts.ecgLeadOff &&
            vit.displaySpo2 !== null
          ) {
            audioEngine.triggerPulseBeep(vit.displaySpo2);
          }
        }
      }

      const vitalsNow = evaluateScenarioAtTime(sc, currentTimeRef.current, evalOpts);
      audioEngine.update(vitalsNow, playing, dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const isWatch = Boolean(MONITOR_THEMES[set.themeId].isWatch);
        const expectedW = isWatch ? 1080 : set.aspectRatio === '4:3' ? 1280 : 1920;
        const expectedH = isWatch ? 1080 : set.aspectRatio === '4:3' ? 960 : 1080;
        if (canvas.width !== expectedW || canvas.height !== expectedH) {
          canvas.width = expectedW;
          canvas.height = expectedH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          rendererRef.current.render(
            ctx,
            canvas.width,
            canvas.height,
            vitalsNow,
            set,
            audioPauseRef.current
          );
        }
      }

      // Sync React HUD / timeline scrubber at ~15 Hz to keep UI snappy with minimal re-renders
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.066) {
        uiSyncAccum = 0;
        onTimeUpdateRef.current(currentTimeRef.current, vitalsNow);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      audioEngine.stopContinuousSfx();
    };
  }, [audioEngine, canvasRef]);

  // Auto-hide cursor & exit pill after 2s of inactivity in Fullscreen mode
  useEffect(() => {
    if (!isFullscreen) {
      setFsHudVisible(true);
      if (fsTimerRef.current) window.clearTimeout(fsTimerRef.current);
      return;
    }

    const showAndScheduleHide = () => {
      setFsHudVisible(true);
      if (fsTimerRef.current) window.clearTimeout(fsTimerRef.current);
      fsTimerRef.current = window.setTimeout(() => {
        setFsHudVisible(false);
      }, 2000);
    };

    showAndScheduleHide();
    window.addEventListener('mousemove', showAndScheduleHide);
    window.addEventListener('keydown', showAndScheduleHide);
    return () => {
      window.removeEventListener('mousemove', showAndScheduleHide);
      window.removeEventListener('keydown', showAndScheduleHide);
      if (fsTimerRef.current) window.clearTimeout(fsTimerRef.current);
    };
  }, [isFullscreen]);

  const formatRec = (s: number) => {
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(Math.floor(s % 60)).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const isWatchTheme = Boolean(MONITOR_THEMES[settings.themeId].isWatch);
  const initialW = isWatchTheme ? 1080 : settings.aspectRatio === '4:3' ? 1280 : 1920;
  const initialH = isWatchTheme ? 1080 : settings.aspectRatio === '4:3' ? 960 : 1080;

  return (
    <div
      ref={viewportContainerRef}
      className={`monitor-viewport ${isFullscreen ? 'is-fullscreen' : ''} ${
        isFullscreen && !fsHudVisible ? 'hide-cursor' : ''
      }`}
    >
      <div
        className={`canvas-frame ${
          isWatchTheme
            ? 'ratio-1-1'
            : settings.aspectRatio === '4:3'
              ? 'ratio-4-3'
              : 'ratio-16-9'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={initialW}
          height={initialH}
          className="monitor-canvas"
        />

        {/* Recording badge stays outside the canvas pixels (never baked into video) */}
        {isRecording && !isFullscreen && (
          <div className="rec-overlay-badge">
            <Radio size={14} className="rec-dot" />
            <span>
              {recordingMode === 'auto'
                ? t.viewport.autoRecording
                : t.viewport.recShort}{' '}
              {formatRec(recordingElapsedSec)} · {recordingFormatLabel}
            </span>
          </div>
        )}

        {/* Browser Autoplay unlock prompt (outside canvas pixels, hidden on first interaction) */}
        {!audioUnlocked &&
          !audioSettings.masterMuted &&
          isPlaying &&
          !isRecording &&
          !isFullscreen && (
            <button
              type="button"
              className="audio-unlock-badge"
              onClick={onUnlockAudio}
              title={t.viewport.unlockAudioTooltip}
            >
              <Volume2 size={14} />
              <span>{t.viewport.unlockAudioLabel}</span>
            </button>
          )}
      </div>

      {/* Fullscreen floating mini controls (auto-hides after 2s idle) */}
      {isFullscreen && fsHudVisible && (
        <div className="fs-floating-controls">
          <button
            type="button"
            className="btn-ghost"
            onClick={onTogglePlay}
            title={t.viewport.playPauseTitle}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{isPlaying ? t.viewport.pause : t.viewport.play}</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={onExitFullscreen}
            title={t.viewport.exitFullscreenTitle}
          >
            <Minimize2 size={15} />
            <span>{t.viewport.exitFullscreen}</span>
          </button>
        </div>
      )}
    </div>
  );
};
