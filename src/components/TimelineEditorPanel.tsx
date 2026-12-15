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
  DiscreteEvent,
  DiscreteEventType,
  EcgRhythm,
  RHYTHM_CATALOG,
  Scenario,
  ScenarioStage,
} from '../types/vital';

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
      if (patch.rhythm === 'VFIB' || patch.rhythm === 'ASYSTOLE') {
        nextVitals.hr = 0;
        nextVitals.abpSys = 18;
        nextVitals.abpDia = 12;
        nextVitals.perfusionIndex = 0;
      } else if (patch.rhythm === 'PEA') {
        nextVitals.hr = 52;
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
      title: `새 구간 ${scenario.stages.length + 1}`,
      durationSec: 12,
      transitionSec: 2,
      vitals: { ...stage.vitals },
      artifacts: { ...stage.artifacts },
      events: [],
      clinicalNote: '구간 해설을 입력하세요.',
    };
    const nextStages = [...scenario.stages, newStage];
    onUpdateScenario({ ...scenario, stages: nextStages, createdBy: 'custom' });
    setSelectedIdx(nextStages.length - 1);
  };

  const handleDuplicateStage = () => {
    const copy: ScenarioStage = {
      ...stage,
      id: `stage-${Date.now()}`,
      title: `${stage.title} (복사)`,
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
    (stage.vitals.rhythm === 'ASYSTOLE' || stage.vitals.rhythm === 'PEA');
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
            구간 목록 ({scenario.stages.length}개)
          </span>
          <button
            type="button"
            className="btn-primary btn-xs"
            onClick={handleAddStage}
          >
            <Plus size={13} /> 구간 추가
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
            <AlertTriangle size={14} /> 의학 고증 경고: 제세동 비적응증 리듬
          </div>
          <p>
            현재 리듬(<strong>{rhythmInfo.nameKo}</strong>)은 제세동기 적응증이
            아닙니다. 제세동 장면을 고증하려면 리듬을{' '}
            <strong>심실세동(V-Fib)</strong> 또는{' '}
            <strong>무맥성 심실빈맥(V-Tach)</strong>으로 변경하세요.
          </p>
        </div>
      )}

      {arrestBpWarning && (
        <div className="medical-advisory-box">
          <div className="advisory-head">
            <AlertTriangle size={14} /> 의학 고증 경고: 심정지 중 높은 혈압
          </div>
          <p>
            심정지(무맥성) 상태에서 CPR을 하지 않으면 동맥압이 20 mmHg 이하로
            떨어집니다. CPR 압박을 켜거나 동맥압을 낮추는 것을 권장합니다.
          </p>
        </div>
      )}

      {/* Selected Stage Editor Form */}
      {stage && (
        <div className="card-box editor-form">
          <div className="card-head-row">
            <strong>
              구간 {safeIdx + 1} 편집
            </strong>
            <div className="mini-btn-row">
              <button
                type="button"
                className="btn-icon-inline"
                onClick={() => handleMoveStage(-1)}
                disabled={safeIdx === 0}
                title="앞으로 이동"
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline"
                onClick={() => handleMoveStage(1)}
                disabled={safeIdx === scenario.stages.length - 1}
                title="뒤로 이동"
              >
                <ArrowDown size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline"
                onClick={handleDuplicateStage}
                title="구간 복제"
              >
                <CopyPlus size={13} />
              </button>
              <button
                type="button"
                className="btn-icon-inline danger"
                onClick={handleDeleteStage}
                disabled={scenario.stages.length <= 1}
                title="구간 삭제"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <label className="field-label">
            <span>구간 제목</span>
            <input
              type="text"
              value={stage.title}
              onChange={(e) => updateStage({ title: e.target.value })}
            />
          </label>

          <div className="form-two-col">
            <label className="field-label">
              <span>유지 시간 (초)</span>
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
              <span>이전 구간 전환 시간 (초)</span>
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
            <span>심전도 리듬 (ECG Rhythm)</span>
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
                    {ri.nameKo} ({ri.shortLabel})
                    {ri.shockable ? ' ⚡제세동 대상' : ''}
                  </option>
                );
              })}
            </select>
          </label>

          {/* Numeric Vitals Grid */}
          <div className="vitals-num-grid">
            <label className="field-label">
              <span>HR (bpm)</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.hr}
                onChange={(e) => updateVitals({ hr: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>SpO₂ (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={stage.vitals.spo2}
                onChange={(e) => updateVitals({ spo2: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>ABP 수축기</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.abpSys}
                onChange={(e) => updateVitals({ abpSys: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>ABP 이완기</span>
              <input
                type="number"
                min={0}
                max={160}
                value={stage.vitals.abpDia}
                onChange={(e) => updateVitals({ abpDia: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>NIBP 수축기</span>
              <input
                type="number"
                min={0}
                max={250}
                value={stage.vitals.nibpSys}
                onChange={(e) => updateVitals({ nibpSys: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>NIBP 이완기</span>
              <input
                type="number"
                min={0}
                max={160}
                value={stage.vitals.nibpDia}
                onChange={(e) => updateVitals({ nibpDia: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>호흡수 (RR)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={stage.vitals.rr}
                onChange={(e) => updateVitals({ rr: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>EtCO₂ (mmHg)</span>
              <input
                type="number"
                min={0}
                max={90}
                value={stage.vitals.etco2}
                onChange={(e) => updateVitals({ etco2: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>체온 (°C)</span>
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
              말초 관류 지수 (Pleth 파형 크기:{' '}
              {Math.round(stage.vitals.perfusionIndex * 100)}%)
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
            <span className="subbox-title">처치 및 장비 아티팩트</span>
            <div className="checkbox-wrap-grid">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.cprActive}
                  onChange={(e) =>
                    updateArtifacts({ cprActive: e.target.checked })
                  }
                />
                <span>CPR 흉부압박 노이즈</span>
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
                <span>무맥성 (동맥압/맥파 소실)</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.ecgLeadOff}
                  onChange={(e) =>
                    updateArtifacts({ ecgLeadOff: e.target.checked })
                  }
                />
                <span>ECG 전극 탈락 (Lead Off)</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={stage.artifacts.spo2SensorOff}
                  onChange={(e) =>
                    updateArtifacts({ spo2SensorOff: e.target.checked })
                  }
                />
                <span>SpO₂ 센서 탈락</span>
              </label>
            </div>
          </div>

          {/* Discrete Events inside Stage */}
          <div className="editor-subbox">
            <div className="card-head-row">
              <span className="subbox-title">구간 내 처치 이벤트</span>
              <div className="mini-btn-row">
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('DEFIB_CHARGE')}
                >
                  +충전
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('DEFIB_SHOCK')}
                >
                  +쇼크
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('NIBP_MEASURE')}
                >
                  +혈압
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('MEDICATION')}
                >
                  +약물
                </button>
                <button
                  type="button"
                  className="btn-text-xs"
                  onClick={() => handleAddEvent('OXYGEN')}
                >
                  +산소
                </button>
              </div>
            </div>

            {stage.events.length === 0 ? (
              <div className="muted-xs">등록된 이벤트가 없습니다.</div>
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
                      title="구간 시작 후 발생 시각(초)"
                    />
                    <span className="muted-xs">초</span>
                    <input
                      type="text"
                      value={ev.labelKo}
                      onChange={(e) => {
                        const nextEvs = stage.events.map((item) =>
                          item.id === ev.id
                            ? { ...item, labelKo: e.target.value }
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
            <span>구간 해설 (큐시트 표시)</span>
            <textarea
              rows={2}
              value={stage.clinicalNote}
              onChange={(e) => updateStage({ clinicalNote: e.target.value })}
            />
          </label>

          <label className="field-label">
            <span>배우 / 연출 큐</span>
            <input
              type="text"
              value={stage.actorCue ?? ''}
              onChange={(e) => updateStage({ actorCue: e.target.value })}
              placeholder="예: 흉부압박 시작, 200줄 차지!"
            />
          </label>
        </div>
      )}
    </div>
  );
};
