import React, { useState } from 'react';
import {
  Clapperboard,
  Maximize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AudioSettings,
  EvaluatedVitals,
  RHYTHM_CATALOG,
  Scenario,
  SoundProfileId,
  getScenarioDuration,
} from '../types/vital';
import { SOUND_PROFILE_LIST } from '../audio/monitorAudio';
import { getStageSpans } from '../engine/scenarioEvaluator';

interface TimelineControlsProps {
  scenario: Scenario;
  currentTimeSec: number;
  currentVitals: EvaluatedVitals;
  isPlaying: boolean;
  loop: boolean;
  audioSettings: AudioSettings;
  isRecording: boolean;
  recordingMode: 'auto' | 'manual' | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleLoop: () => void;
  onSeek: (sec: number) => void;
  onEnterFullscreen: () => void;
  onStartAutoRecord: () => void;
  onToggleManualRecord: () => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onPreviewSound: (kind: 'pulse' | 'low' | 'medium' | 'high') => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const TimelineControls: React.FC<TimelineControlsProps> = ({
  scenario,
  currentTimeSec,
  currentVitals,
  isPlaying,
  loop,
  audioSettings,
  isRecording,
  recordingMode,
  onTogglePlay,
  onRestart,
  onToggleLoop,
  onSeek,
  onEnterFullscreen,
  onStartAutoRecord,
  onToggleManualRecord,
  onUpdateAudio,
  onPreviewSound,
}) => {
  const [mixerOpen, setMixerOpen] = useState(false);

  const totalSec = Math.max(1, getScenarioDuration(scenario));
  const spans = getStageSpans(scenario);
  const progressPct = Math.min(100, Math.max(0, (currentTimeSec / totalSec) * 100));

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(frac * totalSec);
  };

  return (
    <div className="timeline-dock">
      {/* Stage Timeline Scrubber */}
      <div className="timeline-scrubber-wrap">
        <div className="timeline-meta-row">
          <div className="timeline-stage-now">
            <span className="stage-index-pill">
              {currentVitals.stageIndex + 1}/{scenario.stages.length}
            </span>
            <span className="stage-title-text">{currentVitals.stage.title}</span>
            <span className="rhythm-chip">
              {RHYTHM_CATALOG[currentVitals.rhythm].nameKo}
            </span>
            {currentVitals.artifacts.cprActive && (
              <span className="studio-cue-chip warn">
                CPR 압박 ({currentVitals.artifacts.cprRate}/분)
              </span>
            )}
            {currentVitals.chargingProgress !== null && (
              <span className="studio-cue-chip charge">
                ⚡ 충전 중 {Math.round(currentVitals.chargingProgress * 100)}%
              </span>
            )}
            {currentVitals.shockElapsedSec !== null &&
              currentVitals.shockElapsedSec < 2.2 && (
                <span className="studio-cue-chip shock">
                  ⚡ 쇼크 전달 ({currentVitals.shockEnergyJ ?? 200}J)
                </span>
              )}
            {currentVitals.chargingProgress === null &&
              (currentVitals.shockElapsedSec === null ||
                currentVitals.shockElapsedSec >= 2.2) &&
              currentVitals.activeEventBanner && (
                <span className="studio-cue-chip info">
                  {currentVitals.activeEventBanner.labelKo}
                </span>
              )}
          </div>
          <div className="timeline-clock-readout">
            <span>{formatTime(currentTimeSec)}</span>
            <span className="muted"> / {formatTime(totalSec)}</span>
          </div>
        </div>

        <div
          className="timeline-track"
          onClick={handleTrackClick}
          role="slider"
          aria-label="시나리오 타임라인"
          aria-valuemin={0}
          aria-valuemax={totalSec}
          aria-valuenow={Math.round(currentTimeSec)}
          tabIndex={0}
        >
          {/* Stage segments */}
          <div className="timeline-segments">
            {spans.map((sp) => {
              const widthPct = ((sp.endSec - sp.startSec) / totalSec) * 100;
              const rInfo = RHYTHM_CATALOG[sp.stage.vitals.rhythm];
              const isDanger = rInfo.pulseless || rInfo.shockable;
              const isCpr = sp.stage.artifacts.cprActive;
              const isActive = sp.index === currentVitals.stageIndex;
              return (
                <div
                  key={sp.stage.id}
                  className={`timeline-seg ${isActive ? 'active' : ''} ${
                    isDanger ? 'danger' : isCpr ? 'warn' : ''
                  }`}
                  style={{ width: `${widthPct}%` }}
                  title={`${sp.index + 1}. ${sp.stage.title} (${sp.stage.durationSec}초)`}
                >
                  <span className="seg-label">{sp.stage.title}</span>
                </div>
              );
            })}
          </div>

          {/* Discrete event pins */}
          {spans.map((sp) =>
            sp.stage.events.map((ev) => {
              const leftPct = ((sp.startSec + ev.offsetSec) / totalSec) * 100;
              const badge =
                ev.type === 'DEFIB_SHOCK'
                  ? '⚡200J'
                  : ev.type === 'DEFIB_CHARGE'
                    ? 'CHG'
                    : ev.type === 'NIBP_MEASURE'
                      ? 'BP'
                      : ev.type === 'OXYGEN'
                        ? 'O₂'
                        : ev.type === 'INTUBATION'
                          ? 'ET'
                          : 'Rx';
              return (
                <span
                  key={ev.id}
                  className={`event-pin event-${ev.type.toLowerCase()}`}
                  style={{ left: `${leftPct}%` }}
                  title={`${formatTime(sp.startSec + ev.offsetSec)} · ${ev.labelKo}`}
                >
                  {badge}
                </span>
              );
            })
          )}

          {/* Playhead */}
          <div
            className="timeline-playhead"
            style={{ left: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Transport + Audio + Record + Fullscreen Bar */}
      <div className="transport-bar">
        <div className="transport-group">
          <button
            type="button"
            className="btn-primary icon-btn"
            onClick={onTogglePlay}
            title="재생 / 일시정지 (Space)"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            <span>{isPlaying ? '일시정지' : '재생'}</span>
          </button>

          <button
            type="button"
            className="btn-secondary icon-only"
            onClick={onRestart}
            title="처음(0초)으로"
          >
            <RotateCcw size={15} />
          </button>

          <button
            type="button"
            className={`btn-secondary icon-only ${loop ? 'is-active' : ''}`}
            onClick={onToggleLoop}
            title="반복 재생"
          >
            <Repeat size={15} />
          </button>

          {/* Audio Mute & Mixer Popover */}
          <div className="audio-mixer-anchor">
            <button
              type="button"
              className={`btn-secondary icon-btn ${
                audioSettings.masterMuted ? 'is-muted' : ''
              }`}
              onClick={() => setMixerOpen((v) => !v)}
              title="사운드 믹서"
            >
              {audioSettings.masterMuted ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}
              <span>오디오</span>
            </button>

            {mixerOpen && (
              <div className="audio-mixer-popover">
                <div className="mixer-header">
                  <span>장비 사운드 & 믹서 (Web Audio)</span>
                  <button
                    type="button"
                    className="btn-text-xs"
                    onClick={() =>
                      onUpdateAudio({ masterMuted: !audioSettings.masterMuted })
                    }
                  >
                    {audioSettings.masterMuted ? '음소거 해제' : '전체 음소거'}
                  </button>
                </div>

                {/* Manufacturer Sound Profile Selector */}
                <div className="mixer-profile-box">
                  <label className="field-label">
                    <span>장비 사운드 프로파일</span>
                    <select
                      value={audioSettings.soundProfile}
                      onChange={(e) =>
                        onUpdateAudio({
                          soundProfile: e.target.value as SoundProfileId,
                        })
                      }
                    >
                      {SOUND_PROFILE_LIST.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mixer-profile-desc">
                    {
                      SOUND_PROFILE_LIST.find(
                        (p) => p.id === audioSettings.soundProfile
                      )?.description
                    }
                  </div>
                  <div className="mixer-preview-row">
                    <span className="muted-xs">미리듣기</span>
                    <div className="mixer-preview-btns">
                      <button
                        type="button"
                        className="mixer-preview-btn"
                        onClick={() => onPreviewSound('pulse')}
                      >
                        맥박
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn low"
                        onClick={() => onPreviewSound('low')}
                      >
                        기술
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn med"
                        onClick={() => onPreviewSound('medium')}
                      >
                        주의
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn high"
                        onClick={() => onPreviewSound('high')}
                      >
                        긴급
                      </button>
                    </div>
                  </div>
                </div>

                <label className="mixer-row">
                  <span>마스터</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.masterVolume}
                    onChange={(e) =>
                      onUpdateAudio({
                        masterVolume: Number(e.target.value),
                        masterMuted: false,
                      })
                    }
                  />
                </label>

                <label className="mixer-row">
                  <span>
                    <input
                      type="checkbox"
                      checked={!audioSettings.pulseMuted}
                      onChange={(e) =>
                        onUpdateAudio({ pulseMuted: !e.target.checked })
                      }
                    />{' '}
                    SpO₂ 맥박음
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.pulseVolume}
                    onChange={(e) =>
                      onUpdateAudio({ pulseVolume: Number(e.target.value) })
                    }
                  />
                </label>

                <label className="mixer-row">
                  <span>
                    <input
                      type="checkbox"
                      checked={!audioSettings.alarmMuted}
                      onChange={(e) =>
                        onUpdateAudio({ alarmMuted: !e.target.checked })
                      }
                    />{' '}
                    장비 알람음
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.alarmVolume}
                    onChange={(e) =>
                      onUpdateAudio({ alarmVolume: Number(e.target.value) })
                    }
                  />
                </label>

                <label className="mixer-row">
                  <span>
                    <input
                      type="checkbox"
                      checked={!audioSettings.sfxMuted}
                      onChange={(e) =>
                        onUpdateAudio({ sfxMuted: !e.target.checked })
                      }
                    />{' '}
                    제세동·커프음
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.sfxVolume}
                    onChange={(e) =>
                      onUpdateAudio({ sfxVolume: Number(e.target.value) })
                    }
                  />
                </label>

                <label className="mixer-checkbox-row">
                  <input
                    type="checkbox"
                    checked={audioSettings.asystoleFlatlineTone}
                    onChange={(e) =>
                      onUpdateAudio({
                        asystoleFlatlineTone: e.target.checked,
                      })
                    }
                  />
                  <span>무수축 시 클래식 '삐—' 연속음 사용</span>
                </label>

                <label className="mixer-checkbox-row">
                  <input
                    type="checkbox"
                    checked={audioSettings.includeAudioInRecording}
                    onChange={(e) =>
                      onUpdateAudio({
                        includeAudioInRecording: e.target.checked,
                      })
                    }
                  />
                  <span>영상 파일 녹화 시 오디오 포함</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Right: Recording & Fullscreen */}
        <div className="transport-group">
          {!isRecording ? (
            <>
              <button
                type="button"
                className="btn-record-auto icon-btn"
                onClick={onStartAutoRecord}
                title="0초부터 시나리오 끝까지 자동으로 재생·녹화 후 저장"
              >
                <Clapperboard size={15} />
                <span>전체 자동 녹화</span>
              </button>
              <button
                type="button"
                className="btn-secondary icon-btn"
                onClick={onToggleManualRecord}
                title="현재 위치부터 수동 녹화 시작"
              >
                <Video size={15} />
                <span>수동 녹화</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-danger icon-btn"
              onClick={onToggleManualRecord}
            >
              <Square size={14} />
              <span>
                {recordingMode === 'auto' ? '자동 녹화 중단 및 저장' : '녹화 정지 및 저장'}
              </span>
            </button>
          )}

          <button
            type="button"
            className="btn-secondary icon-btn"
            onClick={onEnterFullscreen}
            title="모니터 화면만 전체화면으로 띄우기"
          >
            <Maximize2 size={15} />
            <span>전체화면</span>
          </button>
        </div>
      </div>
    </div>
  );
};
