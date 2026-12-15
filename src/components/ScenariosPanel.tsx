import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  CopyPlus,
  Download,
  FolderOpen,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DISPLAY_PROFILES,
  RHYTHM_CATALOG,
  Scenario,
  getScenarioDuration,
} from '../types/vital';
import { DRAMA_PRESETS } from '../presets/dramaPresets';

interface ScenariosPanelProps {
  activeScenario: Scenario;
  savedScenarios: Scenario[];
  onSelectScenario: (scenario: Scenario) => void;
  onDeleteSavedScenario: (id: string) => void;
  onDuplicateToSaved: (scenario: Scenario) => void;
  onImportScenario: (scenario: Scenario) => void;
  onOpenAiTab: () => void;
  onOpenAiRevise: (scenario: Scenario) => void;
  onOpenGuideTab: () => void;
}

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0 ? `${m}분 ${s}초` : `${s}초`;
}

export const ScenariosPanel: React.FC<ScenariosPanelProps> = ({
  activeScenario,
  savedScenarios,
  onSelectScenario,
  onDeleteSavedScenario,
  onDuplicateToSaved,
  onImportScenario,
  onOpenAiTab,
  onOpenAiRevise,
  onOpenGuideTab,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['전체']);
    DRAMA_PRESETS.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, []);

  const filteredPresets = useMemo(() => {
    if (selectedCategory === '전체') return DRAMA_PRESETS;
    return DRAMA_PRESETS.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const handleExportJson = (sc: Scenario, e: React.MouseEvent) => {
    e.stopPropagation();
    const blob = new Blob([JSON.stringify(sc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sc.id}.vitalstage.json`;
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
        if (
          !parsed ||
          !Array.isArray(parsed.stages) ||
          parsed.stages.length === 0
        ) {
          throw new Error('유효한 VitalStage 시나리오 JSON 파일이 아닙니다.');
        }
        onImportScenario({
          ...parsed,
          id: `imported-${Date.now()}`,
          createdBy: parsed.createdBy === 'ai' ? 'ai' : 'custom',
        });
      } catch (err) {
        setImportError(
          err instanceof Error
            ? err.message
            : 'JSON 파일을 불러오지 못했습니다.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderScenarioCard = (sc: Scenario, isSaved: boolean) => {
    const isActive = activeScenario.id === sc.id;
    const totalSec = getScenarioDuration(sc);
    const profLabel =
      sc.recommendedProfile !== 'custom' &&
      DISPLAY_PROFILES[sc.recommendedProfile]
        ? DISPLAY_PROFILES[sc.recommendedProfile].labelKo
        : '커스텀';

    const uniqueRhythms = Array.from(
      new Set(sc.stages.map((st) => RHYTHM_CATALOG[st.vitals.rhythm].shortLabel))
    ).slice(0, 4);

    return (
      <div
        key={sc.id}
        className={`scenario-card ${isActive ? 'is-active' : ''}`}
        onClick={() => onSelectScenario(sc)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectScenario(sc);
          }
        }}
      >
        <div className="scenario-card-top">
          <div className="scenario-badge-row">
            {isSaved ? (
              <span
                className={`sc-origin-badge ${
                  sc.createdBy === 'ai' ? 'ai' : 'custom'
                }`}
              >
                {sc.createdBy === 'ai' ? '★ AI 생성' : '내 시나리오'}
              </span>
            ) : (
              <span className="cat-badge">{sc.category}</span>
            )}
            <span className="sc-profile-badge">{profLabel}</span>
            {isActive && (
              <span className="sc-active-badge">
                <CheckCircle2 size={11} /> 재생 중
              </span>
            )}
          </div>
          <span className="muted-xs">
            {fmtDur(totalSec)} · {sc.stages.length}구간
          </span>
        </div>

        <div className="scenario-card-title">{sc.title}</div>
        <p className="scenario-card-desc">{sc.synopsis || sc.subtitle}</p>

        <div className="scenario-card-footer">
          <div className="sc-rhythm-flow">
            {uniqueRhythms.map((r) => (
              <span key={r} className="sc-rhythm-chip">
                {r}
              </span>
            ))}
          </div>

          <div className="sc-card-actions">
            {isActive && (
              <>
                <button
                  type="button"
                  className="btn-text-xs"
                  title="이 시나리오를 AI로 검수·수정"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAiRevise(sc);
                  }}
                >
                  <Bot size={12} /> AI 검수
                </button>
                <button
                  type="button"
                  className="btn-text-xs accent"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenGuideTab();
                  }}
                >
                  <BookOpen size={12} /> 큐시트
                </button>
              </>
            )}
            <button
              type="button"
              className="btn-icon-inline"
              title="내 시나리오로 복제 저장"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicateToSaved(sc);
              }}
            >
              <CopyPlus size={12} />
            </button>
            <button
              type="button"
              className="btn-icon-inline"
              title="JSON 파일로 내보내기"
              onClick={(e) => handleExportJson(sc, e)}
            >
              <Download size={12} />
            </button>
            {isSaved && (
              <button
                type="button"
                className="btn-icon-inline danger"
                title="저장된 시나리오 삭제"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSavedScenario(sc.id);
                }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="panel-stack scenarios-panel">
      {/* Top Quick Actions */}
      <div className="scenarios-toolbar">
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={onOpenAiTab}
        >
          <Bot size={14} /> AI 인터뷰로 새 시나리오 만들기
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} /> JSON 불러오기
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

      {/* Section 1: Saved & AI-Generated Scenarios */}
      <div className="scenarios-section">
        <div className="card-head-row">
          <div className="section-mini-title">
            <Sparkles size={14} /> AI 생성 / 내 저장 시나리오 (
            {savedScenarios.length})
          </div>
        </div>

        {savedScenarios.length === 0 ? (
          <div className="empty-saved-box">
            <p>
              아직 저장된 맞춤 시나리오가 없습니다. <strong>[AI 인터뷰]</strong>
              에서 새 장면을 만들거나, 아래 프리셋을 복제·편집하면 이곳에 자동
              저장됩니다.
            </p>
          </div>
        ) : (
          <div className="scenario-card-list">
            {savedScenarios.map((sc) => renderScenarioCard(sc, true))}
          </div>
        )}
      </div>

      {/* Section 2: Built-in Medically Accurate Presets */}
      <div className="scenarios-section">
        <div className="section-mini-title">
          <FolderOpen size={14} /> 내장 의학 고증 드라마 프리셋 (
          {DRAMA_PRESETS.length}종 · API 키 불필요)
        </div>

        <div className="category-filter-row">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill ${
                selectedCategory === cat ? 'active' : ''
              }`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="scenario-card-list">
          {filteredPresets.map((sc) => renderScenarioCard(sc, false))}
        </div>
      </div>
    </div>
  );
};
