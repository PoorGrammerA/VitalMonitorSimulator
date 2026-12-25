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
  resolveEtco2Pattern,
} from '../types/vital';
import { getStageSpans } from '../engine/scenarioEvaluator';
import {
  getEventLabel,
  getGlossaryCategoryLabel,
  getRhythmLabel,
  useI18n,
} from '../i18n';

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
  const { locale, t } = useI18n();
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
      t.guide.plainHeader,
      `${t.guide.plainTitlePrefix} ${scenario.title}`,
      `${t.guide.plainPatientPrefix} ${scenario.patientDefault.name} (${scenario.patientDefault.sex}/${t.guide.plainAgeUnit(scenario.patientDefault.age)}, ${scenario.patientDefault.room}) · ${scenario.patientDefault.diagnosis}`,
      `${t.guide.plainLengthPrefix} ${fmtSec(totalSec)} (${t.scenarios.stagesUnit(scenario.stages.length)})`,
      '',
      t.guide.plainSynopsisHead,
      scenario.synopsis,
      '',
      t.guide.plainTimelineHead,
    ];

    spans.forEach((sp) => {
      const v = sp.stage.vitals;
      const rName = getRhythmLabel(v.rhythm, locale);
      lines.push(
        `[${fmtSec(sp.startSec)} ~ ${fmtSec(sp.endSec)}] ${sp.index + 1}. ${sp.stage.title} (${rName})`
      );
      lines.push(
        `${t.guide.plainVitalsPrefix} HR ${v.hr} / SpO2 ${v.spo2}% / ABP ${v.abpSys}/${v.abpDia} / RR ${v.rr} / EtCO2 ${v.etco2}${
          sp.stage.artifacts.cprActive ? t.guide.plainCprTag : ''
        }${sp.stage.artifacts.ecgLeadOff ? t.guide.plainLeadOffTag : ''}`
      );
      lines.push(`${t.guide.plainNotePrefix} ${sp.stage.clinicalNote}`);
      if (sp.stage.actorCue) {
        lines.push(`${t.guide.plainCuePrefix} ${sp.stage.actorCue}`);
      }
    });

    if (scenario.directorNotes.length > 0) {
      lines.push('', t.guide.plainDirectorHead);
      scenario.directorNotes.forEach((n, i) => lines.push(`${i + 1}. ${n}`));
    }

    if (scenario.glossary.length > 0) {
      lines.push('', t.guide.plainGlossaryHead);
      scenario.glossary.forEach((g) => {
        lines.push(
          `• ${g.term} [${getGlossaryCategoryLabel(g.category, locale)}]: ${g.summary}`
        );
        if (g.dramaTip) lines.push(`${t.guide.plainTipPrefix} ${g.dramaTip}`);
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
          throw new Error(t.guide.invalidJsonError);
        }
        onImportScenario({ ...parsed, id: `imported-${Date.now()}` });
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : t.guide.importFailError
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
          title={t.guide.aiReviseTooltip}
        >
          <Bot size={14} />
          <span>{t.guide.aiReviseBtn}</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => void handleCopyText()}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? t.guide.copiedBtn : t.guide.copyBtn}</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => window.print()}
        >
          <Printer size={14} />
          <span>{t.guide.printBtn}</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={handleExportJson}
        >
          <Download size={14} />
          <span>{t.guide.jsonBtn}</span>
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          <span>{t.guide.openBtn}</span>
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
            {t.guide.totalDurationStages(fmtSec(totalSec), scenario.stages.length)}
          </span>
        </div>
        <h3 className="guide-scenario-title">{scenario.title}</h3>
        <p className="guide-synopsis">{scenario.synopsis}</p>
      </div>

      {/* Synced Timeline Cue Sheet */}
      <div className="guide-section">
        <div className="section-mini-title">
          <Clapperboard size={14} /> {t.guide.timelineCueTitle}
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
                      {getRhythmLabel(v.rhythm, locale)} ({rInfo.shortLabel})
                    </span>
                    {!isEditing && (
                      <button
                        type="button"
                        className="btn-icon-inline"
                        title={t.guide.editStageTooltip}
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
                      <span>{t.guide.stageTitleLabel}</span>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                      />
                    </label>
                    <label className="field-label">
                      <span>{t.guide.clinicalNoteLabel}</span>
                      <textarea
                        rows={2}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                      />
                    </label>
                    <label className="field-label">
                      <span>{t.guide.actorCueLabel}</span>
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
                        <X size={12} /> {t.guide.cancelBtn}
                      </button>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={(e) => saveInlineEdit(sp.stage.id, e)}
                      >
                        <Check size={12} /> {t.guide.saveBtn}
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
                        <span className="pill-warn">{t.guide.cprPill}</span>
                      )}
                      {sp.stage.artifacts.ecgLeadOff && (
                        <span className="pill-info">{t.guide.leadOffPill}</span>
                      )}
                      {resolveEtco2Pattern(sp.stage.artifacts) === 'shark_fin' && (
                        <span className="pill-warn">{t.guide.sharkFinPill}</span>
                      )}
                      {resolveEtco2Pattern(sp.stage.artifacts) === 'esophageal' && (
                        <span className="pill-warn">{t.guide.esophagealPill}</span>
                      )}
                      {resolveEtco2Pattern(sp.stage.artifacts) === 'rosc_surge' && (
                        <span className="pill-info">{t.guide.roscSurgePill}</span>
                      )}
                      {sp.stage.artifacts.respPattern === 'cheyne_stokes' && (
                        <span className="pill-warn">{t.guide.cheyneStokesPill}</span>
                      )}
                      {sp.stage.artifacts.respPattern === 'kussmaul' && (
                        <span className="pill-warn">{t.guide.kussmaulPill}</span>
                      )}
                      {sp.stage.artifacts.respPattern === 'agonal_gasp' && (
                        <span className="pill-warn">{t.guide.agonalGaspPill}</span>
                      )}
                      {sp.stage.artifacts.abpDamping === 'overdamped' && (
                        <span className="pill-info">{t.guide.overdampedPill}</span>
                      )}
                      {sp.stage.artifacts.abpDamping === 'underdamped' && (
                        <span className="pill-info">{t.guide.underdampedPill}</span>
                      )}
                      {(sp.stage.artifacts.pulsusParadoxus ||
                        v.rhythm === 'ELECTRICAL_ALTERNANS') && (
                        <span className="pill-warn">{t.guide.pulsusParadoxusPill}</span>
                      )}
                      {sp.stage.artifacts.seizureTremor && (
                        <span className="pill-warn">{t.guide.seizureTremorPill}</span>
                      )}
                      {sp.stage.artifacts.pacingNoCapture && (
                        <span className="pill-warn">{t.guide.pacingNoCapturePill}</span>
                      )}
                      {sp.stage.artifacts.syncCardioversion && (
                        <span className="pill-info">{t.guide.syncModePill}</span>
                      )}
                      {sp.stage.artifacts.pvcActive && v.rhythm !== 'PVC' && (
                        <span className="pill-info">{t.guide.pvcPill}</span>
                      )}
                    </div>

                    <p className="cue-note">{sp.stage.clinicalNote}</p>

                    {sp.stage.actorCue && (
                      <div className="cue-actor-box">
                        <strong>{t.guide.actorCuePrefix}</strong> {sp.stage.actorCue}
                      </div>
                    )}

                    {sp.stage.events.length > 0 && (
                      <div className="cue-events-row">
                        {sp.stage.events.map((ev) => (
                          <span key={ev.id} className="cue-event-pill">
                            {t.guide.eventOffsetSec(ev.offsetSec)} ·{' '}
                            {getEventLabel(ev, locale)}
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
            <Stethoscope size={14} /> {t.guide.directorNotesTitle}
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
            <BookOpen size={14} /> {t.guide.glossaryTitle}
          </div>
          <div className="glossary-list">
            {scenario.glossary.map((item, idx) => (
              <div key={idx} className="glossary-card">
                <div className="glossary-head">
                  <strong>{item.term}</strong>
                  <span className="glossary-cat">
                    {getGlossaryCategoryLabel(item.category, locale)}
                  </span>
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
