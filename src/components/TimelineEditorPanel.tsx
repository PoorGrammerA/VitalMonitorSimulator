import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CopyPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AbpDamping,
  DiscreteEvent,
  DiscreteEventType,
  EcgRhythm,
  Etco2Pattern,
  RHYTHM_CATALOG,
  RespPattern,
  Scenario,
  ScenarioStage,
  resolveEtco2Pattern,
} from '../types/vital';
import { getEventLabel, getRhythmLabel, useI18n } from '../i18n';

interface TimelineEditorPanelProps {
  scenario: Scenario;
  activeStageIndex: number;
  onUpdateScenario: (updated: Scenario) => void;
  onJumpToStage: (stageIndex: number) => void;
}

const RHYTHM_KEYS = Object.keys(RHYTHM_CATALOG) as EcgRhythm[];

export const TimelineEditorPanel: React.FC<TimelineEditorPanelProps> = ({
  scenario,
  activeStageIndex,
  onUpdateScenario,
  onJumpToStage,
}) => {
  const { locale, t } = useI18n();
  const [selectedIdx, setSelectedIdx] = useState<number>(activeStageIndex);
  const safeIdx = Math.min(selectedIdx, scenario.stages.length - 1);
  const stage = scenario.stages[safeIdx];

  const updateStage = (patch: Partial<ScenarioStage>) => {
    const nextStages = scenario.stages.map((s, idx) =>
      idx === safeIdx ? { ...s, ...patch } : s
    );
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
  };

  const updateVitals = (patch: Partial<ScenarioStage['vitals']>) => {
    const nextVitals = { ...stage.vitals, ...patch };
    // Auto-sync pulseless & realistic defaults when rhythm changes
    if (patch.rhythm) {
      const info = RHYTHM_CATALOG[patch.rhythm];
      nextVitals.pulseless = info.pulseless;
      if (
        patch.rhythm === 'VFIB' ||
        patch.rhythm === 'FINE_VFIB' ||
        patch.rhythm === 'ASYSTOLE'
      ) {
        nextVitals.hr = 0;
        nextVitals.abpSys = 18;
        nextVitals.abpDia = 12;
        nextVitals.perfusionIndex = 0;
      } else if (patch.rhythm === 'TORSADES') {
        nextVitals.hr = info.defaultHr;
        nextVitals.abpSys = 18;
        nextVitals.abpDia = 14;
        nextVitals.perfusionIndex = 0;
      } else if (patch.rhythm === 'PEA' || patch.rhythm === 'AGONAL') {
        nextVitals.hr = info.defaultHr;
        nextVitals.abpSys = 18;
        nextVitals.abpDia = 14;
        nextVitals.perfusionIndex = 0;
      } else {
        if (nextVitals.hr === 0) nextVitals.hr = info.defaultHr;
        if (nextVitals.abpSys < 40) {
          nextVitals.abpSys = 110;
          nextVitals.abpDia = 70;
          nextVitals.perfusionIndex = 0.75;
        }
      }
      if (patch.rhythm === 'STEMI' && nextVitals.stElevation < 0.3) {
        nextVitals.stElevation = 0.4;
      } else if (patch.rhythm === 'PACED' && (nextVitals.hr < 50 || nextVitals.hr > 130)) {
        nextVitals.hr = info.defaultHr;
      } else if (
        (patch.rhythm === 'HYPERKALEMIA' ||
          patch.rhythm === 'AV_BLOCK_2_M1' ||
          patch.rhythm === 'AV_BLOCK_2_M2') &&
        nextVitals.hr > 110
      ) {
        nextVitals.hr = info.defaultHr;
      } else if (
        (patch.rhythm === 'AFLUTTER' || patch.rhythm === 'ELECTRICAL_ALTERNANS') &&
        nextVitals.hr < 100
      ) {
        nextVitals.hr = info.defaultHr;
      }
    }
    updateStage({ vitals: nextVitals });
  };

  const updateArtifacts = (patch: Partial<ScenarioStage['artifacts']>) => {
    updateStage({ artifacts: { ...stage.artifacts, ...patch } });
  };

  const handleAddStage = () => {
    const newStage: ScenarioStage = {
      id: `stage-${Date.now()}`,
      title: t.editor.newStageTitle(scenario.stages.length + 1),
      durationSec: 12,
      transitionSec: 2,
      vitals: { ...stage.vitals },
      artifacts: { ...stage.artifacts },
      events: [],
      clinicalNote: t.editor.newStageNote,
    };
    const nextStages = [...scenario.stages, newStage];
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
    setSelectedIdx(nextStages.length - 1);
  };

  const handleDuplicateStage = () => {
    const copy: ScenarioStage = {
      ...stage,
      id: `stage-${Date.now()}`,
      title: `${stage.title} ${t.editor.copyStageSuffix}`,
      vitals: { ...stage.vitals },
      artifacts: { ...stage.artifacts },
      events: stage.events.map((e, i) => ({ ...e, id: `ev-${Date.now()}-${i}` })),
    };
    const nextStages = [...scenario.stages];
    nextStages.splice(safeIdx + 1, 0, copy);
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
    setSelectedIdx(safeIdx + 1);
  };

  const handleDeleteStage = () => {
    if (scenario.stages.length <= 1) return;
    const nextStages = scenario.stages.filter((_, idx) => idx !== safeIdx);
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
    setSelectedIdx(Math.max(0, safeIdx - 1));
  };

  const handleMoveStage = (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= scenario.stages.length) return;
    const nextStages = [...scenario.stages];
    const [moved] = nextStages.splice(safeIdx, 1);
    nextStages.splice(target, 0, moved);
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
    setSelectedIdx(target);
  };

  const handleAddEvent = (type: DiscreteEventType) => {
    const defaults: Record<DiscreteEventType, { labelKo: string; labelEn: string; energyJ?: number }> = {
      DEFIB_CHARGE: { labelKo: '제세동기 200J 충전', labelEn: 'CHARGING 200J', energyJ: 200 },
      DEFIB_SHOCK: { labelKo: '제세동 200J 쇼크', labelEn: 'SHOCK 200J', energyJ: 200 },
      NIBP_MEASURE: { labelKo: 'NIBP 혈압 측정', labelEn: 'NIBP MEASURE' },
      MEDICATION: { labelKo: '에피네프린 1mg IV', labelEn: 'EPINEPHRINE 1mg IV' },
      OXYGEN: { labelKo: '고유량 산소 마스크 투여', labelEn: 'HIGH-FLOW O2 MASK' },
      INTUBATION: { labelKo: '기관내삽관 시행', labelEn: 'ENDOTRACHEAL INTUBATION' },
    };
    const def = defaults[type];
    const ev: DiscreteEvent = {
      id: `ev-${Date.now()}`,
      type,
      offsetSec: Math.min(3, Math.max(1, Math.floor(stage.durationSec / 2))),
      energyJ: def.energyJ,
      labelKo: def.labelKo,
      labelEn: def.labelEn,
    };
    updateStage({ events: [...stage.events, ev] });
  };

  const handleRemoveEvent = (evId: string) => {
    updateStage({ events: stage.events.filter((e) => e.id !== evId) });
  };

  // Clinical realism warning inside manual editor!
  const hasShockEvent = stage.events.some((e) => e.type === 'DEFIB_SHOCK');
  const rhythmInfo = RHYTHM_CATALOG[stage.vitals.rhythm];
  const nonShockableWarning =
    hasShockEvent &&
    (stage.vitals.rhythm === 'ASYSTOLE' ||
      stage.vitals.rhythm === 'PEA' ||
      stage.vitals.rhythm === 'AGONAL');
  const arrestBpWarning =
    Boolean(stage.vitals.pulseless ?? rhythmInfo.pulseless) &&
    !stage.artifacts.cprActive &&
    stage.vitals.abpSys > 50;

  return (
    <div className="panel-stack editor-panel">
      {/* Stage Strip Selector */}
      <div className="card-box">
        <div className="card-head-row">
          <span className="section-mini-title">
            {t.editor.stagesListTitle(scenario.stages.length)}
          </span>
          <button
            type="button"
            className="btn-primary btn-xs"
            onClick={handleAddStage}
          >
            <Plus size={13} /> {t.editor.addStageBtn}
          </button>
        </div>

        <div className="stage-pill-list">
          {scenario.stages.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`stage-select-pill ${idx === safeIdx ? 'selected' : ''} ${
                idx === activeStageIndex ? 'playing' : ''
              }`}
              onClick={() => {
                setSelectedIdx(idx);
                onJumpToStage(idx);
              }}
            >
              <span className="idx">{idx + 1}</span>
              <span className="name">{s.title}</span>
              <span className="dur">{s.durationSec}s</span>
            </button>
          ))}
        </div>
      </div>

      {/* Clinical Consistency Warnings */}
      {nonShockableWarning && (
        <div className="medical-advisory-box">
          <div className="advisory-head">
            <AlertTriangle size={14} /> {t.editor.nonShockableHead}
          </div>
          <p>
            {t.editor.nonShockableBodyBefore}
            <strong>{getRhythmLabel(stage.vitals.rhythm, locale)}</strong>
            {t.editor.nonShockableBodyMid1}
            <strong>{t.editor.nonShockableVfib}</strong>
            {t.editor.nonShockableOr}
            <strong>{t.editor.nonShockableVtach}</strong>
            {t.editor.nonShockableBodyEnd}
          </p>
        </div>
      )}

      {arrestBpWarning && (
        <div className="medical-advisory-box">
          <div className="advisory-head">
            <AlertTriangle size={14} /> {t.editor.arrestBpHead}
          </div>
          <p>{t.editor.arrestBpBody}</p>
        </div>
      )}

      {/* Selected Stage Editor Form */}
      {stage && (
        <div className="card-box editor-form">
          <div className="card-head-row">
            <strong>{t.editor.editingStageTitle(safeIdx + 1)}</strong>
            <div className="mini-btn-row">
              <button
                type="button"
                className="btn-icon-inline"
                onClick={() => handleMoveStage(-1)}
                disabled={safeIdx === 0}
                title={t.editor.moveUpTitle}
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline"
                onClick={() => handleMoveStage(1)}
                disabled={safeIdx === scenario.stages.length - 1}
                title={t.editor.moveDownTitle}
              >
                <ArrowDown size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline"
                onClick={handleDuplicateStage}
                title={t.editor.duplicateStageTitle}
              >
                <CopyPlus size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline danger"
                onClick={handleDeleteStage}
                disabled={scenario.stages.length <= 1}
                title={t.editor.deleteStageTitle}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <label className="field-label">
            <span>{t.editor.stageTitleLabel}</span>
            <input
              type="text"
              value={stage.title}
              onChange={(e) => updateStage({ title: e.target.value })}
            />
          </label>

          <div className="form-two-col">
            <label className="field-label">
              <span>{t.editor.durationLabel}</span>
              <input
                type="number"
                min={2}
                max={180}
                value={stage.durationSec}
                onChange={(e) =>
                  updateStage({ durationSec: Math.max(2, Number(e.target.value)) })
                }
              />
            </label>
            <label className="field-label">
              <span>{t.editor.transitionLabel}</span>
              <input
                type="number"
                min={0.2}
                max={30}
                step={0.5}
                value={stage.transitionSec}
                onChange={(e) =>
                  updateStage({
                    transitionSec: Math.max(0.2, Number(e.target.value)),
                  })
                }
              />
            </label>
          </div>

          <label className="field-label">
            <span>{t.editor.rhythmLabel}</span>
            <select
              value={stage.vitals.rhythm}
              onChange={(e) =>
                updateVitals({ rhythm: e.target.value as EcgRhythm })
              }
            >
              {RHYTHM_KEYS.map((rk) => {
                const ri = RHYTHM_CATALOG[rk];
                return (
                  <option key={rk} value={rk}>
                    {getRhythmLabel(rk, locale)} ({ri.shortLabel})
                    {ri.shockable ? t.editor.shockableTag : ''}
                  </option>
                );
              })}
            </select>
          </label>

          {/* Numeric Vitals Grid */}
          <div className="vitals-num-grid">
            <label className="field-label">
              <span>{t.editor.hrLabel}</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.hr}
                onChange={(e) => updateVitals({ hr: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.spo2Label}</span>
              <input
                type="number"
                min={0}
                max={100}
                value={stage.vitals.spo2}
                onChange={(e) => updateVitals({ spo2: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.abpSysLabel}</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.abpSys}
                onChange={(e) => updateVitals({ abpSys: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.abpDiaLabel}</span>
              <input
                type="number"
                min={0}
                max={160}
                value={stage.vitals.abpDia}
                onChange={(e) => updateVitals({ abpDia: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.nibpSysLabel}</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.nibpSys}
                onChange={(e) => updateVitals({ nibpSys: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.nibpDiaLabel}</span>
              <input
                type="number"
                min={0}
                max={160}
                value={stage.vitals.nibpDia}
                onChange={(e) => updateVitals({ nibpDia: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.rrLabel}</span>
              <input
                type="number"
                min={0}
                max={90}
                value={stage.vitals.rr}
                onChange={(e) => updateVitals({ rr: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.etco2Label}</span>
              <input
                type="number"
                min={0}
                max={90}
                value={stage.vitals.etco2}
                onChange={(e) => updateVitals({ etco2: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t.editor.tempLabel}</span>
              <input
                type="number"
                min={32}
                max={42}
                step={0.1}
                value={stage.vitals.temp}
                onChange={(e) => updateVitals({ temp: Number(e.target.value) })}
              />
            </label>
          </div>

          <label className="field-label">
            <span>
              {t.editor.perfusionLabel(
                Math.round(stage.vitals.perfusionIndex * 100)
              )}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={stage.vitals.perfusionIndex}
              onChange={(e) =>
                updateVitals({ perfusionIndex: Number(e.target.value) })
              }
            />
          </label>

          {/* Artifacts & Special Conditions */}
          <div className="editor-subbox">
            <span className="subbox-title">{t.editor.artifactsTitle}</span>
            <div className="checkbox-wrap-grid">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.cprActive}
                  onChange={(e) =>
                    updateArtifacts({ cprActive: e.target.checked })
                  }
                />
                <span>{t.editor.cprArtifactLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(
                    stage.vitals.pulseless ?? rhythmInfo.pulseless
                  )}
                  onChange={(e) =>
                    updateVitals({ pulseless: e.target.checked })
                  }
                />
                <span>{t.editor.pulselessLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.ecgLeadOff}
                  onChange={(e) =>
                    updateArtifacts({ ecgLeadOff: e.target.checked })
                  }
                />
                <span>{t.editor.ecgLeadOffLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.spo2SensorOff}
                  onChange={(e) =>
                    updateArtifacts({ spo2SensorOff: e.target.checked })
                  }
                />
                <span>{t.editor.spo2SensorOffLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(stage.artifacts.pvcActive)}
                  onChange={(e) =>
                    updateArtifacts({ pvcActive: e.target.checked })
                  }
                />
                <span>{t.editor.pvcArtifactLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(stage.artifacts.pulsusParadoxus)}
                  onChange={(e) =>
                    updateArtifacts({ pulsusParadoxus: e.target.checked })
                  }
                />
                <span>{t.editor.pulsusParadoxusLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(stage.artifacts.seizureTremor)}
                  onChange={(e) =>
                    updateArtifacts({ seizureTremor: e.target.checked })
                  }
                />
                <span>{t.editor.seizureTremorLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(stage.artifacts.pacingNoCapture)}
                  onChange={(e) =>
                    updateArtifacts({ pacingNoCapture: e.target.checked })
                  }
                />
                <span>{t.editor.pacingNoCaptureLabel}</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(stage.artifacts.syncCardioversion)}
                  onChange={(e) =>
                    updateArtifacts({ syncCardioversion: e.target.checked })
                  }
                />
                <span>{t.editor.syncCardioversionLabel}</span>
              </label>
            </div>

            <div className="form-two-col" style={{ marginTop: 8 }}>
              <label className="field-label">
                <span>{t.editor.etco2PatternLabel}</span>
                <select
                  value={resolveEtco2Pattern(stage.artifacts)}
                  onChange={(e) => {
                    const pat = e.target.value as Etco2Pattern;
                    updateArtifacts({
                      etco2Pattern: pat,
                      etco2SharkFin: pat === 'shark_fin',
                    });
                  }}
                >
                  <option value="normal">{t.editor.etco2PatternNormal}</option>
                  <option value="shark_fin">{t.editor.etco2PatternSharkFin}</option>
                  <option value="esophageal">{t.editor.etco2PatternEsophageal}</option>
                  <option value="rosc_surge">{t.editor.etco2PatternRoscSurge}</option>
                </select>
              </label>
              <label className="field-label">
                <span>{t.editor.respPatternLabel}</span>
                <select
                  value={stage.artifacts.respPattern ?? 'normal'}
                  onChange={(e) =>
                    updateArtifacts({
                      respPattern: e.target.value as RespPattern,
                    })
                  }
                >
                  <option value="normal">{t.editor.respPatternNormal}</option>
                  <option value="cheyne_stokes">{t.editor.respPatternCheyneStokes}</option>
                  <option value="kussmaul">{t.editor.respPatternKussmaul}</option>
                  <option value="agonal_gasp">{t.editor.respPatternAgonalGasp}</option>
                </select>
              </label>
            </div>

            <label className="field-label" style={{ marginTop: 6 }}>
              <span>{t.editor.abpDampingLabel}</span>
              <select
                value={stage.artifacts.abpDamping ?? 'normal'}
                onChange={(e) =>
                  updateArtifacts({
                    abpDamping: e.target.value as AbpDamping,
                  })
                }
              >
                <option value="normal">{t.editor.abpDampingNormal}</option>
                <option value="overdamped">{t.editor.abpDampingOverdamped}</option>
                <option value="underdamped">{t.editor.abpDampingUnderdamped}</option>
              </select>
            </label>
          </div>

          {/* Discrete Events inside Stage */}
          <div className="editor-subbox">
            <div className="card-head-row">
              <span className="subbox-title">{t.editor.eventsTitle}</span>
              <div className="mini-btn-row">
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('DEFIB_CHARGE')}
                >
                  {t.editor.addChargeBtn}
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('DEFIB_SHOCK')}
                >
                  {t.editor.addShockBtn}
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('NIBP_MEASURE')}
                >
                  {t.editor.addNibpBtn}
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('MEDICATION')}
                >
                  {t.editor.addMedBtn}
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('OXYGEN')}
                >
                  {t.editor.addO2Btn}
                </button>
              </div>
            </div>

            {stage.events.length === 0 ? (
              <div className="muted-xs">{t.editor.noEventsText}</div>
            ) : (
              <div className="event-edit-list">
                {stage.events.map((ev) => (
                  <div key={ev.id} className="event-edit-row">
                    <input
                      type="number"
                      className="ev-sec-input"
                      min={0}
                      max={Math.max(0.5, stage.durationSec - 0.5)}
                      step={0.5}
                      value={ev.offsetSec}
                      onChange={(e) => {
                        const nextEvs = stage.events.map((item) =>
                          item.id === ev.id
                            ? { ...item, offsetSec: Number(e.target.value) }
                            : item
                        );
                        updateStage({ events: nextEvs });
                      }}
                      title={t.editor.eventOffsetTooltip}
                    />
                    <span className="muted-xs">{t.editor.secUnit}</span>
                    <input
                      type="text"
                      value={getEventLabel(ev, locale)}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        const nextEvs = stage.events.map((item) =>
                          item.id === ev.id
                            ? locale === 'en'
                              ? { ...item, labelEn: nextVal }
                              : { ...item, labelKo: nextVal }
                            : item
                        );
                        updateStage({ events: nextEvs });
                      }}
                    />
                    <button
                      type="button"
                      className="btn-icon-inline danger"
                      onClick={() => handleRemoveEvent(ev.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="field-label">
            <span>{t.editor.clinicalNoteLabel}</span>
            <textarea
              rows={2}
              value={stage.clinicalNote}
              onChange={(e) => updateStage({ clinicalNote: e.target.value })}
            />
          </label>

          <label className="field-label">
            <span>{t.editor.actorCueLabel}</span>
            <input
              type="text"
              value={stage.actorCue ?? ''}
              onChange={(e) => updateStage({ actorCue: e.target.value })}
              placeholder={t.editor.actorCuePlaceholder}
            />
          </label>
        </div>
      )}
    </div>
  );
};
