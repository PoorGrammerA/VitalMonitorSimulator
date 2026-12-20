import { AlarmLevel, RHYTHM_CATALOG } from '../../types/vital';
import {
  LayoutRenderArgs,
  WaveChannelKey,
  drawAlarmLamp,
  drawAudioPauseBadge,
  drawCrtOverlay,
  drawGrid,
  drawWaveformTrace,
  formatClock,
  formatDateStamp,
  getActiveWaveChannels,
  getParameterAlarmLevel,
  getPatientModeLabel,
} from './shared';

/**
 * Authentic Siemens SC 7000 (Infinity) Layout (calibrated from Siemens_SC_7000.JPG):
 * - Ultra-minimal top edge (no heavy header bar — floating crisp yellow patient label + white Adult mode tag)
 * - L-Shaped Parameter Wrap divided by crisp steel-blue grid lines (#486a88):
 *   - Upper-Left (~65% width): Green ECG with iconic `[ 1mV` square bracket, Red ABP (if on),
 *     WHITE Pleth trace, YELLOW EtCO2 capnogram with dotted top scale line + solid bottom baseline
 *   - Upper-Right (~35% width): Stacked HR, SpO2+PLS, etCO2*+RRc* boxes
 *   - Full-Width Bottom 4-Cell Row: Ta (Temp) | RESP | NBP | ART (Systolic over Diastolic, MAP bottom-left!)
 * - SIGNATURE SIEMENS FULL-BOX ALARM INVERSION: Any parameter box in alarm fills solid bright
 *   NEON YELLOW (Medium) or RED (High) with crisp BLACK/WHITE text!
 * - Narrow Bottom Bar: Left yellow/red Alarm Message Box + Right dark steel-blue Date & Clock bar
 * - NO on-screen softkeys (real SC 7000 has physical keys on the right bezel)
 */
export function renderSiemensLayout(args: LayoutRenderArgs): void {
  const { ctx, width, height, vitals, settings, theme, isKo, buffers, audioPauseRemainingSec } =
    args;
  const scale = width / 1920;

  ctx.save();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // 1. Subtle top bezel alarm lamp
  const lampH = Math.round(5 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  // 2. Narrow Bottom Status Strip (~5.2% height: left alarm box + right dark-blue clock bar)
  const statusH = Math.round(54 * scale);
  const statusY = height - statusH;

  // 3. Full-Width Bottom 4-Column Parameter Strip (Ta | RESP | NBP | ART)
  type BottomCellKind = 'temp' | 'resp' | 'nibp' | 'abp';
  const bottomCells: BottomCellKind[] = [];
  if (settings.channels.temp) bottomCells.push('temp');
  if (settings.channels.resp) bottomCells.push('resp');
  if (settings.channels.nibp) bottomCells.push('nibp');
  if (settings.channels.abp) bottomCells.push('abp');

  const hasBottomRow = bottomCells.length > 0;
  const bottomRowH = hasBottomRow ? Math.round(height * 0.225) : 0;
  const bottomRowY = statusY - bottomRowH;

  // 4. Upper Main Area (Waves Left ~66%, Stacked Parameter Boxes Right ~34%)
  const upperY = lampH + Math.round(4 * scale);
  const upperH = bottomRowY - upperY;
  const waveColW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.64 : 0.67));
  const rightColX = waveColW;
  const rightColW = width - rightColX;

  if (settings.showGrid) {
    drawGrid(ctx, 0, upperY, waveColW, upperH, theme, scale);
  }

  // Floating top-left Siemens yellow status/patient line (homage to "Simulated Patient Data" yellow line in Siemens_SC_7000.JPG)
  const floatHeaderH = Math.round(32 * scale);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f048';
  ctx.font = `700 ${Math.round(19 * scale)}px ${theme.fontUi}`;
  const brandTxt = settings.showBrandLogo
    ? `${settings.customBrandName.trim() || theme.defaultBrandText}  ·  `
    : '';
  ctx.fillText(
    `${brandTxt}${settings.patientName || 'PATIENT'}  (${settings.patientMeta || 'ADULT'})`,
    Math.round(24 * scale),
    upperY + floatHeaderH / 2,
    waveColW - Math.round(160 * scale)
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f7fb';
  ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.fillText(
    getPatientModeLabel(settings.patientMode, isKo, 'full'),
    waveColW - Math.round(18 * scale),
    upperY + floatHeaderH / 2
  );

  // Upper-Left Waveforms (Green ECG, optional Red ABP, WHITE Pleth, YELLOW EtCO2, or RESP if EtCO2 off)
  const upperWaveOrder: WaveChannelKey[] = settings.channels.etco2
    ? ['ecg', 'abp', 'spo2', 'etco2']
    : ['ecg', 'abp', 'spo2', 'resp'];
  const activeUpperWaves = getActiveWaveChannels(settings, upperWaveOrder);

  const waveStartY = upperY + floatHeaderH;
  const waveTotalH = upperH - floatHeaderH;
  const waveRowH = waveTotalH / activeUpperWaves.length;

  activeUpperWaves.forEach((ch, idx) => {
    const ry = waveStartY + idx * waveRowH;
    drawSiemensWaveRow(
      ctx,
      ch,
      Math.round(14 * scale),
      ry,
      waveColW - Math.round(26 * scale),
      waveRowH,
      vitals,
      settings,
      theme,
      buffers,
      isKo,
      scale
    );
  });

  // Upper-Right Stacked Parameter Boxes (HR, SpO2+PLS, etCO2*+RRc*)
  type RightBoxKind = 'ecg' | 'spo2' | 'etco2';
  const rightBoxes: RightBoxKind[] = [];
  if (settings.channels.ecg) rightBoxes.push('ecg');
  if (settings.channels.spo2) rightBoxes.push('spo2');
  if (settings.channels.etco2) rightBoxes.push('etco2');
  if (rightBoxes.length === 0) rightBoxes.push('ecg');

  const rBoxH = upperH / rightBoxes.length;
  rightBoxes.forEach((rk, idx) => {
    const by = upperY + idx * rBoxH;
    if (rk === 'ecg') {
      drawSiemensHrBox(ctx, rightColX, by, rightColW, rBoxH, vitals, settings, theme, isKo, scale);
    } else if (rk === 'spo2') {
      drawSiemensSpo2Box(
        ctx,
        rightColX,
        by,
        rightColW,
        rBoxH,
        vitals,
        settings,
        theme,
        isKo,
        scale
      );
    } else {
      drawSiemensEtco2Box(
        ctx,
        rightColX,
        by,
        rightColW,
        rBoxH,
        vitals,
        settings,
        theme,
        isKo,
        scale
      );
    }
  });

  // Crisp steel-blue divider between upper waves and upper-right parameter boxes (drawn on top of inverted boxes)
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.beginPath();
  ctx.moveTo(rightColX, upperY);
  ctx.lineTo(rightColX, bottomRowY);
  for (let i = 1; i < rightBoxes.length; i++) {
    const dy = upperY + i * rBoxH;
    ctx.moveTo(rightColX, dy);
    ctx.lineTo(width, dy);
  }
  ctx.stroke();

  // 5. Full-Width Bottom 4-Column Parameter Strip (Ta | RESP | NBP | ART)
  if (hasBottomRow) {
    const cellW = width / bottomCells.length;
    bottomCells.forEach((cell, idx) => {
      const cx = idx * cellW;
      if (cell === 'temp') {
        drawSiemensTempCell(
          ctx,
          cx,
          bottomRowY,
          cellW,
          bottomRowH,
          vitals,
          settings,
          theme,
          isKo,
          scale
        );
      } else if (cell === 'resp') {
        drawSiemensRespCell(
          ctx,
          cx,
          bottomRowY,
          cellW,
          bottomRowH,
          vitals,
          settings,
          theme,
          isKo,
          scale
        );
      } else if (cell === 'nibp') {
        drawSiemensNbpCell(
          ctx,
          cx,
          bottomRowY,
          cellW,
          bottomRowH,
          vitals,
          settings,
          theme,
          isKo,
          scale
        );
      } else if (cell === 'abp') {
        drawSiemensArtCell(
          ctx,
          cx,
          bottomRowY,
          cellW,
          bottomRowH,
          vitals,
          settings,
          theme,
          isKo,
          scale
        );
      }
    });

    // Draw crisp full-width top line and vertical dividers ON TOP of cells (even when inverted yellow/red!)
    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(0, bottomRowY);
    ctx.lineTo(width, bottomRowY);
    for (let idx = 1; idx < bottomCells.length; idx++) {
      const cx = idx * cellW;
      ctx.moveTo(cx, bottomRowY);
      ctx.lineTo(cx, statusY);
    }
    ctx.stroke();
  }

  // 6. Very Bottom Narrow Siemens Status Bar (Left Alarm Strip + Audio Pause + Right Dark Steel-Blue Date/Time Bar)
  drawSiemensBottomStatusBar(
    ctx,
    0,
    statusY,
    width,
    statusH,
    vitals,
    settings,
    theme,
    isKo,
    scale,
    audioPauseRemainingSec
  );

  if (settings.crtEffect) {
    drawCrtOverlay(ctx, width, height);
  }
  ctx.restore();
}

function getSiemensBoxStyle(
  alarmLevel: AlarmLevel,
  defaultColor: string,
  timeSec: number,
  theme: LayoutRenderArgs['theme']
): { bg: string; fg: string; muted: string; inverted: boolean } {
  if (alarmLevel === 'HIGH') {
    const blink = Math.sin(timeSec * Math.PI * 4.2) > -0.35;
    return blink
      ? { bg: theme.colors.alarmHighBg, fg: '#ffffff', muted: '#fee2e2', inverted: true }
      : { bg: '#5a0e0e', fg: '#ffffff', muted: '#fca5a5', inverted: true };
  }
  if (alarmLevel === 'MEDIUM') {
    // Iconic Siemens SC 7000 solid neon-yellow box with crisp black digits!
    return {
      bg: theme.colors.alarmMedBg,
      fg: '#06080a',
      muted: '#1e2420',
      inverted: true,
    };
  }
  if (alarmLevel === 'LOW') {
    return {
      bg: theme.colors.alarmLowBg,
      fg: '#04121a',
      muted: '#0f2938',
      inverted: true,
    };
  }
  return { bg: 'transparent', fg: defaultColor, muted: '#9cb0c4', inverted: false };
}

function drawSiemensWaveRow(
  ctx: CanvasRenderingContext2D,
  ch: WaveChannelKey,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  buffers: LayoutRenderArgs['buffers'],
  isKo: boolean,
  scale: number
): void {
  const color = theme.colors[ch];
  const traceX = x + Math.round(28 * scale);
  const traceW = w - Math.round(36 * scale);
  const traceTop = y + Math.round(14 * scale);
  const traceH = Math.max(26, h - Math.round(24 * scale));

  ctx.save();
  if (ch === 'ecg') {
    // Iconic Siemens SC 7000 square bracket calibration mark `[ 1mV` on left edge!
    const calX = x + Math.round(10 * scale);
    const midY = traceTop + traceH * 0.56;
    const calH = traceH * 0.42;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(calX + Math.round(8 * scale), midY - calH / 2);
    ctx.lineTo(calX, midY - calH / 2);
    ctx.lineTo(calX, midY + calH / 2);
    ctx.lineTo(calX + Math.round(8 * scale), midY + calH / 2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('1mV', calX + Math.round(12 * scale), midY);
  } else if (ch === 'etco2') {
    // Signature Siemens dotted top rail & crisp solid baseline!
    ctx.strokeStyle = '#d4e0ec';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.setLineDash([3 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(x, traceTop + 2 * scale);
    ctx.lineTo(x + w, traceTop + 2 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#d4e0ec';
    ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('50', x + Math.round(8 * scale), traceTop - Math.round(4 * scale));
  } else if (ch === 'spo2') {
    // Crisp solid horizontal bottom baseline right under white Pleth wave (like Siemens_SC_7000.JPG!)
    ctx.strokeStyle = '#9bb0c4';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.beginPath();
    ctx.moveTo(x, traceTop + traceH + Math.round(4 * scale));
    ctx.lineTo(x + w, traceTop + traceH + Math.round(4 * scale));
    ctx.stroke();
  } else if (ch === 'abp') {
    ctx.strokeStyle = 'rgba(255, 66, 66, 0.45)';
    ctx.setLineDash([4 * scale, 5 * scale]);
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.beginPath();
    ctx.moveTo(traceX, traceTop + 4 * scale);
    ctx.lineTo(traceX + traceW, traceTop + 4 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('160', x + Math.round(4 * scale), traceTop);
  }

  drawWaveformTrace(
    ctx,
    ch,
    buffers[ch],
    traceX,
    traceTop,
    traceW,
    traceH,
    vitals,
    settings,
    isKo,
    scale,
    {
      color,
      lineWidth: (ch === 'spo2' ? 3.2 : theme.lineWidth) * scale,
      glow: theme.waveformGlow * scale,
      fillEtco2Alpha: 0,
      showLeadingDot: false,
    }
  );
  ctx.restore();
}

function drawSiemensHrBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('ecg', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.ecg, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(24 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '심박 HR' : 'HR', x + pad, y + pad);

  // Stacked limits at far top-right (just like 170 / 80 in Siemens_SC_7000.JPG!)
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = st.inverted ? st.fg : '#e2e8f0';
  ctx.fillText(String(settings.alarmLimits.hrHigh), x + w - pad, y + pad);
  ctx.fillText(
    String(settings.alarmLimits.hrLow),
    x + w - pad,
    y + pad + Math.round(22 * scale)
  );

  // Giant bold HR digits
  const hrStr = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
  const fontSz = Math.min(Math.round(h * 0.62), Math.round(130 * scale));
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${fontSz}px ${theme.fontNumeric}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(hrStr, x + w - Math.round(76 * scale), y + h * 0.56, w - Math.round(110 * scale));

  // Bottom subtle rhythm tag
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = st.muted;
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(RHYTHM_CATALOG[vitals.rhythm].shortLabel, x + pad, y + h - Math.round(10 * scale));

  // Crisp bottom steel-blue divider
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  ctx.restore();
}

function drawSiemensSpo2Box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('spo2', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.spo2, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  // Upper half: SpO2 + giant value + stacked limits
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(23 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '산소 SpO₂' : 'SpO2', x + pad, y + pad);

  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = st.inverted ? st.fg : '#cbd5e1';
  ctx.fillText(String(settings.alarmLimits.spo2High), x + w - pad, y + pad);
  ctx.fillText(
    String(settings.alarmLimits.spo2Low),
    x + w - pad,
    y + pad + Math.round(20 * scale)
  );

  const spo2Str = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(Math.min(h * 0.42, 92 * scale))}px ${theme.fontNumeric}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(spo2Str, x + w - Math.round(74 * scale), y + h * 0.34);

  // Lower half: PLS + Pulse Rate + stacked limits (exact Siemens_SC_7000.JPG box structure!)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = st.muted;
  ctx.font = `700 ${Math.round(19 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '맥박 PLS' : 'PLS', x + pad, y + h * 0.72);

  const plsStr =
    vitals.displaySpo2 !== null && !vitals.pulseless ? String(vitals.hr) : '---';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(Math.min(h * 0.3, 62 * scale))}px ${theme.fontNumeric}`;
  ctx.textAlign = 'right';
  ctx.fillText(plsStr, x + w - Math.round(74 * scale), y + h * 0.74);

  ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = st.inverted ? st.fg : '#9cb0c4';
  ctx.fillText(String(settings.alarmLimits.hrHigh), x + w - pad, y + h * 0.66);
  ctx.fillText(String(settings.alarmLimits.hrLow), x + w - pad, y + h * 0.8);

  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  ctx.restore();
}

function drawSiemensEtco2Box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('etco2', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.etco2, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '호기말 etCO2*' : 'etCO2*', x + pad, y + Math.round(10 * scale));
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('mmHg', x + pad, y + Math.round(36 * scale));

  // Limits at top-right
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = st.inverted ? st.fg : '#e2e8f0';
  ctx.fillText(String(settings.alarmLimits.etco2High), x + w - pad, y + Math.round(10 * scale));
  ctx.fillText(String(settings.alarmLimits.etco2Low), x + w - pad, y + Math.round(30 * scale));

  // Giant EtCO2 value
  const co2Str = vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(Math.min(h * 0.44, 88 * scale))}px ${theme.fontNumeric}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(co2Str, x + w - Math.round(74 * scale), y + h * 0.34);

  // Bottom sub-row: RRc* & iCO2* (exact Siemens_SC_7000.JPG sub-parameters!)
  const subY = y + h * 0.74;
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('RRc*', x + pad, y + h * 0.56);
  ctx.font = `800 ${Math.round(Math.min(h * 0.22, 42 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText(
    vitals.displayRr !== null ? String(vitals.displayRr) : '---',
    x + pad + Math.round(22 * scale),
    subY + Math.round(8 * scale)
  );

  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('iCO2*', x + w * 0.54, y + h * 0.56);
  ctx.font = `800 ${Math.round(Math.min(h * 0.22, 42 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText('0', x + w * 0.68, subY + Math.round(8 * scale));

  ctx.restore();
}

function drawSiemensTempCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('temp', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.temp, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '체온 Ta' : 'Ta', x + pad, y + Math.round(10 * scale));
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('°C', x + pad, y + Math.round(38 * scale));

  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('39.0', x + w - pad, y + Math.round(10 * scale));
  ctx.fillText('35.0', x + w - pad, y + Math.round(30 * scale));

  ctx.font = `800 ${Math.round(Math.min(h * 0.44, 82 * scale))}px ${theme.fontNumeric}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(vitals.temp.toFixed(1), x + w - Math.round(74 * scale), y + h * 0.4);

  // Subtle Tb sub-row (matching Siemens_SC_7000.JPG bottom-left Ta/Tb!)
  ctx.textAlign = 'left';
  ctx.fillStyle = st.muted;
  ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
  ctx.fillText('Tb', x + pad, y + h * 0.78);
  ctx.textAlign = 'right';
  ctx.fillStyle = st.fg;
  ctx.font = `700 ${Math.round(Math.min(h * 0.24, 42 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText((vitals.temp - 0.3).toFixed(1), x + w - Math.round(74 * scale), y + h * 0.78);
  ctx.restore();
}

function drawSiemensRespCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('resp', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.resp, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '호흡 RESP' : 'RESP', x + pad, y + Math.round(10 * scale));
  ctx.fillStyle = st.muted;
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('ECG', x + pad, y + Math.round(38 * scale));

  ctx.textAlign = 'right';
  ctx.fillStyle = st.inverted ? st.fg : '#e2e8f0';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(String(settings.alarmLimits.rrHigh), x + w - pad, y + Math.round(10 * scale));
  ctx.fillText(String(settings.alarmLimits.rrLow), x + w - pad, y + Math.round(30 * scale));

  const rrStr = vitals.displayRr !== null ? String(vitals.displayRr) : '---';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(Math.min(h * 0.52, 92 * scale))}px ${theme.fontNumeric}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(rrStr, x + w - Math.round(68 * scale), y + h * 0.52);

  if (vitals.rr === 0) {
    ctx.textAlign = 'left';
    ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '무호흡' : 'APNEA', x + pad, y + h * 0.8);
  }
  ctx.restore();
}

function drawSiemensNbpCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('nibp', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, theme.colors.nibp, vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '혈압 NBP' : 'NBP', x + pad, y + Math.round(10 * scale));
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText(
    vitals.nibpMeasuring ? `CUFF ${vitals.nibpCuffPressure}` : 'mmHg',
    x + pad,
    y + Math.round(38 * scale)
  );

  // Systolic / Diastolic + MAP — horizontal layout when cell is ultra-wide (e.g., Ambulance mode), stacked in 4-col ICU mode
  const sysStr = vitals.nibpSys > 0 ? String(vitals.nibpSys) : '---';
  const diaStr = vitals.nibpDia > 0 ? String(vitals.nibpDia) : '---';
  const mapStr = vitals.nibpMap > 0 ? String(vitals.nibpMap) : '---';

  if (w > 640 * scale) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.fg;
    ctx.font = `800 ${Math.round(Math.min(h * 0.56, 108 * scale))}px ${theme.fontNumeric}`;
    const bpText = `${sysStr} / ${diaStr}`;
    const valX = x + Math.round(210 * scale);
    ctx.fillText(bpText, valX, y + h * 0.54);
    const bpW = ctx.measureText(bpText).width;

    ctx.fillStyle = st.muted;
    ctx.font = `800 ${Math.round(Math.min(h * 0.34, 58 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(`(${mapStr})`, valX + bpW + Math.round(34 * scale), y + h * 0.58);

    // Subtle right-aligned Auto interval tag in wide mode
    ctx.textAlign = 'right';
    ctx.font = `700 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      vitals.nibpMeasuring ? `CUFF ${vitals.nibpCuffPressure} mmHg` : 'AUTO 15m',
      x + w - Math.round(24 * scale),
      y + h * 0.54
    );
  } else {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.fg;
    ctx.font = `800 ${Math.round(Math.min(h * 0.38, 72 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(sysStr, x + w - Math.round(36 * scale), y + h * 0.34);

    ctx.font = `800 ${Math.round(Math.min(h * 0.34, 62 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(diaStr, x + w - Math.round(36 * scale), y + h * 0.75);

    ctx.textAlign = 'left';
    ctx.fillStyle = st.muted;
    ctx.font = `800 ${Math.round(Math.min(h * 0.22, 38 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(`(${mapStr})`, x + pad, y + h * 0.78);
  }

  if (vitals.nibpMeasuring) {
    const bw = w - pad * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + pad, y + h - Math.round(12 * scale), bw, Math.round(6 * scale));
    ctx.fillStyle = st.fg;
    ctx.fillRect(
      x + pad,
      y + h - Math.round(12 * scale),
      bw * Math.min(1, vitals.nibpCuffPressure / 200),
      Math.round(6 * scale)
    );
  }
  ctx.restore();
}

function drawSiemensArtCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  const alarmLvl = getParameterAlarmLevel('abp', vitals, settings);
  const st = getSiemensBoxStyle(alarmLvl, '#f4f7fb', vitals.timeSec, theme);
  const pad = Math.round(14 * scale);

  ctx.save();
  if (st.inverted) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }

  // Exact Siemens_SC_7000.JPG bottom-right ART cell:
  // Top-left: ART / mmHg, Top-right: giant Systolic + stacked limits,
  // Bottom-left: MAP, Bottom-right: Diastolic!
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = st.fg;
  ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '동맥압 ART' : 'ART', x + pad, y + Math.round(10 * scale));
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText('mmHg', x + pad, y + Math.round(38 * scale));

  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = st.inverted ? st.fg : '#e2e8f0';
  ctx.fillText(String(settings.alarmLimits.abpSysHigh), x + w - pad, y + Math.round(10 * scale));
  ctx.fillText(String(settings.alarmLimits.abpSysLow), x + w - pad, y + Math.round(30 * scale));

  const sysStr = vitals.displayAbp ? String(vitals.abpSys) : '---';
  const diaStr = vitals.displayAbp ? String(vitals.abpDia) : '---';
  const mapStr = vitals.displayAbp ? String(vitals.abpMap) : '---';

  ctx.fillStyle = st.fg;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(Math.min(h * 0.4, 76 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText(sysStr, x + w - Math.round(68 * scale), y + h * 0.34);

  ctx.font = `800 ${Math.round(Math.min(h * 0.36, 68 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText(diaStr, x + w - Math.round(68 * scale), y + h * 0.76);

  ctx.textAlign = 'left';
  ctx.font = `800 ${Math.round(Math.min(h * 0.24, 42 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText(mapStr, x + pad, y + h * 0.78);
  ctx.restore();
}

function drawSiemensBottomStatusBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number,
  audioPauseRemainingSec: number
): void {
  ctx.save();
  // Dark steel-blue full-width footer bar
  ctx.fillStyle = theme.footerBg;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  // Left ~46% Alarm Message Banner (exact match to yellow "RESP < 21" strip at bottom-left of Siemens_SC_7000.JPG!)
  const leftW = Math.round(w * 0.46);
  const topAlarm = vitals.alarms[0];
  if (topAlarm) {
    const blink =
      topAlarm.level === 'HIGH'
        ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
        : true;
    ctx.fillStyle =
      topAlarm.level === 'HIGH'
        ? blink
          ? theme.colors.alarmHighBg
          : '#6b1015'
        : topAlarm.level === 'MEDIUM'
          ? theme.colors.alarmMedBg
          : theme.colors.alarmLowBg;
    ctx.fillRect(x + Math.round(4 * scale), y + Math.round(4 * scale), leftW - Math.round(8 * scale), h - Math.round(8 * scale));

    ctx.fillStyle = topAlarm.level === 'HIGH' ? '#ffffff' : '#06080a';
    ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topAlarm.messageKo : topAlarm.messageEn,
      x + Math.round(20 * scale),
      y + h / 2,
      leftW - Math.round(36 * scale)
    );
  } else {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${RHYTHM_CATALOG[vitals.rhythm].shortLabel}  ·  ${settings.sweepSpeed} mm/s`,
      x + Math.round(20 * scale),
      y + h / 2
    );
  }

  // Center-right Audio Pause badge when 2-min silence is active
  if (audioPauseRemainingSec > 0) {
    drawAudioPauseBadge(
      ctx,
      x + leftW + Math.round(12 * scale),
      y + Math.round(8 * scale),
      h - Math.round(16 * scale),
      audioPauseRemainingSec,
      isKo,
      scale,
      theme.fontUi
    );
  }

  // Right: Crisp Siemens Date + Time ("25-Apr-2011  17:10")
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${formatDateStamp('siemens')}   ${formatClock(settings, vitals.timeSec)}`,
    x + w - Math.round(22 * scale),
    y + h / 2
  );
  ctx.restore();
}
