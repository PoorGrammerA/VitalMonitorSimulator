import React from 'react';
import { Monitor, Sliders, Tag, Watch } from 'lucide-react';
import {
  ChannelVisibility,
  DISPLAY_PROFILES,
  DisplayProfileId,
  MonitorSettings,
  ThemeId,
} from '../types/vital';
import { MONITOR_THEMES, THEME_LIST } from '../renderer/themes';

interface MonitorSettingsPanelProps {
  settings: MonitorSettings;
  onChange: (patch: Partial<MonitorSettings>) => void;
}

const CHANNEL_LABELS: Array<{
  key: keyof ChannelVisibility;
  label: string;
  sub: string;
  watchSupported: boolean;
}> = [
  { key: 'ecg', label: 'ECG 심전도', sub: 'HR · 파형', watchSupported: true },
  { key: 'spo2', label: 'SpO₂ 산소포화도', sub: 'Pleth 맥파', watchSupported: true },
  { key: 'nibp', label: 'NIBP / 워치 혈압', sub: '커프 · 광학 BP', watchSupported: true },
  { key: 'abp', label: 'ABP 침습 동맥압', sub: 'ICU/수술실', watchSupported: false },
  { key: 'resp', label: 'RESP 호흡수', sub: '임피던스/워치', watchSupported: true },
  { key: 'etco2', label: 'EtCO₂ 이산화탄소', sub: 'Capnogram', watchSupported: false },
  { key: 'temp', label: 'TEMP 체온', sub: '°C / 피부온도', watchSupported: true },
];

export const MonitorSettingsPanel: React.FC<MonitorSettingsPanelProps> = ({
  settings,
  onChange,
}) => {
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

  return (
    <div className="panel-stack settings-panel">
      {/* 1. Manufacturer Homage Theme Selector */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Monitor size={14} /> 병원 · 구급차 모니터 테마 ({hospitalThemes.length}종)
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
                <div className="theme-homage">{theme.homageNote}</div>
                <div className="theme-desc">{theme.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1-B. Smartwatch Themes (Round & Square) */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Watch size={14} /> 스마트워치 테마 (원형 · 사각)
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
                <div className="theme-homage">{theme.homageNote}</div>
                <div className="theme-desc">{theme.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Display Complexity Profiles + Individual Channel Toggles */}
      <div className="settings-section">
        <div className="section-mini-title">
          <Sliders size={14} /> 표시 정보량 프로파일 & 항목 ON/OFF
        </div>
        <div className="profile-btn-grid">
          {(
            Object.keys(DISPLAY_PROFILES) as Array<
              Exclude<DisplayProfileId, 'custom'>
            >
          ).map((pid) => {
            const prof = DISPLAY_PROFILES[pid];
            return (
              <button
                key={pid}
                type="button"
                className={`profile-choice-btn ${
                  settings.profileId === pid ? 'is-selected' : ''
                }`}
                onClick={() => handleSelectProfile(pid)}
              >
                <strong>{prof.labelKo}</strong>
                <span>{prof.description}</span>
              </button>
            );
          })}
        </div>

        {isWatchTheme && (
          <div className="watch-hint-box">
            스마트워치 고증: <strong>EtCO₂</strong>와 <strong>ABP(침습 동맥압)</strong>는
            워치에서 측정 불가해 자동 제외됩니다. 혈압(갤럭시워치/화웨이 D2)·호흡수·피부온도는
            아래에서 자유롭게 켜고 끌 수 있습니다.
          </div>
        )}

        <div className="channel-toggle-grid">
          {CHANNEL_LABELS.map((ch) => {
            const disabled = isWatchTheme && !ch.watchSupported;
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
                  <strong>{ch.label}</strong>
                  <small>{disabled ? '워치 미지원' : ch.sub}</small>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* 3. Screen Format, Language & Waveform Behavior */}
      <div className="settings-section card-box">
        <div className="section-mini-title">화면 규격 · 언어 · 파형 설정</div>

        <div className="form-two-col">
          {!isWatchTheme ? (
            <div className="field-label">
              <span>화면 비율 (녹화 해상도)</span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={settings.aspectRatio === '16:9' ? 'active' : ''}
                  onClick={() => onChange({ aspectRatio: '16:9' })}
                >
                  16:9 FHD
                </button>
                <button
                  type="button"
                  className={settings.aspectRatio === '4:3' ? 'active' : ''}
                  onClick={() => onChange({ aspectRatio: '4:3' })}
                >
                  4:3 구형
                </button>
              </div>
            </div>
          ) : (
            <div className="field-label">
              <span>워치 외관 프레임</span>
              <label className="checkbox-inline" style={{ marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={settings.showWatchBezel}
                  onChange={(e) =>
                    onChange({ showWatchBezel: e.target.checked })
                  }
                />
                <span>베젤·용두·스트랩 표시</span>
              </label>
            </div>
          )}

          <div className="field-label">
            <span>모니터 표기 언어</span>
            <div className="segmented-btns">
              <button
                type="button"
                className={settings.language === 'en' ? 'active' : ''}
                onClick={() => onChange({ language: 'en' })}
              >
                영문 표준
              </button>
              <button
                type="button"
                className={settings.language === 'ko' ? 'active' : ''}
                onClick={() => onChange({ language: 'ko' })}
              >
                한글 알람/라벨
              </button>
            </div>
          </div>
        </div>

        <div className="form-two-col">
          <div className="field-label">
            <span>파형 주사 방식</span>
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
            <span>주사 속도 (Sweep Speed)</span>
            <select
              value={settings.sweepSpeed}
              onChange={(e) =>
                onChange({
                  sweepSpeed: Number(e.target.value) as 25 | 12.5 | 6.25,
                })
              }
            >
              <option value={25}>25 mm/s (임상 표준)</option>
              <option value={12.5}>12.5 mm/s (느리게 · 넓은 구간)</option>
              <option value={6.25}>6.25 mm/s (초저속 트렌드)</option>
            </select>
          </label>
        </div>

        <div className="form-two-col">
          <label className="field-label">
            <span>ECG 표시 유도 (Lead)</span>
            <select
              value={settings.ecgLeadLabel}
              onChange={(e) =>
                onChange({
                  ecgLeadLabel: e.target.value as MonitorSettings['ecgLeadLabel'],
                })
              }
            >
              <option value="II">Lead II (표준)</option>
              <option value="I">Lead I</option>
              <option value="III">Lead III</option>
              <option value="V1">V1 (흉부유도)</option>
              <option value="V5">V5 (허혈 감시)</option>
            </select>
          </label>

          <div className="checkbox-col">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => onChange({ showGrid: e.target.checked })}
              />
              <span>파형 배경 그리드 표시</span>
            </label>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={settings.crtEffect}
                onChange={(e) => onChange({ crtEffect: e.target.checked })}
              />
              <span>CRT/LCD 스캔라인 질감</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4. Branding, Patient Header & Script Clock */}
      <div className="settings-section card-box">
        <div className="section-mini-title">
          <Tag size={14} /> 상표명 · 환자 헤더 · 대본 시계 설정
        </div>

        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={settings.showBrandLogo}
            onChange={(e) => onChange({ showBrandLogo: e.target.checked })}
          />
          <span>좌측 상단 장비 로고/모델명 표시 (해제 시 완전 숨김)</span>
        </label>

        {settings.showBrandLogo && (
          <label className="field-label">
            <span>가상 장비명 직접 입력 (비우면 테마 기본 가상명 사용)</span>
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
            <span>환자명</span>
            <input
              type="text"
              value={settings.patientName}
              onChange={(e) => onChange({ patientName: e.target.value })}
              placeholder="김민준"
            />
          </label>
          <label className="field-label">
            <span>성별 / 나이 / 병실 표기</span>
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
            <span>화면 시계 모드</span>
            <div className="segmented-btns">
              <button
                type="button"
                className={settings.clockMode === 'custom' ? 'active' : ''}
                onClick={() => onChange({ clockMode: 'custom' })}
              >
                대본 지정 시각
              </button>
              <button
                type="button"
                className={settings.clockMode === 'realtime' ? 'active' : ''}
                onClick={() => onChange({ clockMode: 'realtime' })}
              >
                현재 실시간
              </button>
            </div>
          </div>

          {settings.clockMode === 'custom' && (
            <label className="field-label">
              <span>시작 시각 (HH:MM:SS)</span>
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
