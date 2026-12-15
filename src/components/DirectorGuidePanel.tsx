import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Clapperboard,
  Copy,
  Download,
  Pencil,
  Printer,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import {
  RHYTHM_CATALOG,
  Scenario,
  getScenarioDuration,
} from '../types/vital';
import { getStageSpans } from '../engine/scenarioEvaluator';

interface DirectorGuidePanelProps {
  scenario: Scenario;
  activeStageIndex: number;
  onJumpToTime: (sec: number) => void;
  onImportScenario: (scenario: Scenario) => void;
  onUpdateScenario: (updated: Scenario) => void;
  onOpenAiRevise: () => void;
}

function fmtSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DirectorGuidePanel: React.FC<DirectorGuidePanelProps> = ({
  scenario,
  activeStageIndex,
  onJumpToTime,
  onImportScenario,
  onUpdateScenario,
  onOpenAiRevise,
}) => {
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftCue, setDraftCue] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const spans = getStageSpans(scenario);
  const totalSec = getScenarioDuration(scenario);

  const startInlineEdit = (
    stageId: string,
    title: string,
    note: string,
    cue: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    setEditingStageId(stageId);
    setDraftTitle(title);
    setDraftNote(note);
    setDraftCue(cue);
  };

  const saveInlineEdit = (stageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStages = scenario.stages.map((st) =>
      st.id === stageId
        ? {
            ...st,
            title: draftTitle.trim() || st.title,
            clinicalNote: draftNote.trim(),
            actorCue: draftCue.trim() || undefined,
          }
        : st
    );
    onUpdateScenario({ ...scenario, stages: nextStages });
    setEditingStageId(null);
  };

  const buildPlainTextGuide = (): string => {
    const lines: string[] = [
      `[VitalStage 촬영용 바이탈 모니터 큐시트 & 의학 고증 가이드]`,
      `제목: ${scenario.title}`,
      `환자 설정: ${scenario.patientDefault.name} (${scenario.patientDefault.sex}/${scenario.patientDefault.age}세, ${scenario.patientDefault.room}) · ${scenario.patientDefault.diagnosis}`,
      `총 길이: ${fmtSec(totalSec)} (${scenario.stages.length}구간)`,
      '',
      '■ 시나리오 개요',
      scenario.synopsis,
      '',
      '■ 시간대별 타임라인 큐시트',
    ];

    spans.forEach((sp) => {
      const v = sp.stage.vitals;
      const rName = RHYTHM_CATALOG[v.rhythm].nameKo;
      lines.push(
        `[${fmtSec(sp.startSec)} ~ ${fmtSec(sp.endSec)}] ${sp.index + 1}. ${sp.stage.title} (${rName})`
      );
      lines.push(
        `  - 지표: HR ${v.hr} / SpO2 ${v.spo2}% / ABP ${v.abpSys}/${v.abpDia} / RR ${v.rr} / EtCO2 ${v.etco2}${
          sp.stage.artifacts.cprActive ? ' [CPR 압박 중]' : ''
        }${sp.stage.artifacts.ecgLeadOff ? ' [ECG 전극 탈락]' : ''}`
      );
      lines.push(`  - 해설: ${sp.stage.clinicalNote}`);
      if (sp.stage.actorCue) {
        lines.push(`  - 연출/배우 큐: ${sp.stage.actorCue}`);
      }
    });

    if (scenario.directorNotes.length > 0) {
      lines.push('', '■ 연출·배우 의학 고증 체크포인트');
      scenario.directorNotes.forEach((n, i) => lines.push(`${i + 1}. ${n}`));
    }

    if (scenario.glossary.length > 0) {
      lines.push('', '■ 등장 의학용어 해설');
      scenario.glossary.forEach((g) => {
        lines.push(`• ${g.term} [${g.category}]: ${g.summary}`);
        if (g.dramaTip) lines.push(`  → 촬영 팁: ${g.dramaTip}`);
      });
    }

    return lines.join('\n');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextGuide());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(scenario, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.id}.vitalstage.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Scenario;
        if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) {
          throw new Error('유효한 VitalStage 시나리오 JSON 파일이 아닙니다.');
        }
        onImportScenario({ ...parsed, id: `imported-${Date.now()}` });
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'JSON 파일 불러오기에 실패했습니다.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="panel-stack guide-panel">
      {/* Quick AI Audit + Export & Share Actions */}
      <div className="guide-actions-bar">
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={onOpenAiRevise}
          title="현재 시나리오를 AI(원하는 Gemini 모델)로 의학 고증 검수 또는 자연어 수정"
        >
          <Bot size={14} />
          <span>AI 검수·수정</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => void handleCopyText()}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? '복사됨!' : '복사'}</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => window.print()}
        >
          <Printer size={14} />
          <span>인쇄</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={handleExportJson}
        >
          <Download size={14} />
          <span>JSON</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          <span>열기</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
      </div>

      {importError && <div className="inline-error-box">{importError}</div>}

      {/* Synopsis Card */}
      <div className="card-box">
        <div className="guide-title-row">
          <span className="cat-badge">{scenario.category}</span>
          <span className="muted-sm">
            총 {fmtSec(totalSec)} · {scenario.stages.length}단계
          </span>
        </div>
        <h3 className="guide-scenario-title">{scenario.title}</h3>
        <p className="guide-synopsis">{scenario.synopsis}</p>
      </div>

      {/* Synced Timeline Cue Sheet */}
      <div className="guide-section">
        <div className="section-mini-title">
          <Clapperboard size={14} /> 재생 연동 타임라인 큐시트 (클릭 이동 · 우측 연필 아이콘으로 바로 수정)
        </div>
        <div className="cuesheet-list">
          {spans.map((sp) => {
            const isActive = sp.index === activeStageIndex;
            const isEditing = editingStageId === sp.stage.id;
            const v = sp.stage.vitals;
            const rInfo = RHYTHM_CATALOG[v.rhythm];
            return (
              <div
                key={sp.stage.id}
                className={`cue-card ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  if (!isEditing) onJumpToTime(sp.startSec);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
                    onJumpToTime(sp.startSec);
                  }
                }}
              >
                <div className="cue-top-row">
                  <span className="cue-time-badge">
                    {fmtSec(sp.startSec)} – {fmtSec(sp.endSec)}
                  </span>
                  <div className="cue-top-right">
                    <span
                      className={`cue-rhythm-tag ${
                        rInfo.pulseless || rInfo.shockable ? 'critical' : ''
                      }`}
                    >
                      {rInfo.nameKo} ({rInfo.shortLabel})
                    </span>
                    {!isEditing && (
                      <button
                        type="button"
                        className="btn-icon-inline"
                        title="이 구간 해설·대사 바로 수정"
                        onClick={(e) =>
                          startInlineEdit(
                            sp.stage.id,
                            sp.stage.title,
                            sp.stage.clinicalNote,
                            sp.stage.actorCue ?? '',
                            e
                          )
                        }
                      >
                        <Pencil size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div
                    className="cue-inline-editor"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label className="field-label">
                      <span>구간 제목</span>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                      />
                    </label>
                    <label className="field-label">
                      <span>구간 해설</span>
                      <textarea
                        rows={2}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                      />
                    </label>
                    <label className="field-label">
                      <span>연출 / 배우 큐</span>
                      <textarea
                        rows={2}
                        value={draftCue}
                        onChange={(e) => setDraftCue(e.target.value)}
                      />
                    </label>
                    <div className="cue-inline-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingStageId(null);
                        }}
                      >
                        <X size={12} /> 취소
                      </button>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={(e) => saveInlineEdit(sp.stage.id, e)}
                      >
                        <Check size={12} /> 저장
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="cue-stage-title">
                      {sp.index + 1}. {sp.stage.title}
                    </div>

                    <div className="cue-vitals-strip">
                      <span>HR {v.hr || '---'}</span>
                      <span>SpO₂ {v.spo2}%</span>
                      <span>
                        ABP {v.abpSys}/{v.abpDia}
                      </span>
                      <span>EtCO₂ {v.etco2}</span>
                      {sp.stage.artifacts.cprActive && (
                        <span className="pill-warn">CPR 압박</span>
                      )}
                      {sp.stage.artifacts.ecgLeadOff && (
                        <span className="pill-info">전극 탈락</span>
                      )}
                    </div>

                    <p className="cue-note">{sp.stage.clinicalNote}</p>

                    {sp.stage.actorCue && (
                      <div className="cue-actor-box">
                        <strong>연출/배우 큐:</strong> {sp.stage.actorCue}
                      </div>
                    )}

                    {sp.stage.events.length > 0 && (
                      <div className="cue-events-row">
                        {sp.stage.events.map((ev) => (
                          <span key={ev.id} className="cue-event-pill">
                            +{ev.offsetSec}초 · {ev.labelKo}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Director / Medical Accuracy Notes */}
      {scenario.directorNotes.length > 0 && (
        <div className="guide-section">
          <div className="section-mini-title">
            <Stethoscope size={14} /> 제작진·배우 의학 고증 포인트
          </div>
          <ul className="director-tips-list">
            {scenario.directorNotes.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Medical Terminology Glossary */}
      {scenario.glossary.length > 0 && (
        <div className="guide-section">
          <div className="section-mini-title">
            <BookOpen size={14} /> 등장 의학용어 쉬운 해설
          </div>
          <div className="glossary-list">
            {scenario.glossary.map((item, idx) => (
              <div key={idx} className="glossary-card">
                <div className="glossary-head">
                  <strong>{item.term}</strong>
                  <span className="glossary-cat">{item.category}</span>
                </div>
                <p className="glossary-summary">{item.summary}</p>
                {item.dramaTip && (
                  <div className="glossary-tip">💡 {item.dramaTip}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
