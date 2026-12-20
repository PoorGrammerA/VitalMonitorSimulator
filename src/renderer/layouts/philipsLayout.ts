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
  formatDateStamp,
  formatPauseClock,
  getActiveWaveChannels,
  getParameterAlarmLevel,
  getPatientModeLabel,
} from './shared';

/**
 * Authentic Philips IntelliVue MP70 Layout (calibrated from Philips_intellivue.JPG):
 * - Signature medium-gray flat top status bar with white patient/mode/date/screen info
 * - Directly underneath: crisp bright Cyan (technical INOP) & Red/Yellow (physiological) rectangular alarm blocks
 * - Pure black borderless main field: left waveforms (~60%) with inline color scale rails,
 *   right borderless left-aligned giant numerics (~40%) with Philips alarm-indicator squares & inline ST/Pulse blocks
 * - Lower-left pure black strip: signature bright Magenta NBP + Pale Lime Temp + status timer
 * - Iconic bottom Philips touchscreen softkey row: 2 warm yellow alarm keys + bright silver-white keys + vibrant blue Main Screen key
 */
export function renderPhilipsLayout(args: LayoutRenderArgs): void {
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

  // 1. Subtle top bezel alarm lamp strip
  const lampH = Math.round(5 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  // 2. Signature Philips Medium-Gray Top Status Bar
  const topBarH = Math.round(48 * scale);
  const topBarY = lampH;
  ctx.fillStyle = theme.headerBg;
  ctx.fillRect(0, topBarY, width, topBarH);

  // Subtle bottom bevel line under gray top bar
  ctx.fillStyle = '#8b939e';
  ctx.fillRect(0, topBarY, width, Math.max(1, Math.round(1.5 * scale)));
  ctx.fillStyle = '#383e47';
  ctx.fillRect(0, topBarY + topBarH - Math.round(2 * scale), width, Math.round(2 * scale));

  const padX = Math.round(20 * scale);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const topMidY = topBarY + topBarH / 2;

  let hx = padX;
  if (settings.showBrandLogo) {
    const brand = settings.customBrandName.trim() || theme.defaultBrandText;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `800 ${Math.round(20 * scale)}px ${theme.fontUi}`;
    ctx.fillText(brand, hx, topMidY);
    hx += ctx.measureText(brand).width + Math.round(26 * scale);
  }

  // Patient name + Adult badge + heart icon
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  const patLabel = settings.patientName || (isKo ? '미등록 환자' : 'Not Admitted');
  ctx.fillText(patLabel, hx, topMidY);
  hx += ctx.measureText(patLabel).width + Math.round(22 * scale);

  ctx.fillStyle = '#e5e9f0';
  ctx.font = `600 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  const modeLabel = getPatientModeLabel(settings.patientMode, isKo, 'full');
  const metaTxt = `${settings.patientMeta || modeLabel}  ·  ${modeLabel}`;
  ctx.fillText(metaTxt, hx, topMidY);

  // Center-right Date + Clock in white
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(21 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${formatDateStamp('philips')}   ${formatClock(settings, vitals.timeSec)}`,
    width * 0.57,
    topMidY
  );

  // Right: Screen A + LAN/Signal indicator
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.fillText(
    isKo ? '화면 A · 25mm/s' : `Screen A · ${settings.sweepSpeed}mm/s`,
    width - Math.round(78 * scale),
    topMidY
  );

  // Tiny classic Philips signal triangle + bed status icon on far right
  const sigX = width - Math.round(58 * scale);
  const sigY = topBarY + Math.round(13 * scale);
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(sigX, sigY + 20 * scale);
  ctx.lineTo(sigX + 26 * scale, sigY + 20 * scale);
  ctx.lineTo(sigX + 26 * scale, sigY + 2 * scale);
  ctx.closePath();
  ctx.fill();

  // 3. Alarm Banner Zone directly underneath the Gray Top Bar (Philips MP70 style)
  const alarmRowY = topBarY + topBarH + Math.round(4 * scale);
  const alarmRowH = Math.round(44 * scale);

  const topTech = vitals.alarms.find((a) => a.category === 'technical');
  const topPhys = vitals.alarms.find((a) => a.category === 'physiological');

  // Left Cyan Technical (INOP) banner (or Audio Pause countdown pill when active)
  if (audioPauseRemainingSec > 0) {
    drawAudioPauseBadge(
      ctx,
      Math.round(10 * scale),
      alarmRowY + Math.round(3 * scale),
      alarmRowH - Math.round(6 * scale),
      audioPauseRemainingSec,
      isKo,
      scale,
      theme.fontUi
    );
  } else if (topTech) {
    const bw = Math.round(width * 0.34);
    ctx.fillStyle = theme.colors.alarmLowBg;
    ctx.fillRect(Math.round(8 * scale), alarmRowY, bw, alarmRowH);
    ctx.fillStyle = theme.colors.alarmLowText;
    ctx.font = `800 ${Math.round(23 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topTech.messageKo : topTech.messageEn,
      Math.round(8 * scale) + bw / 2,
      alarmRowY + alarmRowH / 2,
      bw - 20 * scale
    );
  }

  // Right-Center Physiological Alarm Block (Solid Red HIGH / Yellow MEDIUM)
  if (topPhys) {
    const blink =
      topPhys.level === 'HIGH'
        ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
        : Math.sin(vitals.timeSec * Math.PI * 2.0) > -0.35;
    const bw = Math.round(width * 0.38);
    const bx = Math.round(width * 0.56);
    const bg =
      topPhys.level === 'HIGH'
        ? blink
          ? theme.colors.alarmHighBg
          : '#6b1015'
        : blink
          ? theme.colors.alarmMedBg
          : '#785e0a';
    const fg =
      topPhys.level === 'HIGH'
        ? theme.colors.alarmHighText
        : blink
          ? theme.colors.alarmMedText
          : '#fef08a';
    ctx.fillStyle = bg;
    ctx.fillRect(bx, alarmRowY, bw, alarmRowH);
    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(24 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topPhys.messageKo : topPhys.messageEn,
      bx + bw / 2,
      alarmRowY + alarmRowH / 2,
      bw - 20 * scale
    );
  }

  // 4. Bottom Prompt Line + Iconic Philips Light-Gray/Yellow/Blue Touchscreen Softkey Bar
  const softkeyH = Math.round(86 * scale);
  const promptH = Math.round(28 * scale);
  const footerTotalH = softkeyH + promptH;
  const promptY = height - footerTotalH;
  const softkeyY = height - softkeyH;

  // Prompt status line (above softkeys)
  ctx.fillStyle = '#080b0f';
  ctx.fillRect(0, promptY, width, promptH);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const promptMsg = vitals.nibpMeasuring
    ? isKo
      ? `NBP 커프 측정 중 (${vitals.nibpCuffPressure} mmHg)...`
      : `NBP cuff inflating (${vitals.nibpCuffPressure} mmHg)...`
    : isKo
      ? '표준 감시 화면 · 알람 자동 감시 활성화'
      : 'Standard Monitoring · No alarm recording available';
  ctx.fillText(promptMsg, padX, promptY + promptH / 2);

  // Small battery icon on right of prompt line (like Philips_intellivue.JPG)
  drawBatteryIcon(
    ctx,
    width - Math.round(230 * scale),
    promptY + Math.round(5 * scale),
    Math.round(44 * scale),
    Math.round(18 * scale),
    0.92,
    '#94a3b8',
    '#4ade80'
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${RHYTHM_CATALOG[vitals.rhythm].shortLabel}`,
    width - padX,
    promptY + promptH / 2
  );

  // Draw the iconic Philips Softkeys row
  drawPhilipsSoftkeys(
    ctx,
    0,
    softkeyY,
    width,
    softkeyH,
    isKo,
    scale,
    theme.fontUi,
    audioPauseRemainingSec
  );

  // 5. Main Borderless Clinical Area (Waveforms Left ~60%, Borderless Numerics Right ~40%)
  const contentTop =
    alarmRowY +
    (topTech || topPhys || audioPauseRemainingSec > 0
      ? alarmRowH + Math.round(4 * scale)
      : Math.round(4 * scale));
  const hasLowerStrip = settings.channels.nibp || settings.channels.temp;
  const lowerStripH = hasLowerStrip ? Math.round(142 * scale) : 0;
  const waveAreaBottom = promptY - lowerStripH - Math.round(6 * scale);
  const waveAreaH = Math.max(120, waveAreaBottom - contentTop);

  const waveColX = Math.round(14 * scale);
  const waveColW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.56 : 0.59));
  const numColX = waveColX + waveColW + Math.round(18 * scale);
  const numColW = width - numColX - Math.round(18 * scale);

  if (settings.showGrid) {
    drawGrid(ctx, waveColX, contentTop, waveColW, waveAreaH, theme, scale);
  }

  const activeWaves = getActiveWaveChannels(settings, ['ecg', 'abp', 'spo2', 'etco2', 'resp']);
  const rowH = waveAreaH / activeWaves.length;

  activeWaves.forEach((ch, idx) => {
    const ry = contentTop + idx * rowH;
    drawPhilipsWaveRow(
      ctx,
      ch,
      waveColX,
      ry,
      waveColW,
      rowH,
      vitals,
      settings,
      theme,
      buffers,
      isKo,
      scale
    );
    drawPhilipsNumericRow(
      ctx,
      ch,
      numColX,
      ry,
      numColW,
      rowH,
      vitals,
      settings,
      theme,
      isKo,
      scale,
      heartBeatFlash
    );
  });

  // 6. Lower-Left Borderless NBP (Magenta) & Temp (Pale Lime) Row
  if (hasLowerStrip) {
    drawPhilipsLowerStrip(
      ctx,
      Math.round(18 * scale),
      waveAreaBottom + Math.round(4 * scale),
      width - Math.round(36 * scale),
      lowerStripH - Math.round(6 * scale),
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

function drawPhilipsWaveRow(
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
  const traceTop = y + Math.round(24 * scale);
  const traceH = Math.max(30, h - Math.round(32 * scale));
  const traceX = x + Math.round(46 * scale);
  const traceW = w - Math.round(54 * scale);

  ctx.save();
  // Crisp compact channel tag at top-left in channel color
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const chTag =
    ch === 'ecg'
      ? isKo
        ? `심전도 ${settings.ecgLeadLabel}`
        : settings.ecgLeadLabel
      : ch === 'abp'
        ? isKo
          ? '동맥압 ART'
          : 'ART'
        : ch === 'spo2'
          ? isKo
            ? '맥파 Pleth'
            : 'Pleth'
          : ch === 'etco2'
            ? 'CO2'
            : isKo
              ? '호흡 Resp'
              : 'Resp';
  ctx.fillText(chTag, x + Math.round(4 * scale), y + Math.round(6 * scale));

  // Philips signature inline colored horizontal scale rails!
  if (ch === 'ecg') {
    const calX = x + Math.round(16 * scale);
    const midY = traceTop + traceH * 0.56;
    const calH = traceH * 0.34;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(calX, midY - calH / 2);
    ctx.lineTo(calX, midY + calH / 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('1mV', x + Math.round(2 * scale), midY + calH / 2 + 4 * scale);
  } else if (ch === 'abp' || ch === 'etco2') {
    const topStr = ch === 'abp' ? '150' : '50';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.beginPath();
    ctx.moveTo(traceX, traceTop + 3 * scale);
    ctx.lineTo(traceX + traceW, traceTop + 3 * scale);
    ctx.moveTo(traceX, traceTop + traceH - 2 * scale);
    ctx.lineTo(traceX + traceW, traceTop + traceH - 2 * scale);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(topStr, traceX - Math.round(6 * scale), traceTop - Math.round(2 * scale));
    ctx.fillText('0', traceX - Math.round(6 * scale), traceTop + traceH - Math.round(12 * scale));
    ctx.globalAlpha = 1;
  } else if (ch === 'spo2') {
    // Subtle dotted cyan rails just like Philips_intellivue.JPG Pleth
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([3 * scale, 4 * scale]);
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.beginPath();
    ctx.moveTo(traceX, traceTop + 4 * scale);
    ctx.lineTo(traceX + traceW, traceTop + 4 * scale);
    ctx.moveTo(traceX, traceTop + traceH - 4 * scale);
    ctx.lineTo(traceX + traceW, traceTop + traceH - 4 * scale);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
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
      fillEtco2Alpha: ch === 'etco2' ? 0.1 : 0,
      showLeadingDot: false,
    }
  );
  ctx.restore();
}

function drawPhilipsNumericRow(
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

  // Subtle flashing background box ONLY on active parameter alarm (Philips style)
  if (alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM') {
    const blink = Math.sin(vitals.timeSec * Math.PI * (alarmLvl === 'HIGH' ? 4.5 : 2.2)) > 0;
    if (blink) {
      ctx.fillStyle =
        alarmLvl === 'HIGH' ? 'rgba(225, 29, 42, 0.22)' : 'rgba(250, 204, 21, 0.16)';
      ctx.fillRect(x - Math.round(6 * scale), y + Math.round(4 * scale), w + Math.round(6 * scale), h - Math.round(8 * scale));
    }
  }

  // Left Philips mini column: Label + Alarm Limits indicator square (signature Philips MP70 look!)
  const metaW = Math.round(68 * scale);
  let label = '';
  let hi = '';
  let lo = '';
  let mainVal = '---';

  const lim = settings.alarmLimits;
  if (ch === 'ecg') {
    label = isKo ? '심박' : 'HR';
    hi = String(lim.hrHigh);
    lo = String(lim.hrLow);
    mainVal = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
  } else if (ch === 'abp') {
    label = isKo ? '동맥압' : 'ART';
    hi = String(lim.abpSysHigh);
    lo = String(lim.abpSysLow);
    mainVal = vitals.displayAbp ? `${vitals.abpSys}/${vitals.abpDia}` : '---/---';
  } else if (ch === 'spo2') {
    label = 'SpO2';
    hi = String(lim.spo2High);
    lo = String(lim.spo2Low);
    mainVal = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
  } else if (ch === 'etco2') {
    label = 'etCO2';
    hi = String(lim.etco2High);
    lo = String(lim.etco2Low);
    mainVal = vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---';
  } else {
    label = isKo ? '호흡' : 'Resp';
    hi = String(lim.rrHigh);
    lo = String(lim.rrLow);
    mainVal = vitals.displayRr !== null ? String(vitals.displayRr) : '---';
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.round(19 * scale)}px ${theme.fontUi}`;
  ctx.fillText(label, x, y + Math.round(12 * scale));

  // Crisp Philips alarm-limit mini box directly under label (homage to the iconic white square/limits beside MP70 digits)
  const limBoxY = y + Math.round(38 * scale);
  const limBoxW = Math.round(46 * scale);
  const limBoxH = Math.min(Math.round(44 * scale), Math.max(26 * scale, h * 0.36));
  ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
  ctx.fillRect(x, limBoxY, limBoxW, limBoxH);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.strokeRect(x, limBoxY, limBoxW, limBoxH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hi, x + limBoxW / 2, limBoxY + limBoxH * 0.3);
  ctx.fillText(lo, x + limBoxW / 2, limBoxY + limBoxH * 0.73);

  // Giant LEFT-ALIGNED main numeric immediately beside the label/limit block (Philips MP70 signature!)
  const numX = x + metaW;
  const maxFont = Math.min(
    Math.round(h * 0.72),
    ch === 'abp' ? Math.round(86 * scale) : Math.round(118 * scale)
  );
  ctx.fillStyle = color;
  ctx.font = `800 ${maxFont}px ${theme.fontNumeric}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const numMidY = y + h * 0.54;
  const numMaxW = ch === 'abp' ? w * 0.62 : w * 0.48;
  ctx.fillText(mainVal, numX, numMidY, numMaxW);
  const renderedW = Math.min(ctx.measureText(mainVal).width, numMaxW);

  // Secondary right-side companion readouts (exact Philips MP70 arrangement!)
  const rightStartX = numX + renderedW + Math.round(22 * scale);

  if (ch === 'ecg') {
    // Pulsing green heart next to HR
    if (!vitals.artifacts.ecgLeadOff) {
      const alpha = 0.25 + heartBeatFlash * 0.75;
      ctx.fillStyle = `rgba(45, 255, 63, ${alpha.toFixed(2)})`;
      ctx.font = `700 ${Math.round(26 * scale)}px ${theme.fontUi}`;
      ctx.fillText('♥', numX + renderedW + Math.round(8 * scale), y + Math.round(30 * scale));
    }

    // Philips MP70 ST-table column with white left vertical accent bar (top-right of ECG row!)
    const stColX = Math.max(rightStartX + Math.round(22 * scale), x + w * 0.58);
    if (stColX < x + w - Math.round(90 * scale)) {
      const barH = Math.min(h - Math.round(22 * scale), Math.round(94 * scale));
      const barY = y + Math.round(14 * scale);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(stColX, barY, Math.round(12 * scale), barH);

      const stVal = vitals.stElevation;
      const stStr = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
      const lines = [
        `ST-I   ${stStr(stVal * 0.35)}`,
        `ST-II  ${stStr(stVal)}`,
        `ST-V   ${stStr(stVal * 0.7)}`,
        `${RHYTHM_CATALOG[vitals.rhythm].shortLabel}`,
      ];
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((ln, li) => {
        ctx.fillText(ln, stColX + Math.round(20 * scale), barY + li * Math.round(22 * scale));
      });
    }
  } else if (ch === 'abp') {
    // Inline (MAP) immediately beside Systolic/Diastolic
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(Math.min(h * 0.36, 44 * scale))}px ${theme.fontNumeric}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      vitals.displayAbp ? `(${vitals.abpMap})` : '(---)',
      rightStartX,
      numMidY + Math.round(8 * scale)
    );
  } else if (ch === 'spo2') {
    // Inline "Pulse 60" companion block right beside SpO2 95 (just like Philips_intellivue.JPG!)
    const pulseX = Math.max(rightStartX + Math.round(18 * scale), x + w * 0.56);
    if (pulseX < x + w - Math.round(95 * scale)) {
      ctx.fillStyle = color;
      ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(isKo ? '맥박' : 'Pulse', pulseX, y + Math.round(12 * scale));

      const pVal =
        vitals.displaySpo2 !== null && !vitals.pulseless ? String(vitals.hr) : '---';
      ctx.font = `800 ${Math.round(Math.min(h * 0.48, 64 * scale))}px ${theme.fontNumeric}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(pVal, pulseX + Math.round(12 * scale), numMidY + Math.round(6 * scale));
    }
  } else if (ch === 'etco2') {
    const awX = Math.max(rightStartX + Math.round(16 * scale), x + w * 0.56);
    if (awX < x + w - Math.round(85 * scale)) {
      ctx.fillStyle = color;
      ctx.font = `800 ${Math.round(17 * scale)}px ${theme.fontUi}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('awRR', awX, y + Math.round(12 * scale));
      ctx.font = `800 ${Math.round(Math.min(h * 0.46, 56 * scale))}px ${theme.fontNumeric}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(
        vitals.displayRr !== null ? String(vitals.displayRr) : '---',
        awX + Math.round(10 * scale),
        numMidY + Math.round(6 * scale)
      );
    }
  }

  ctx.restore();
}

function drawPhilipsLowerStrip(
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
  ctx.save();
  let curX = x;

  // 1. NBP (Signature Bright Magenta #ff6ee6 — borderless!)
  if (settings.channels.nibp) {
    const col = theme.colors.nibp;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = col;
    ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '혈압 NBP' : 'NBP', curX, y + Math.round(6 * scale));

    ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
    ctx.fillText(
      vitals.nibpMeasuring
        ? isKo
          ? `가압 ${vitals.nibpCuffPressure} mmHg`
          : `Cuff ${vitals.nibpCuffPressure} mmHg`
        : isKo
          ? '자동 15분'
          : 'Auto 15m',
      curX + Math.round(210 * scale),
      y + Math.round(8 * scale)
    );

    ctx.font = `700 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      formatClock(settings, vitals.nibpLastTimestampSec).slice(0, 5),
      curX + Math.round(430 * scale),
      y + Math.round(8 * scale)
    );

    // Small iconic Philips alarm-indicator square to left of NBP digits
    const sqY = y + Math.round(42 * scale);
    const sqSize = Math.round(42 * scale);
    ctx.fillStyle = 'rgba(255, 110, 230, 0.16)';
    ctx.fillRect(curX, sqY, sqSize, sqSize);
    ctx.strokeStyle = 'rgba(255, 110, 230, 0.7)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.strokeRect(curX, sqY, sqSize, sqSize);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      String(settings.alarmLimits.abpSysHigh),
      curX + sqSize / 2,
      sqY + sqSize * 0.3
    );
    ctx.fillText(
      String(settings.alarmLimits.abpSysLow),
      curX + sqSize / 2,
      sqY + sqSize * 0.74
    );

    // Giant Magenta NBP reading
    const nibpStr =
      vitals.nibpSys > 0 ? `${vitals.nibpSys}/${vitals.nibpDia}` : '---/---';
    const mapStr = vitals.nibpMap > 0 ? `(${vitals.nibpMap})` : '(---)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    ctx.font = `800 ${Math.round(Math.min(h * 0.68, 86 * scale))}px ${theme.fontNumeric}`;
    const valX = curX + sqSize + Math.round(20 * scale);
    ctx.fillText(nibpStr, valX, y + h * 0.64);
    const nw = ctx.measureText(nibpStr).width;

    ctx.font = `800 ${Math.round(Math.min(h * 0.56, 68 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(mapStr, valX + nw + Math.round(22 * scale), y + h * 0.65);

    if (vitals.nibpMeasuring) {
      const barW = Math.round(320 * scale);
      const barY = y + h - Math.round(10 * scale);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(valX, barY, barW, Math.round(7 * scale));
      ctx.fillStyle = col;
      ctx.fillRect(
        valX,
        barY,
        barW * Math.min(1, vitals.nibpCuffPressure / 200),
        Math.round(7 * scale)
      );
    }

    curX += Math.round(w * 0.44);
  }

  // 2. Temp (Signature Bright Pale Lime #d8ff72 — borderless!)
  if (settings.channels.temp) {
    const col = theme.colors.temp;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = col;
    ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '체온 Temp' : 'Temp', curX, y + Math.round(6 * scale));

    const sqY = y + Math.round(42 * scale);
    const sqSize = Math.round(42 * scale);
    ctx.fillStyle = 'rgba(216, 255, 114, 0.14)';
    ctx.fillRect(curX, sqY, sqSize, sqSize);
    ctx.strokeStyle = 'rgba(216, 255, 114, 0.65)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.strokeRect(curX, sqY, sqSize, sqSize);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('39.0', curX + sqSize / 2, sqY + sqSize * 0.3);
    ctx.fillText('35.0', curX + sqSize / 2, sqY + sqSize * 0.74);

    ctx.textAlign = 'left';
    ctx.fillStyle = col;
    ctx.font = `800 ${Math.round(Math.min(h * 0.68, 86 * scale))}px ${theme.fontNumeric}`;
    ctx.fillText(vitals.temp.toFixed(1), curX + sqSize + Math.round(20 * scale), y + h * 0.64);

    curX += Math.round(w * 0.25);
  }

  // 3. Right side: Philips Orange-Red TimerA / Rhythm progress block (like Philips_intellivue.JPG bottom-right!)
  const timerX = Math.max(curX + Math.round(24 * scale), x + w * 0.72);
  const timerW = x + w - timerX - Math.round(16 * scale);
  if (timerW > 180 * scale) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fb923c';
    ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.fillText(isKo ? '경과 타이머' : 'TimerA', timerX, y + Math.round(16 * scale));

    // Orange-red framed bar just like Philips_intellivue.JPG
    const barY = y + Math.round(46 * scale);
    const barH = Math.round(24 * scale);
    ctx.fillStyle = '#d94826';
    ctx.fillRect(timerX, barY, timerW * 0.75, barH);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.strokeRect(timerX, barY, timerW * 0.75, barH);

    const mins = Math.floor(vitals.timeSec / 60);
    const secs = Math.floor(vitals.timeSec % 60);
    const ms = Math.floor((vitals.timeSec % 1) * 100);
    const tStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
    ctx.fillStyle = '#f87171';
    ctx.font = `700 ${Math.round(19 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(tStr, timerX + Math.round(4 * scale), barY + barH + Math.round(10 * scale));
  }

  ctx.restore();
}

function drawPhilipsSoftkeys(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isKo: boolean,
  scale: number,
  fontUi: string,
  audioPauseRemainingSec: number
): void {
  ctx.save();
  ctx.fillStyle = '#1c2026';
  ctx.fillRect(x, y, w, h);

  interface PhilipsKey {
    label: string;
    sub?: string;
    kind: 'yellow' | 'white' | 'arrow' | 'setup' | 'blue';
    weight: number;
  }

  const pauseClock =
    audioPauseRemainingSec > 0 ? formatPauseClock(audioPauseRemainingSec) : undefined;
  const keys: PhilipsKey[] = isKo
    ? [
        { label: '음소거', kind: 'yellow', weight: 1.0 },
        { label: pauseClock ? '일시정지' : '알람 정지', sub: pauseClock, kind: 'yellow', weight: 1.0 },
        { label: '«', kind: 'arrow', weight: 0.55 },
        { label: 'NBP 측정', kind: 'white', weight: 1.05 },
        { label: '전체 정지', kind: 'white', weight: 1.0 },
        { label: '영점 조정', kind: 'white', weight: 1.0 },
        { label: '트렌드', kind: 'white', weight: 1.05 },
        { label: '기록 출력', kind: 'white', weight: 1.0 },
        { label: '케이스 종료', kind: 'white', weight: 1.0 },
        { label: '»', kind: 'arrow', weight: 0.55 },
        { label: '메인 설정', kind: 'setup', weight: 1.0 },
        { label: '주 화면', kind: 'blue', weight: 1.05 },
      ]
    : [
        { label: 'Silence', kind: 'yellow', weight: 1.0 },
        { label: pauseClock ? 'Paused' : 'Pause', sub: pauseClock ?? 'Alarms', kind: 'yellow', weight: 1.0 },
        { label: '«', kind: 'arrow', weight: 0.55 },
        { label: 'Start/', sub: 'Stop', kind: 'white', weight: 1.05 },
        { label: 'Stop', sub: 'All', kind: 'white', weight: 1.0 },
        { label: 'Zero', kind: 'white', weight: 1.0 },
        { label: 'Vitals', sub: 'Trend', kind: 'white', weight: 1.05 },
        { label: 'Recor-', sub: 'dings', kind: 'white', weight: 1.0 },
        { label: 'End', sub: 'Case', kind: 'white', weight: 1.0 },
        { label: '»', kind: 'arrow', weight: 0.55 },
        { label: 'Main', sub: 'Setup', kind: 'setup', weight: 1.0 },
        { label: 'Main', sub: 'Screen', kind: 'blue', weight: 1.05 },
      ];

  const pad = Math.round(6 * scale);
  const gap = Math.round(5 * scale);
  const totalWeight = keys.reduce((acc, k) => acc + k.weight, 0);
  const availW = w - pad * 2 - gap * (keys.length - 1);
  const btnH = h - pad * 2;
  const btnY = y + pad;

  let kx = x + pad;
  keys.forEach((k) => {
    const kw = (availW * k.weight) / totalWeight;
    drawRoundedRect(ctx, kx, btnY, kw, btnH, Math.round(4 * scale));

    if (k.kind === 'yellow') {
      ctx.fillStyle = '#ffd56a';
    } else if (k.kind === 'blue') {
      ctx.fillStyle = '#0086f0';
    } else if (k.kind === 'setup') {
      ctx.fillStyle = '#dde4ee';
    } else {
      ctx.fillStyle = '#e4e8ee';
    }
    ctx.fill();

    // Subtle 3D button bevel
    ctx.strokeStyle = k.kind === 'blue' ? '#60b8ff' : '#ffffff';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.stroke();

    if (k.kind === 'setup') {
      ctx.strokeStyle = '#0086f0';
      ctx.lineWidth = Math.max(2, 3 * scale);
      drawRoundedRect(ctx, kx + 2 * scale, btnY + 2 * scale, kw - 4 * scale, btnH - 4 * scale, Math.round(3 * scale));
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textCol = k.kind === 'blue' ? '#ffffff' : '#1e2430';
    ctx.fillStyle = textCol;

    if (k.kind === 'arrow') {
      ctx.font = `800 ${Math.round(28 * scale)}px ${fontUi}`;
      ctx.fillText(k.label, kx + kw / 2, btnY + btnH / 2);
    } else if (k.sub) {
      ctx.font = `700 ${Math.round(16 * scale)}px ${fontUi}`;
      ctx.fillText(k.label, kx + kw / 2, btnY + btnH * 0.4, kw - 10 * scale);
      ctx.fillText(k.sub, kx + kw / 2, btnY + btnH * 0.72, kw - 10 * scale);
    } else {
      ctx.font = `700 ${Math.round(17 * scale)}px ${fontUi}`;
      ctx.fillText(k.label, kx + kw / 2, btnY + btnH * 0.56, kw - 10 * scale);
    }

    kx += kw + gap;
  });

  ctx.restore();
}
