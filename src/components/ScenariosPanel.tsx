import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  RHYTHM_CATALOG,
  Scenario,
  getScenarioDuration,
} from '../types/vital';
import { getDramaPresets } from '../presets/dramaPresets';
import { formatDurationShort, getProfileLabel, useI18n } from '../i18n';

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

const ALL_CATEGORY_KEY = '__ALL__';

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
  const { locale, t } = useI18n();
  const presets = useMemo(() => getDramaPresets(locale), [locale]);
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORY_KEY);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Reset filter to All when switching UI language so categories match localized labels
  useEffect(() => {
    setSelectedCategory(ALL_CATEGORY_KEY);
  }, [locale]);

  const categories = useMemo(() => {
    const set = new Set<string>([ALL_CATEGORY_KEY]);
    presets.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [presets]);

  const filteredPresets = useMemo(() => {
    if (selectedCategory === ALL_CATEGORY_KEY) return presets;
    return presets.filter((p) => p.category === selectedCategory);
  }, [presets, selectedCategory]);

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
          throw new Error(t.scenarios.invalidJsonError);
        }
        onImportScenario({
          ...parsed,
          id: `imported-${Date.now()}`,
          createdBy: parsed.createdBy === 'ai' ? 'ai' : 'custom',
        });
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : t.scenarios.importFailError
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderScenarioCard = (sc: Scenario, isSaved: boolean) => {
    const isActive = activeScenario.id === sc.id;
    const totalSec = getScenarioDuration(sc);
    const profLabel = getProfileLabel(sc.recommendedProfile, locale);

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
                {sc.createdBy === 'ai'
                  ? t.scenarios.aiOriginBadge
                  : t.scenarios.myScenarioBadge}
              </span>
            ) : (
              <span className="cat-badge">{sc.category}</span>
            )}
            <span className="sc-profile-badge">{profLabel}</span>
            {isActive && (
              <span className="sc-active-badge">
                <CheckCircle2 size={11} /> {t.scenarios.playingBadge}
              </span>
            )}
          </div>
          <span className="muted-xs">
            {formatDurationShort(totalSec, locale)} ·{' '}
            {t.scenarios.stagesUnit(sc.stages.length)}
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
                  title={t.scenarios.aiReviewTooltip}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAiRevise(sc);
                  }}
                >
                  <Bot size={12} /> {t.scenarios.aiReviewBtn}
                </button>
                <button
                  type="button"
                  className="btn-text-xs accent"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenGuideTab();
                  }}
                >
                  <BookOpen size={12} /> {t.scenarios.cueSheetBtn}
                </button>
              </>
            )}
            <button
              type="button"
              className="btn-icon-inline"
              title={t.scenarios.duplicateTooltip}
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
              title={t.scenarios.exportTooltip}
              onClick={(e) => handleExportJson(sc, e)}
            >
              <Download size={12} />
            </button>
            {isSaved && (
              <button
                type="button"
                className="btn-icon-inline danger"
                title={t.scenarios.deleteTooltip}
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
          <Bot size={14} /> {t.scenarios.newWithAiBtn}
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} /> {t.scenarios.importJsonBtn}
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
            <Sparkles size={14} /> {t.scenarios.savedSectionTitle(savedScenarios.length)}
          </div>
        </div>

        {savedScenarios.length === 0 ? (
          <div className="empty-saved-box">
            <p>
              {t.scenarios.emptySavedPrefix}
              <strong>{t.scenarios.emptySavedHighlight}</strong>
              {t.scenarios.emptySavedSuffix}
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
          <FolderOpen size={14} /> {t.scenarios.presetsSectionTitle(presets.length)}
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
              {cat === ALL_CATEGORY_KEY ? t.scenarios.allCategory : cat}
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
