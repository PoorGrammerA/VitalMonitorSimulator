import React from 'react';
import { Bell, Monitor, RotateCcw, Sliders, Tag, Watch } from 'lucide-react';
import {
  AlarmLimits,
  ChannelVisibility,
  DEFAULT_ALARM_LIMITS,
  DISPLAY_PROFILES,
  DisplayProfileId,
  MonitorSettings,
  PatientMode,
  ThemeId,
} from '../types/vital';
import { MONITOR_THEMES, THEME_LIST } from '../renderer/themes';
import {
  getProfileDescription,
  getProfileLabel,
  getThemeDescription,
  getThemeHomage,
  useI18n,
} from '../i18n';

interface MonitorSettingsPanelProps {
  settings: MonitorSettings;
  onChange: (patch: Partial<MonitorSettings>) => void;
}

const CHANNEL_META: Array<{
  key: keyof ChannelVisibility;
  watchSupported: boolean;
}> = [
  { key: 'ecg', watchSupported: true },
  { key: 'spo2', watchSupported: true },
  { key: 'nibp', watchSupported: true },
  { key: 'abp', watchSupported: false },
  { key: 'resp', watchSupported: true },
  { key: 'etco2', watchSupported: false },
  { key: 'temp', watchSupported: true },
];

export const MonitorSettingsPanel: React.FC<MonitorSettingsPanelProps> = ({
  settings,
  onChange,
}) => {
  const { locale, t } = useI18n();
  const isWatchTheme = Boolean(MONITOR_THEMES[settings.themeId].isWatch);
  const hospitalThemes = THEME_LIST.filter((t) => !t.isWatch);
  const watchThemes = THEME_LIST.filter((t) => Boolean(t.isWatch));

  const handleSelectTheme = (themeId: ThemeId) => {
    const nextTheme = MONITOR_THEMES[themeId];
    const wasWatch = Boolean(MONITOR_THEMES[settings.themeId].isWatch);
    const willBeWatch = Boolean(nextTheme.isWatch);

    if (willBeWatch && !wasWatch) {
      onChange({
        themeId,
        crtEffect: false,
        profileId: 'smartwatch',
        channels: { ...DISPLAY_PROFILES.smartwatch.channels },
      });
    } else if (!willBeWatch && wasWatch) {
      onChange({
        themeId,
        crtEffect: nextTheme.defaultCrt,
        profileId: 'icu',
        channels: { ...DISPLAY_PROFILES.icu.channels },
      });
    } else {
      onChange({
        themeId,
        crtEffect: nextTheme.defaultCrt,
      });
    }
  };

  const handleSelectProfile = (profileId: Exclude<DisplayProfileId, 'custom'>) => {
    onChange({
      profileId,
      channels: { ...DISPLAY_PROFILES[profileId].channels },
    });
  };

  const handleToggleChannel = (key: keyof ChannelVisibility) => {
    if (isWatchTheme && (key === 'abp' || key === 'etco2')) return;
    const next = {
      ...settings.channels,
      [key]: !settings.channels[key],
    };
    onChange({
      profileId: 'custom',
      channels: next,
    });
  };

  const handleSelectPatientMode = (mode: PatientMode) => {
    onChange({
      patientMode: mode,
      alarmLimits: { ...DEFAULT_ALARM_LIMITS[mode] },
    });
  };

  const handleUpdateLimit = (key: keyof AlarmLimits, rawVal: number) => {
    if (!Number.isFinite(rawVal)) return;
    const clamped = Math.max(0, Math.min(300, Math.round(rawVal)));
    onChange({
      alarmLimits: {
        ...settings.alarmLimits,
        [key]: clamped,
      },
    });
  };

  const handleResetLimits = () => {
    onChange({
      alarmLimits: { ...DEFAULT_ALARM_LIMITS[settings.patientMode] },
    });
  };

  return (
    <div className="panel-stack settings-panel">
      {/* 1. Manufacturer Homage Theme Selector */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Monitor size={14} /> {t.settings.hospitalThemesTitle(hospitalThemes.length)}
        </div>
        <div className="theme-card-grid">
          {hospitalThemes.map((theme) => {
            const selected = settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`theme-choice-card ${selected ? 'is-selected' : ''}`}
                onClick={() => handleSelectTheme(theme.id)}
              >
                <div className="theme-card-top">
                  <strong>{theme.name}</strong>
                  <div className="theme-swatches">
                    <span style={{ background: theme.colors.ecg }} />
                    <span style={{ background: theme.colors.spo2 }} />
                    <span style={{ background: theme.colors.abp }} />
                    <span style={{ background: theme.colors.etco2 }} />
                  </div>
                </div>
                <div className="theme-homage">{getThemeHomage(theme, locale)}</div>
                <div className="theme-desc">{getThemeDescription(theme, locale)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1-B. Smartwatch Themes (Round & Square) */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Watch size={14} /> {t.settings.watchThemesTitle}
        </div>
        <div className="theme-card-grid">
          {watchThemes.map((theme) => {
            const selected = settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`theme-choice-card ${selected ? 'is-selected' : ''}`}
                onClick={() => handleSelectTheme(theme.id)}
              >
                <div className="theme-card-top">
                  <strong>{theme.name}</strong>
                  <div className="theme-swatches">
                    <span style={{ background: theme.colors.ecg }} />
                    <span style={{ background: theme.colors.spo2 }} />
                    <span style={{ background: theme.colors.nibp }} />
                    <span style={{ background: theme.colors.resp }} />
                  </div>
                </div>
                <div className="theme-homage">{getThemeHomage(theme, locale)}</div>
                <div className="theme-desc">{getThemeDescription(theme, locale)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Display Complexity Profiles + Individual Channel Toggles */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Sliders size={14} /> {t.settings.profilesSectionTitle}
        </div>
        <div className="profile-btn-grid">
          {(
            Object.keys(DISPLAY_PROFILES) as Array<
              Exclude<DisplayProfileId, 'custom'>
            >
          ).map((pid) => (
            <button
              key={pid}
              type="button"
              className={`profile-choice-btn ${
                settings.profileId === pid ? 'is-selected' : ''
              }`}
              onClick={() => handleSelectProfile(pid)}
            >
              <strong>{getProfileLabel(pid, locale)}</strong>
              <span>{getProfileDescription(pid, locale)}</span>
            </button>
          ))}
        </div>

        {isWatchTheme && (
          <div className="watch-hint-box">
            {t.settings.watchHintLead}
            <strong>EtCO₂</strong>
            {t.settings.watchHintMid}
            <strong>ABP</strong>
            {t.settings.watchHintEnd}
          </div>
        )}

        <div className="channel-toggle-grid">
          {CHANNEL_META.map((ch) => {
            const disabled = isWatchTheme && !ch.watchSupported;
            const chText = t.settings.channels[ch.key];
            return (
              <label
                key={ch.key}
                className={`channel-toggle-pill ${
                  settings.channels[ch.key] && !disabled ? 'on' : ''
                } ${disabled ? 'disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={settings.channels[ch.key] && !disabled}
                  disabled={disabled}
                  onChange={() => handleToggleChannel(ch.key)}
                />
                <div>
                  <strong>{chText.label}</strong>
                  <small>{disabled ? t.settings.watchUnsupported : chText.sub}</small>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2-B. Patient Mode (Adult / Pediatric / Neonate) & Editable Alarm Limits */}
      <div className="settings-section card-box">
        <div className="section-mini-title">
          <Bell size={14} /> {t.settings.patientModeSectionTitle}
        </div>

        <div className="field-label">
          <span>{t.settings.patientModeLabel}</span>
          <div className="segmented-btns">
            <button
              type="button"
              className={settings.patientMode === 'adult' ? 'active' : ''}
              onClick={() => handleSelectPatientMode('adult')}
            >
              {t.settings.modeAdult}
            </button>
            <button
              type="button"
              className={settings.patientMode === 'pediatric' ? 'active' : ''}
              onClick={() => handleSelectPatientMode('pediatric')}
            >
              {t.settings.modePediatric}
            </button>
            <button
              type="button"
              className={settings.patientMode === 'neonate' ? 'active' : ''}
              onClick={() => handleSelectPatientMode('neonate')}
            >
              {t.settings.modeNeonate}
            </button>
          </div>
        </div>

        <div className={`patient-mode-hint ${settings.patientMode}`}>
          {t.settings.modeHints[settings.patientMode]}
        </div>

        <div className="alarm-limits-header">
          <span className="subbox-title">{t.settings.alarmLimitsTitle}</span>
          <button
            type="button"
            className="btn-text-xs"
            onClick={handleResetLimits}
            title={t.settings.resetLimitsBtn}
          >
            <RotateCcw size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
            {t.settings.resetLimitsBtn}
          </button>
        </div>

        <div className="alarm-limits-grid">
          <div className="alarm-limit-row head">
            <span />
            <span>{t.settings.limitLow}</span>
            <span>{t.settings.limitHigh}</span>
          </div>

          <div className="alarm-limit-row">
            <span className="alarm-limit-label">{t.settings.limitHr}</span>
            <input
              type="number"
              min={20}
              max={240}
              value={settings.alarmLimits.hrLow}
              onChange={(e) => handleUpdateLimit('hrLow', Number(e.target.value))}
            />
            <input
              type="number"
              min={40}
              max={260}
              value={settings.alarmLimits.hrHigh}
              onChange={(e) => handleUpdateLimit('hrHigh', Number(e.target.value))}
            />
          </div>

          <div className="alarm-limit-row">
            <span className="alarm-limit-label">{t.settings.limitSpo2}</span>
            <input
              type="number"
              min={50}
              max={99}
              value={settings.alarmLimits.spo2Low}
              onChange={(e) => handleUpdateLimit('spo2Low', Number(e.target.value))}
            />
            <input
              type="number"
              min={80}
              max={100}
              value={settings.alarmLimits.spo2High}
              onChange={(e) => handleUpdateLimit('spo2High', Number(e.target.value))}
            />
          </div>

          <div className="alarm-limit-row">
            <span className="alarm-limit-label">{t.settings.limitBpSys}</span>
            <input
              type="number"
              min={30}
              max={200}
              value={settings.alarmLimits.abpSysLow}
              onChange={(e) => handleUpdateLimit('abpSysLow', Number(e.target.value))}
            />
            <input
              type="number"
              min={50}
              max={250}
              value={settings.alarmLimits.abpSysHigh}
              onChange={(e) => handleUpdateLimit('abpSysHigh', Number(e.target.value))}
            />
          </div>

          <div className="alarm-limit-row">
            <span className="alarm-limit-label">{t.settings.limitRr}</span>
            <input
              type="number"
              min={2}
              max={60}
              value={settings.alarmLimits.rrLow}
              onChange={(e) => handleUpdateLimit('rrLow', Number(e.target.value))}
            />
            <input
              type="number"
              min={10}
              max={100}
              value={settings.alarmLimits.rrHigh}
              onChange={(e) => handleUpdateLimit('rrHigh', Number(e.target.value))}
            />
          </div>

          <div className="alarm-limit-row">
            <span className="alarm-limit-label">{t.settings.limitEtco2}</span>
            <input
              type="number"
              min={10}
              max={60}
              value={settings.alarmLimits.etco2Low}
              onChange={(e) => handleUpdateLimit('etco2Low', Number(e.target.value))}
            />
            <input
              type="number"
              min={25}
              max={90}
              value={settings.alarmLimits.etco2High}
              onChange={(e) => handleUpdateLimit('etco2High', Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* 3. Screen Format, Language & Waveform Behavior */}
      <div className="settings-section card-box">
        <div className="section-mini-title">{t.settings.formatSectionTitle}</div>

        <div className="form-two-col">
          {!isWatchTheme ? (
            <div className="field-label">
              <span>{t.settings.aspectRatioLabel}</span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={settings.aspectRatio === '16:9' ? 'active' : ''}
                  onClick={() => onChange({ aspectRatio: '16:9' })}
                >
                  {t.settings.aspect16_9}
                </button>
                <button
                  type="button"
                  className={settings.aspectRatio === '4:3' ? 'active' : ''}
                  onClick={() => onChange({ aspectRatio: '4:3' })}
                >
                  {t.settings.aspect4_3}
                </button>
              </div>
            </div>
          ) : (
            <div className="field-label">
              <span>{t.settings.watchFrameLabel}</span>
              <label className="checkbox-inline" style={{ marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={settings.showWatchBezel}
                  onChange={(e) =>
                    onChange({ showWatchBezel: e.target.checked })
                  }
                />
                <span>{t.settings.showWatchBezelLabel}</span>
              </label>
            </div>
          )}

          <div className="field-label">
            <span>{t.settings.monitorLangLabel}</span>
            <div className="segmented-btns">
              <button
                type="button"
                className={settings.language === 'en' ? 'active' : ''}
                onClick={() => onChange({ language: 'en' })}
              >
                {t.settings.monitorLangEnBtn}
              </button>
              <button
                type="button"
                className={settings.language === 'ko' ? 'active' : ''}
                onClick={() => onChange({ language: 'ko' })}
              >
                {t.settings.monitorLangKoBtn}
              </button>
            </div>
          </div>
        </div>

        <div className="form-two-col">
          <div className="field-label">
            <span>{t.settings.sweepModeLabel}</span>
            <div className="segmented-btns">
              <button
                type="button"
                className={settings.sweepMode === 'erase' ? 'active' : ''}
                onClick={() => onChange({ sweepMode: 'erase' })}
              >
                Erase Bar
              </button>
              <button
                type="button"
                className={settings.sweepMode === 'scroll' ? 'active' : ''}
                onClick={() => onChange({ sweepMode: 'scroll' })}
              >
                Scrolling
              </button>
            </div>
          </div>

          <label className="field-label">
            <span>{t.settings.sweepSpeedLabel}</span>
            <select
              value={settings.sweepSpeed}
              onChange={(e) =>
                onChange({
                  sweepSpeed: Number(e.target.value) as 25 | 12.5 | 6.25,
                })
              }
            >
              <option value={25}>{t.settings.sweepSpeed25}</option>
              <option value={12.5}>{t.settings.sweepSpeed12_5}</option>
              <option value={6.25}>{t.settings.sweepSpeed6_25}</option>
            </select>
          </label>
        </div>

        <div className="form-two-col">
          <label className="field-label">
            <span>{t.settings.ecgLeadLabel}</span>
            <select
              value={settings.ecgLeadLabel}
              onChange={(e) =>
                onChange({
                  ecgLeadLabel: e.target.value as MonitorSettings['ecgLeadLabel'],
                })
              }
            >
              <option value="II">{t.settings.leadII}</option>
              <option value="I">{t.settings.leadI}</option>
              <option value="III">{t.settings.leadIII}</option>
              <option value="V1">{t.settings.leadV1}</option>
              <option value="V5">{t.settings.leadV5}</option>
            </select>
          </label>

          <div className="checkbox-col">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => onChange({ showGrid: e.target.checked })}
              />
              <span>{t.settings.showGridLabel}</span>
            </label>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={settings.crtEffect}
                onChange={(e) => onChange({ crtEffect: e.target.checked })}
              />
              <span>{t.settings.crtEffectLabel}</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4. Branding, Patient Header & Script Clock */}
      <div className="settings-section card-box">
        <div className="section-mini-title">
          <Tag size={14} /> {t.settings.brandingSectionTitle}
        </div>

        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={settings.showBrandLogo}
            onChange={(e) => onChange({ showBrandLogo: e.target.checked })}
          />
          <span>{t.settings.showBrandLogoLabel}</span>
        </label>

        {settings.showBrandLogo && (
          <label className="field-label">
            <span>{t.settings.customBrandLabel}</span>
            <input
              type="text"
              value={settings.customBrandName}
              onChange={(e) => onChange({ customBrandName: e.target.value })}
              placeholder={MONITOR_THEMES[settings.themeId].defaultBrandText}
            />
          </label>
        )}

        <div className="form-two-col">
          <label className="field-label">
            <span>{t.settings.patientNameLabel}</span>
            <input
              type="text"
              value={settings.patientName}
              onChange={(e) => onChange({ patientName: e.target.value })}
              placeholder={t.settings.patientNamePlaceholder}
            />
          </label>
          <label className="field-label">
            <span>{t.settings.patientMetaLabel}</span>
            <input
              type="text"
              value={settings.patientMeta}
              onChange={(e) => onChange({ patientMeta: e.target.value })}
              placeholder="M / 54Y · ER-01"
            />
          </label>
        </div>

        <div className="form-two-col">
          <div className="field-label">
            <span>{t.settings.clockModeLabel}</span>
            <div className="segmented-btns">
              <button
                type="button"
                className={settings.clockMode === 'custom' ? 'active' : ''}
                onClick={() => onChange({ clockMode: 'custom' })}
              >
                {t.settings.clockCustomBtn}
              </button>
              <button
                type="button"
                className={settings.clockMode === 'realtime' ? 'active' : ''}
                onClick={() => onChange({ clockMode: 'realtime' })}
              >
                {t.settings.clockRealtimeBtn}
              </button>
            </div>
          </div>

          {settings.clockMode === 'custom' && (
            <label className="field-label">
              <span>{t.settings.clockStartLabel}</span>
              <input
                type="text"
                value={settings.customClockStart}
                onChange={(e) => onChange({ customClockStart: e.target.value })}
                placeholder="02:14:30"
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
};
