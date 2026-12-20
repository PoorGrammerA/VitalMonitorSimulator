import { RHYTHM_CATALOG } from '../../types/vital';
import {
  LayoutRenderArgs,
  WaveChannelKey,
  drawAlarmLamp,
  drawAudioPauseBadge,
  drawBatteryIcon,
  drawCrtOverlay,
  drawGrid,
  drawRoundedRect,
  drawWaveformTrace,
  formatClock,
  formatPauseClock,
  getActiveWaveChannels,
  getParameterAlarmLevel,
  getPatientModeLabel,
} from './shared';

/**
 * Authentic Mindray BeneVision N12 Layout (calibrated from BeneVision_N12.JPG):
 * - Sleek dark charcoal-slate top bar (#232830) with adult icon, patient info, slim yellow/red alarm strip,
 *   alarm-pause badge, WiFi + battery icons, and clock
 * - Pure matte black borderless main canvas with ultra-thin horizontal hairlines ONLY
 * - Left waveforms (~61%) + Right sleek LEFT-ALIGNED tall numerics (~39%):
 *   - Vertical white/aqua pulse-amplitude bar directly beside SpO2 value (`98 |`) + PR / PI right sub-column
 *   - Signature Mindray SINGLE-DIGIT ALARM HIGHLIGHT BOX (e.g., `[130] / 60 (80)` on alarm violation!)
 * - Crisp lower horizontal parameter strip: white Temp (T1 / T2 / ΔT) | Rhythm/PI | white NIBP (@time, interval, Sys/Dia (MAP))
 * - Iconic bottom row of 10 sleek dark-metallic glossy icon+label touchscreen buttons
 *   (More, Alarm Reset, Audio Pause, NIBP Measure, NIBP STAT, Display Setup, Review, Alarm Setup, Standby, Menu)
 */
export function renderMindrayLayout(args: LayoutRenderArgs): void {
  const {
    ctx,
    width,
    height,
    vitals,
    settings,
    theme,
    isKo,
    buffers,
    heartBeatFlash,
    audioPauseRemainingSec,
  } = args;
  const scale = width / 1920;

  ctx.save();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // 1. Top Alarm Lamp
  const lampH = Math.round(5 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  // 2. Sleek Dark Charcoal Top Status Bar (matching BeneVision_N12.JPG)
  const headerH = Math.round(62 * scale);
  const headerY = lampH;
  const hGrad = ctx.createLinearGradient(0, headerY, 0, headerY + headerH);
  hGrad.addColorStop(0, '#2e343e');
  hGrad.addColorStop(1, '#1c2028');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, headerY, width, headerH);
  ctx.fillStyle = '#3c4350';
  ctx.fillRect(0, headerY + headerH - Math.round(1.5 * scale), width, Math.round(1.5 * scale));

  const padX = Math.round(18 * scale);

  // Left: Patient silhouette icon + Adu/Ped/Neo + stacked config/patient info
  const iconX = padX + Math.round(10 * scale);
  const iconY = headerY + Math.round(18 * scale);
  ctx.fillStyle =
    settings.patientMode === 'neonate'
      ? '#f9a8d4'
      : settings.patientMode === 'pediatric'
        ? '#67e8f9'
        : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(iconX, iconY, Math.round(6 * scale), 0, Math.PI * 2);
  ctx.fill();
  drawRoundedRect(ctx, iconX - Math.round(8 * scale), iconY + Math.round(8 * scale), Math.round(16 * scale), Math.round(16 * scale), Math.round(4 * scale));
  ctx.fill();
  ctx.font = `700 ${Math.round(12 * scale)}px ${theme.fontUi}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(
    getPatientModeLabel(settings.patientMode, isKo, 'short'),
    iconX,
    iconY + Math.round(27 * scale)
  );

  const txtX = padX + Math.round(34 * scale);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  const brandLine = settings.showBrandLogo
    ? `${settings.customBrandName.trim() || theme.defaultBrandText} · ${isKo ? 'ICU 기본 구성' : 'ICU Default Configuration'}`
    : isKo
      ? 'ICU 기본 구성'
      : 'ICU Default Configuration';
  ctx.fillText(brandLine, txtX, headerY + headerH * 0.3);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(19 * scale)}px ${theme.fontUi}`;
  ctx.fillText(
    `${settings.patientMeta || 'ICU-01'}   ${settings.patientName || 'PATIENT'}`,
    txtX,
    headerY + headerH * 0.72
  );

  // Center-Right: Slim Mindray Rectangular Alarm Strip + Red Alarm Pause Icon Badge
  const alarmX = Math.round(width * 0.56);
  const alarmW = Math.round(width * 0.27);
  const alarmH = Math.round(36 * scale);
  const alarmY = headerY + Math.round((headerH - alarmH) / 2);
  const topAlarm = vitals.alarms[0];

  if (topAlarm) {
    const blink =
      topAlarm.level === 'HIGH'
        ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
        : topAlarm.level === 'MEDIUM'
          ? Math.sin(vitals.timeSec * Math.PI * 2.0) > -0.35
          : true;
    const bg =
      topAlarm.level === 'HIGH'
        ? blink
          ? theme.colors.alarmHighBg
          : '#6b1015'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? theme.colors.alarmMedBg
            : '#736e12'
          : theme.colors.alarmLowBg;
    const fg =
      topAlarm.level === 'HIGH'
        ? '#ffffff'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? '#080a0d'
            : '#fef08a'
          : '#04121a';

    drawRoundedRect(ctx, alarmX, alarmY, alarmW, alarmH, Math.round(3 * scale));
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(20 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topAlarm.messageKo : topAlarm.messageEn,
      alarmX + Math.round(14 * scale),
      headerY + headerH / 2,
      alarmW - Math.round(24 * scale)
    );
  }

  // Small alarm/pause status badge right beside alarm bar
  const bellX = alarmX + alarmW + Math.round(10 * scale);
  if (audioPauseRemainingSec > 0) {
    drawAudioPauseBadge(
      ctx,
      topAlarm ? Math.round(width * 0.34) : alarmX,
      alarmY,
      alarmH,
      audioPauseRemainingSec,
      isKo,
      scale * 0.9,
      theme.fontUi
    );
  }
  drawRoundedRect(ctx, bellX, alarmY, alarmH, alarmH, Math.round(4 * scale));
  ctx.fillStyle =
    audioPauseRemainingSec > 0 ? '#facc15' : topAlarm ? '#c84b3c' : '#353d49';
  ctx.fill();
  ctx.fillStyle = audioPauseRemainingSec > 0 ? '#09090b' : '#ffffff';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(
    audioPauseRemainingSec > 0 ? formatPauseClock(audioPauseRemainingSec).slice(3) : '▲',
    bellX + alarmH / 2,
    headerY + headerH / 2
  );

  // Far-Right: WiFi + Battery on top, Clock below
  drawBatteryIcon(
    ctx,
    width - padX - Math.round(38 * scale),
    headerY + Math.round(10 * scale),
    Math.round(36 * scale),
    Math.round(16 * scale),
    0.92,
    '#cbd5e1',
    '#84cc16'
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `700 ${Math.round(21 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(formatClock(settings, vitals.timeSec), width - padX, headerY + headerH * 0.72);

  // 3. Bottom Iconic 10-Button Glossy Metallic Icon+Label Softkey Row
  const softkeyH = Math.round(80 * scale);
  const softkeyY = height - softkeyH;
  drawMindraySoftkeys(ctx, 0, softkeyY, width, softkeyH, isKo, scale, theme.fontUi);

  // 4. Lower Parameter Strip (white Temp | Rhythm/PI | white NIBP) directly above softkeys
  const hasLowerStrip = settings.channels.temp || settings.channels.nibp;
  const lowerStripH = hasLowerStrip ? Math.round(126 * scale) : 0;
  const lowerY = softkeyY - lowerStripH;

  // 5. Main Clinical Area: Left Waveforms (~60.5%), Right Borderless Hairline Numerics (~39.5%)
  const bodyY = headerY + headerH + Math.round(4 * scale);
  const bodyH = lowerY - bodyY - Math.round(4 * scale);

  const waveColX = Math.round(14 * scale);
  const waveColW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.56 : 0.595));
  const numColX = waveColX + waveColW + Math.round(14 * scale);
  const numColW = width - numColX - Math.round(18 * scale);

  if (settings.showGrid) {
    drawGrid(ctx, waveColX, bodyY, waveColW, bodyH, theme, scale);
  }

  // Mindray BeneVision N12 exact waveform order: ECG, Pleth, Art, CO2, Resp
  const activeWaves = getActiveWaveChannels(settings, ['ecg', 'spo2', 'abp', 'etco2', 'resp']);
  const rowH = bodyH / activeWaves.length;

  activeWaves.forEach((ch, idx) => {
    const ry = bodyY + idx * rowH;

    // Ultra-thin dark hairline row divider across full width (Mindray signature!)
    if (idx > 0) {
      ctx.strokeStyle = theme.dividerColor;
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.beginPath();
      ctx.moveTo(waveColX, ry);
      ctx.lineTo(width - Math.round(18 * scale), ry);
      ctx.stroke();
    }

    drawMindrayWaveRow(ctx, ch, waveColX, ry, waveColW, rowH, vitals, settings, theme, buffers, isKo, scale);
    drawMindrayNumericRow(ctx, ch, numColX, ry, numColW, rowH, vitals, settings, theme, isKo, scale, heartBeatFlash);
  });

  // 6. Lower Parameter Strip (Temp | Rhythm/PI | NIBP)
  if (hasLowerStrip) {
    drawMindrayLowerStrip(
      ctx,
      waveColX,
      lowerY,
      width - waveColX - Math.round(18 * scale),
      lowerStripH,
      numColX,
      vitals,
      settings,
      theme,
      isKo,
      scale
    );
  }

  if (settings.crtEffect) {
    drawCrtOverlay(ctx, width, height);
  }
  ctx.restore();
}

function drawMindrayWaveRow(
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
  ctx.save();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
  const lbl =
    ch === 'ecg'
      ? isKo
        ? `심전도 ${settings.ecgLeadLabel}`
        : `${settings.ecgLeadLabel}   ×1   Diag`
      : ch === 'spo2'
        ? isKo
          ? '맥파 Pleth'
          : 'Pleth'
        : ch === 'abp'
          ? isKo
            ? '동맥압 Art'
            : 'Art'
          : ch === 'etco2'
            ? 'CO2  50'
            : isKo
              ? '호흡 Resp'
              : 'Resp';
  ctx.fillText(lbl, x + Math.round(4 * scale), y + Math.round(6 * scale));

  const traceX = x + Math.round(38 * scale);
  const traceW = w - Math.round(46 * scale);
  const traceTop = y + Math.round(24 * scale);
  const traceH = Math.max(26, h - Math.round(32 * scale));

  if (ch === 'ecg') {
    const calX = x + Math.round(14 * scale);
    const midY = traceTop + traceH * 0.56;
    const calH = traceH * 0.34;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(calX, midY - calH / 2);
    ctx.lineTo(calX, midY + calH / 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(11 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('1mV', x + Math.round(2 * scale), midY + calH / 2 + Math.round(3 * scale));
  } else if (ch === 'etco2' || ch === 'abp') {
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.setLineDash([3 * scale, 5 * scale]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(traceX, traceTop + Math.round(3 * scale));
    ctx.lineTo(traceX + traceW, traceTop + Math.round(3 * scale));
    ctx.stroke();
    ctx.setLineDash([]);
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
      lineWidth: theme.lineWidth * scale,
      glow: theme.waveformGlow * scale,
      fillEtco2Alpha: 0,
      showLeadingDot: false,
    }
  );
  ctx.restore();
}

function drawMindrayNumericRow(
  ctx: CanvasRenderingContext2D,
  ch: WaveChannelKey,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number,
  heartBeatFlash: number
): void {
  const color = theme.colors[ch];
  const alarmLvl = getParameterAlarmLevel(ch, vitals, settings);
  ctx.save();

  let title = '';
  let unit = '';
  let hi = '';
  let lo = '';
  const lim = settings.alarmLimits;
  if (ch === 'ecg') {
    title = isKo ? '심박' : 'ECG';
    unit = 'bpm';
    hi = String(lim.hrHigh);
    lo = String(lim.hrLow);
  } else if (ch === 'spo2') {
    title = 'SpO2';
    unit = '%';
    hi = String(lim.spo2High);
    lo = String(lim.spo2Low);
  } else if (ch === 'abp') {
    title = isKo ? '동맥압' : 'Art';
    unit = 'mmHg';
    hi = String(lim.abpSysHigh);
    lo = String(lim.abpSysLow);
  } else if (ch === 'etco2') {
    title = 'CO2';
    unit = 'mmHg';
    hi = String(lim.etco2High);
    lo = String(lim.etco2Low);
  } else {
    title = isKo ? '호흡' : 'Resp';
    unit = 'rpm';
    hi = String(lim.rrHigh);
    lo = String(lim.rrLow);
  }

  // Left slim metadata column: Label / Unit at top, tiny alarm limits at bottom
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText(title, x, y + Math.round(8 * scale));

  ctx.fillStyle = theme.textMuted;
  ctx.font = `600 ${Math.round(13 * scale)}px ${theme.fontUi}`;
  ctx.fillText(unit, x, y + Math.round(28 * scale));

  ctx.font = `600 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'bottom';
  ctx.fillText(hi, x + Math.round(26 * scale), y + h - Math.round(24 * scale));
  ctx.fillText(lo, x + Math.round(26 * scale), y + h - Math.round(8 * scale));

  const valX = x + Math.round(92 * scale);
  const midY = y + h * 0.54;
  const subColX = x + Math.round(w * 0.68);

  const drawAlarmPillValue = (
    text: string,
    px: number,
    py: number,
    fontPx: number,
    shouldHighlight: boolean,
    maxW?: number
  ): number => {
    ctx.font = `600 ${fontPx}px ${theme.fontNumeric}`;
    const rawW = ctx.measureText(text).width;
    const drawW = maxW ? Math.min(rawW, maxW) : rawW;

    if (shouldHighlight && (alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM')) {
      const blink =
        alarmLvl === 'HIGH'
          ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
          : true;
      const boxBg =
        alarmLvl === 'HIGH'
          ? blink
            ? theme.colors.alarmHighBg
            : '#6b1015'
          : theme.colors.alarmMedBg;
      const boxFg = alarmLvl === 'HIGH' ? '#ffffff' : '#080a0d';
      const padH = Math.round(8 * scale);
      const boxH = Math.round(fontPx * 0.96);
      drawRoundedRect(ctx, px - padH, py - boxH / 2, drawW + padH * 2, boxH, Math.round(4 * scale));
      ctx.fillStyle = boxBg;
      ctx.fill();
      ctx.fillStyle = boxFg;
    } else {
      ctx.fillStyle = color;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (maxW) {
      ctx.fillText(text, px, py, maxW);
    } else {
      ctx.fillText(text, px, py);
    }
    return drawW;
  };

  if (ch === 'ecg') {
    const val = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
    const fSz = Math.min(Math.round(h * 0.78), Math.round(126 * scale));
    const rw = drawAlarmPillValue(val, valX, midY, fSz, alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM', w * 0.45);

    // Subtle green beat icon beside HR
    if (!vitals.artifacts.ecgLeadOff) {
      ctx.fillStyle = `rgba(92, 230, 46, ${(0.25 + heartBeatFlash * 0.75).toFixed(2)})`;
      ctx.font = `700 ${Math.round(22 * scale)}px ${theme.fontUi}`;
      ctx.fillText('♥', valX + rw + Math.round(14 * scale), y + Math.round(28 * scale));
    }

    // Right sub-column: PVCs & ST (matching BeneVision_N12.JPG!)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
    ctx.fillText('PVCs', subColX, y + h * 0.34);
    ctx.fillText('ST-II', subColX, y + h * 0.7);

    const pvcCount =
      vitals.rhythm === 'PVC'
        ? Math.max(8, Math.round((vitals.hr || 84) / 3))
        : vitals.artifacts.pvcActive
          ? Math.max(4, Math.round((vitals.hr || 76) / 4))
          : 0;
    ctx.textAlign = 'right';
    ctx.font = `600 ${Math.round(28 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText(String(pvcCount), x + w - Math.round(8 * scale), y + h * 0.34);
    ctx.font = `600 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `${vitals.stElevation >= 0 ? '+' : ''}${vitals.stElevation.toFixed(2)}`,
      x + w - Math.round(8 * scale),
      y + h * 0.7
    );
  } else if (ch === 'spo2') {
    const val = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
    const fSz = Math.min(Math.round(h * 0.72), Math.round(104 * scale));
    const rw = drawAlarmPillValue(val, valX, midY, fSz, alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM', w * 0.36);

    // Signature Mindray vertical pulse-amplitude bar right next to SpO2 (`98 |`)!
    const barX = valX + rw + Math.round(14 * scale);
    const barH = Math.round(h * 0.62);
    const barY = midY - barH / 2;
    const barW = Math.round(10 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(barX, barY, barW, barH);
    const fillPct = vitals.artifacts.spo2SensorOff
      ? 0
      : Math.max(0.1, Math.min(1, vitals.perfusionIndex * (0.65 + heartBeatFlash * 0.35)));
    ctx.fillStyle = color;
    ctx.fillRect(barX, barY + barH * (1 - fillPct), barW, barH * fillPct);

    // Right sub-column: PR & PI
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
    ctx.fillText('PR', subColX, y + h * 0.36);
    ctx.fillText('PI', subColX, y + h * 0.7);
    ctx.textAlign = 'right';
    ctx.font = `600 ${Math.round(26 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText(
      vitals.displaySpo2 !== null && !vitals.pulseless ? String(vitals.hr) : '---',
      x + w - Math.round(8 * scale),
      y + h * 0.36
    );
    ctx.fillText(
      vitals.artifacts.spo2SensorOff ? '---' : (vitals.perfusionIndex * 10).toFixed(1),
      x + w - Math.round(8 * scale),
      y + h * 0.7
    );
  } else if (ch === 'abp') {
    // Signature Mindray SINGLE-VALUE alarm pill (`[130] / 60 (80)`) just like BeneVision_N12.JPG!
    const fSz = Math.min(Math.round(h * 0.56), Math.round(78 * scale));
    const sysText = vitals.displayAbp ? String(vitals.abpSys) : '---';
    const diaText = vitals.displayAbp ? ` / ${vitals.abpDia}` : ' / ---';
    const mapText = vitals.displayAbp ? ` (${vitals.abpMap})` : ' (---)';

    const sysViolates =
      vitals.displayAbp &&
      (vitals.abpSys < settings.alarmLimits.abpSysLow ||
        vitals.abpSys > settings.alarmLimits.abpSysHigh);
    const sw = drawAlarmPillValue(sysText, valX, midY, fSz, sysViolates || alarmLvl === 'HIGH');

    ctx.fillStyle = color;
    ctx.font = `600 ${fSz}px ${theme.fontNumeric}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(diaText, valX + sw + Math.round(4 * scale), midY);
    const dw = ctx.measureText(diaText).width;

    ctx.font = `600 ${Math.round(fSz * 0.62)}px ${theme.fontNumeric}`;
    ctx.fillText(mapText, valX + sw + dw + Math.round(12 * scale), midY + Math.round(4 * scale));
  } else if (ch === 'etco2') {
    const val = vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---';
    const fSz = Math.min(Math.round(h * 0.72), Math.round(96 * scale));
    drawAlarmPillValue(val, valX, midY, fSz, alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM');

    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
    ctx.fillText('Fi', subColX, y + h * 0.36);
    ctx.fillText('awRR', subColX, y + h * 0.7);
    ctx.textAlign = 'right';
    ctx.font = `600 ${Math.round(25 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText('0', x + w - Math.round(8 * scale), y + h * 0.36);
    ctx.fillText(
      vitals.displayRr !== null ? String(vitals.displayRr) : '---',
      x + w - Math.round(8 * scale),
      y + h * 0.7
    );
  } else {
    const val = vitals.displayRr !== null ? String(vitals.displayRr) : '---';
    const fSz = Math.min(Math.round(h * 0.72), Math.round(96 * scale));
    drawAlarmPillValue(val, valX, midY, fSz, alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM');
  }

  ctx.restore();
}

function drawMindrayLowerStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  numColX: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  ctx.save();
  // Top hairline across lower strip (bright white-gray on NIBP side, subtle gray on left — exact BeneVision_N12.JPG!)
  ctx.strokeStyle = '#323844';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(numColX, y);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(numColX, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  // 1. Left: Temp (T1 / T2 / ΔT in clean white!)
  if (settings.channels.temp) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '체온 Temp' : 'Temp', x + Math.round(6 * scale), y + Math.round(10 * scale));
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(13 * scale)}px ${theme.fontUi}`;
    ctx.fillText('°C', x + Math.round(6 * scale), y + Math.round(32 * scale));

    ctx.textBaseline = 'middle';
    const ty = y + h * 0.64;
    const t2 = vitals.temp - 0.3;
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(14 * scale)}px ${theme.fontUi}`;
    ctx.fillText('T1', x + Math.round(78 * scale), ty + Math.round(8 * scale));
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(48 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText(vitals.temp.toFixed(1), x + Math.round(104 * scale), ty);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(14 * scale)}px ${theme.fontUi}`;
    ctx.fillText('T2', x + Math.round(234 * scale), ty + Math.round(8 * scale));
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(48 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText(t2.toFixed(1), x + Math.round(260 * scale), ty);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(14 * scale)}px ${theme.fontUi}`;
    ctx.fillText('ΔT', x + Math.round(390 * scale), ty + Math.round(8 * scale));
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(44 * scale)}px ${theme.fontNumeric}`;
    ctx.fillText('0.3', x + Math.round(418 * scale), ty);
  }

  // 2. Center: Compact Rhythm / Perfusion Summary block (echoing ScvO2 block in BeneVision_N12.JPG)
  const midX = x + Math.round(w * 0.33);
  if (midX + Math.round(180 * scale) < numColX) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '리듬 분석' : 'Rhythm', midX, y + Math.round(10 * scale));
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(`PI ${(vitals.perfusionIndex * 10).toFixed(1)}`, midX, y + Math.round(32 * scale));

    const rInfo = RHYTHM_CATALOG[vitals.rhythm];
    ctx.fillStyle =
      vitals.highestAlarmLevel === 'HIGH'
        ? '#f87171'
        : vitals.highestAlarmLevel === 'MEDIUM'
          ? '#f2e846'
          : '#f4f7fa';
    ctx.font = `700 ${Math.round(34 * scale)}px ${theme.fontUi}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? rInfo.nameKo : rInfo.shortLabel,
      midX + Math.round(78 * scale),
      y + h * 0.62,
      numColX - midX - Math.round(98 * scale)
    );
  }

  // 3. Right: Clean Crisp White NIBP Block (exact BeneVision_N12.JPG bottom-right!)
  if (settings.channels.nibp) {
    const nx = numColX;
    const nw = x + w - nx;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.fillText('NIBP', nx, y + Math.round(10 * scale));
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(13 * scale)}px ${theme.fontUi}`;
    ctx.fillText('mmHg', nx, y + Math.round(32 * scale));

    // Tiny @timestamp · countdown · 15min meta line right above NIBP digits!
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
    const metaLine = vitals.nibpMeasuring
      ? isKo
        ? `커프 가압 중 ${vitals.nibpCuffPressure} mmHg`
        : `CUFF ${vitals.nibpCuffPressure} mmHg`
      : `@${formatClock(settings, vitals.nibpLastTimestampSec).slice(0, 5)}    15min`;
    ctx.fillText(metaLine, nx + Math.round(92 * scale), y + Math.round(10 * scale));

    const bpStr = vitals.nibpSys > 0 ? `${vitals.nibpSys}/${vitals.nibpDia}` : '---/---';
    const mapStr = vitals.nibpMap > 0 ? `(${vitals.nibpMap})` : '(---)';

    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(Math.min(h * 0.52, 62 * scale))}px ${theme.fontNumeric}`;
    ctx.textBaseline = 'middle';
    const valStartX = nx + Math.round(92 * scale);
    ctx.fillText(bpStr, valStartX, y + h * 0.64);
    const bpW = ctx.measureText(bpStr).width;

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 ${Math.round(Math.min(h * 0.36, 42 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(mapStr, valStartX + bpW + Math.round(20 * scale), y + h * 0.66);

    // Tiny stacked limits at far right
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(String(settings.alarmLimits.abpSysHigh), nx + nw - Math.round(6 * scale), y + h * 0.52);
    ctx.fillText(String(settings.alarmLimits.abpSysLow), nx + nw - Math.round(6 * scale), y + h * 0.74);
  }
  ctx.restore();
}

function drawMindraySoftkeys(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isKo: boolean,
  scale: number,
  fontUi: string
): void {
  ctx.save();
  ctx.fillStyle = '#12151a';
  ctx.fillRect(x, y, w, h);

  const keys: Array<{
    label: string;
    icon: string;
    vector?: 'power' | 'mute';
    tint?: string;
  }> = isKo
    ? [
        { label: '더보기', icon: '⋯' },
        { label: '알람 리셋', icon: '✓', tint: '#facc15' },
        { label: '음소거', icon: '', vector: 'mute', tint: '#facc15' },
        { label: 'NIBP 측정', icon: '◎' },
        { label: 'NIBP 연속', icon: '↻' },
        { label: '화면 설정', icon: '▣' },
        { label: '리뷰', icon: '▤' },
        { label: '알람 설정', icon: '△' },
        { label: '대기 모드', icon: '', vector: 'power' },
        { label: '메뉴', icon: '☰' },
      ]
    : [
        { label: 'More', icon: '⋯' },
        { label: 'Alarm Reset', icon: '✓', tint: '#facc15' },
        { label: 'Audio Pause', icon: '', vector: 'mute', tint: '#facc15' },
        { label: 'NIBP Measure', icon: '◎' },
        { label: 'NIBP STAT', icon: '↻' },
        { label: 'Display Setup', icon: '▣' },
        { label: 'Review', icon: '▤' },
        { label: 'Alarm Setup', icon: '△' },
        { label: 'Standby', icon: '', vector: 'power' },
        { label: 'Menu', icon: '☰' },
      ];

  const pad = Math.round(6 * scale);
  const gap = Math.round(3 * scale);
  const keyW = (w - pad * 2 - gap * (keys.length - 1)) / keys.length;
  const keyH = h - pad * 2;
  const keyY = y + pad;

  keys.forEach((k, idx) => {
    const kx = x + pad + idx * (keyW + gap);
    const grad = ctx.createLinearGradient(kx, keyY, kx, keyY + keyH);
    grad.addColorStop(0, '#505763');
    grad.addColorStop(0.45, '#343a44');
    grad.addColorStop(1, '#22262e');
    drawRoundedRect(ctx, kx, keyY, keyW, keyH, Math.round(4 * scale));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#636c7a';
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.stroke();

    // Icon on top half (crisp canvas vector icons for Standby & Audio Pause to avoid OS glyph/emoji mismatches)
    const icx = kx + keyW / 2;
    const icy = keyY + keyH * 0.36;
    const iconCol = k.tint ?? '#e2e8f0';

    if (k.vector === 'power') {
      const r = Math.round(10 * scale);
      ctx.strokeStyle = iconCol;
      ctx.lineWidth = Math.max(1.8, 2.4 * scale);
      ctx.beginPath();
      ctx.arc(icx, icy + Math.round(1 * scale), r, -Math.PI * 0.25, Math.PI * 1.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(icx, icy - r - Math.round(2 * scale));
      ctx.lineTo(icx, icy + Math.round(1 * scale));
      ctx.stroke();
    } else if (k.vector === 'mute') {
      // Crisp crossed alarm bell vector icon
      const r = Math.round(9 * scale);
      ctx.strokeStyle = iconCol;
      ctx.lineWidth = Math.max(1.6, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(icx - r, icy + r * 0.75);
      ctx.lineTo(icx + r, icy + r * 0.75);
      ctx.moveTo(icx - r * 0.75, icy + r * 0.75);
      ctx.arc(icx, icy - r * 0.1, r * 0.72, Math.PI, 0);
      ctx.lineTo(icx + r * 0.75, icy + r * 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(icx - r * 1.05, icy - r * 0.9);
      ctx.lineTo(icx + r * 1.05, icy + r * 1.05);
      ctx.stroke();
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = iconCol;
      ctx.font = `700 ${Math.round(24 * scale)}px ${fontUi}`;
      ctx.fillText(k.icon, icx, icy);
    }

    // Crisp label below
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = k.tint ?? '#f1f5f9';
    ctx.font = `600 ${Math.round(14 * scale)}px ${fontUi}`;
    ctx.fillText(k.label, kx + keyW / 2, keyY + keyH * 0.76, keyW - Math.round(10 * scale));
  });
  ctx.restore();
}
