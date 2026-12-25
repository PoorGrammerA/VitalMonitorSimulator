import React, { useState } from 'react';
import {
  BellOff,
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
  resolveEtco2Pattern,
} from '../types/vital';
import { SOUND_PROFILE_LIST } from '../audio/monitorAudio';
import { getStageSpans } from '../engine/scenarioEvaluator';
import { formatPauseClock } from '../renderer/layouts/shared';
import {
  getEventLabel,
  getRhythmLabel,
  getSoundProfileDescription,
  getSoundProfileLabel,
  useI18n,
} from '../i18n';

interface TimelineControlsProps {
  scenario: Scenario;
  currentTimeSec: number;
  currentVitals: EvaluatedVitals;
  isPlaying: boolean;
  loop: boolean;
  audioSettings: AudioSettings;
  audioPauseRemainingSec: number;
  isRecording: boolean;
  recordingMode: 'auto' | 'manual' | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleLoop: () => void;
  onSeek: (sec: number) => void;
  onEnterFullscreen: () => void;
  onStartAutoRecord: () => void;
  onToggleManualRecord: () => void;
  onToggleAudioPause: () => void;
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
  audioPauseRemainingSec,
  isRecording,
  recordingMode,
  onTogglePlay,
  onRestart,
  onToggleLoop,
  onSeek,
  onEnterFullscreen,
  onStartAutoRecord,
  onToggleManualRecord,
  onToggleAudioPause,
  onUpdateAudio,
  onPreviewSound,
}) => {
  const { locale, t } = useI18n();
  const [mixerOpen, setMixerOpen] = useState(false);

  const totalSec = Math.max(1, getScenarioDuration(scenario));
  const spans = getStageSpans(scenario);
  const progressPct = Math.min(100, Math.max(0, (currentTimeSec / totalSec) * 100));
  const activeSoundProfileMeta = SOUND_PROFILE_LIST.find(
    (p) => p.id === audioSettings.soundProfile
  );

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
              {getRhythmLabel(currentVitals.rhythm, locale)}
            </span>
            {currentVitals.artifacts.cprActive && (
              <span className="studio-cue-chip warn">
                {t.timeline.cprCue(currentVitals.artifacts.cprRate)}
              </span>
            )}
            {resolveEtco2Pattern(currentVitals.artifacts) === 'shark_fin' && (
              <span className="studio-cue-chip warn">
                {t.timeline.sharkFinCue}
              </span>
            )}
            {resolveEtco2Pattern(currentVitals.artifacts) === 'esophageal' && (
              <span className="studio-cue-chip shock">
                {t.timeline.esophagealCue}
              </span>
            )}
            {resolveEtco2Pattern(currentVitals.artifacts) === 'rosc_surge' && (
              <span className="studio-cue-chip info">
                {t.timeline.roscSurgeCue}
              </span>
            )}
            {currentVitals.artifacts.respPattern === 'cheyne_stokes' && (
              <span className="studio-cue-chip warn">
                {t.timeline.cheyneStokesCue}
              </span>
            )}
            {currentVitals.artifacts.respPattern === 'kussmaul' && (
              <span className="studio-cue-chip warn">
                {t.timeline.kussmaulCue}
              </span>
            )}
            {currentVitals.artifacts.respPattern === 'agonal_gasp' && (
              <span className="studio-cue-chip shock">
                {t.timeline.agonalGaspCue}
              </span>
            )}
            {currentVitals.artifacts.abpDamping === 'overdamped' && (
              <span className="studio-cue-chip info">
                {t.timeline.overdampedCue}
              </span>
            )}
            {currentVitals.artifacts.abpDamping === 'underdamped' && (
              <span className="studio-cue-chip info">
                {t.timeline.underdampedCue}
              </span>
            )}
            {(currentVitals.artifacts.pulsusParadoxus ||
              currentVitals.rhythm === 'ELECTRICAL_ALTERNANS') && (
              <span className="studio-cue-chip warn">
                {t.timeline.pulsusParadoxusCue}
              </span>
            )}
            {currentVitals.artifacts.seizureTremor && (
              <span className="studio-cue-chip warn">
                {t.timeline.seizureTremorCue}
              </span>
            )}
            {currentVitals.artifacts.pacingNoCapture && (
              <span className="studio-cue-chip shock">
                {t.timeline.pacingNoCaptureCue}
              </span>
            )}
            {currentVitals.artifacts.syncCardioversion && (
              <span className="studio-cue-chip charge">
                {t.timeline.syncModeCue}
              </span>
            )}
            {currentVitals.artifacts.pvcActive &&
              currentVitals.rhythm !== 'PVC' && (
                <span className="studio-cue-chip info">
                  {t.timeline.pvcCue}
                </span>
              )}
            {currentVitals.chargingProgress !== null && (
              <span className="studio-cue-chip charge">
                {t.timeline.chargingCue(
                  Math.round(currentVitals.chargingProgress * 100)
                )}
              </span>
            )}
            {currentVitals.shockElapsedSec !== null &&
              currentVitals.shockElapsedSec < 2.2 && (
                <span className="studio-cue-chip shock">
                  {t.timeline.shockCue(currentVitals.shockEnergyJ ?? 200)}
                </span>
              )}
            {currentVitals.chargingProgress === null &&
              (currentVitals.shockElapsedSec === null ||
                currentVitals.shockElapsedSec >= 2.2) &&
              currentVitals.activeEventBanner && (
                <span className="studio-cue-chip info">
                  {getEventLabel(currentVitals.activeEventBanner, locale)}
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
          aria-label={t.timeline.timelineAria}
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
                  title={t.timeline.stageTooltip(
                    sp.index + 1,
                    sp.stage.title,
                    sp.stage.durationSec
                  )}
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
                  ? `⚡${ev.energyJ ?? 200}J`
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
                  title={`${formatTime(sp.startSec + ev.offsetSec)} · ${getEventLabel(ev, locale)}`}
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
            title={t.timeline.playPauseTitle}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            <span>{isPlaying ? t.timeline.pause : t.timeline.play}</span>
          </button>

          <button
            type="button"
            className="btn-secondary icon-only"
            onClick={onRestart}
            title={t.timeline.restartTitle}
          >
            <RotateCcw size={15} />
          </button>

          <button
            type="button"
            className={`btn-secondary icon-only ${loop ? 'is-active' : ''}`}
            onClick={onToggleLoop}
            title={t.timeline.loopTitle}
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
              title={t.timeline.audioTitle}
            >
              {audioSettings.masterMuted ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}
              <span>{t.timeline.audioLabel}</span>
            </button>

            {mixerOpen && (
              <div className="audio-mixer-popover">
                <div className="mixer-header">
                  <span>{t.timeline.mixerHeader}</span>
                  <button
                    type="button"
                    className="btn-text-xs"
                    onClick={() =>
                      onUpdateAudio({ masterMuted: !audioSettings.masterMuted })
                    }
                  >
                    {audioSettings.masterMuted
                      ? t.timeline.unmuteAll
                      : t.timeline.muteAll}
                  </button>
                </div>

                {/* Manufacturer Sound Profile Selector */}
                <div className="mixer-profile-box">
                  <label className="field-label">
                    <span>{t.timeline.soundProfileLabel}</span>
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
                          {getSoundProfileLabel(sp, locale)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mixer-profile-desc">
                    {activeSoundProfileMeta
                      ? getSoundProfileDescription(activeSoundProfileMeta, locale)
                      : ''}
                  </div>
                  <div className="mixer-preview-row">
                    <span className="muted-xs">{t.timeline.previewLabel}</span>
                    <div className="mixer-preview-btns">
                      <button
                        type="button"
                        className="mixer-preview-btn"
                        onClick={() => onPreviewSound('pulse')}
                      >
                        {t.timeline.previewPulse}
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn low"
                        onClick={() => onPreviewSound('low')}
                      >
                        {t.timeline.previewLow}
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn med"
                        onClick={() => onPreviewSound('medium')}
                      >
                        {t.timeline.previewMed}
                      </button>
                      <button
                        type="button"
                        className="mixer-preview-btn high"
                        onClick={() => onPreviewSound('high')}
                      >
                        {t.timeline.previewHigh}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="mixer-row">
                  <span>{t.timeline.masterVol}</span>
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
                    {t.timeline.pulseVol}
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
                    {t.timeline.alarmVol}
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
                    {t.timeline.sfxVol}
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
                  <span>{t.timeline.asystoleFlatlineLabel}</span>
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
                  <span>{t.timeline.includeAudioRecLabel}</span>
                </label>
              </div>
            )}
          </div>

          {/* 2-Min IEC Audio Pause (Silences alarm bursts while keeping visual alarms & pulse tone) */}
          <button
            type="button"
            className={`btn-secondary icon-btn audio-pause-btn ${
              audioPauseRemainingSec > 0 ? 'is-paused' : ''
            }`}
            onClick={onToggleAudioPause}
            title={
              audioPauseRemainingSec > 0
                ? t.timeline.audioPauseResumeTitle
                : t.timeline.audioPauseTitle
            }
          >
            <BellOff size={15} />
            <span>
              {audioPauseRemainingSec > 0
                ? formatPauseClock(audioPauseRemainingSec)
                : t.timeline.audioPauseLabel}
            </span>
          </button>
        </div>

        {/* Right: Recording & Fullscreen */}
        <div className="transport-group">
          {!isRecording ? (
            <>
              <button
                type="button"
                className="btn-record-auto icon-btn"
                onClick={onStartAutoRecord}
                title={t.timeline.autoRecTitle}
              >
                <Clapperboard size={15} />
                <span>{t.timeline.autoRecLabel}</span>
              </button>
              <button
                type="button"
                className="btn-secondary icon-btn"
                onClick={onToggleManualRecord}
                title={t.timeline.manualRecTitle}
              >
                <Video size={15} />
                <span>{t.timeline.manualRecLabel}</span>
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
                {recordingMode === 'auto'
                  ? t.timeline.stopAutoRecLabel
                  : t.timeline.stopManualRecLabel}
              </span>
            </button>
          )}

          <button
            type="button"
            className="btn-secondary icon-btn"
            onClick={onEnterFullscreen}
            title={t.timeline.fullscreenTitle}
          >
            <Maximize2 size={15} />
            <span>{t.timeline.fullscreenLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
