import { RHYTHM_CATALOG } from '../../types/vital';
import {
  LayoutRenderArgs,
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
 * Authentic Nihon Kohden LifeScope TS Layout (calibrated from NIHONKOHDEN_LifeScope_TS.JPG):
 * - HORIZONTALLY FLIPPED vs Philips/GE: High-density Numerics stacked on the LEFT (~35%), ALL Waveforms on the RIGHT (~65%)!
 * - Top-left inside screen: 4 iconic cobalt-blue 3D beveled rectangular touchscreen buttons (MENU, HOME, 12 LEAD, NIBP START/STOP)
 * - Top-right above waveforms: Room/Bed ID + rectangular White/Red/Yellow Alarm Box + Date & large Clock
 * - Crisp thin gray horizontal divider lines separating right-side waveform lanes, with gain markers (×1, ×1/2) at far right
 * - Crisp WHITE bottom EtCO2 capnogram, NO bottom softkey bar
 */
export function renderNihonKohdenLayout(args: LayoutRenderArgs): void {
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

  // 1. Subtle top bezel alarm lamp
  const lampH = Math.round(5 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  const topY = lampH + Math.round(6 * scale);
  const padX = Math.round(12 * scale);

  // Left numeric column width (~34% on 16:9, ~36% on 4:3)
  const leftW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.37 : 0.34));
  const rightX = leftW + Math.round(8 * scale);
  const rightW = width - rightX - padX;

  // 2. TOP-LEFT: 4 Iconic Nihon Kohden Cobalt-Blue 3D Buttons
  const blueBtnH = Math.round(60 * scale);
  const nkBtns = isKo
    ? ['메뉴', '홈', '12유도', 'NIBP\n시작/정지']
    : ['MENU', 'HOME', '12 LEAD\nANALYSIS', 'NIBP\nSTART/STOP'];
  const btnGap = Math.round(6 * scale);
  const btnW = (leftW - padX * 2 - btnGap * (nkBtns.length - 1)) / nkBtns.length;

  nkBtns.forEach((txt, i) => {
    const bx = padX + i * (btnW + btnGap);
    // Cobalt/periwinkle gradient fill matching NIHONKOHDEN_LifeScope_TS.JPG
    const grad = ctx.createLinearGradient(bx, topY, bx, topY + blueBtnH);
    grad.addColorStop(0, '#6a84e8');
    grad.addColorStop(0.5, '#4b66d4');
    grad.addColorStop(1, '#364fb8');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, topY, btnW, blueBtnH);

    // Crisp 3D white top/left highlight & dark bottom/right edge
    ctx.strokeStyle = '#dce6ff';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(bx, topY, btnW, blueBtnH);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = txt.split('\n');
    if (lines.length === 2) {
      ctx.font = `800 ${Math.round(14 * scale)}px ${theme.fontUi}`;
      ctx.fillText(lines[0], bx + btnW / 2, topY + blueBtnH * 0.34, btnW - 8 * scale);
      ctx.fillText(lines[1], bx + btnW / 2, topY + blueBtnH * 0.68, btnW - 8 * scale);
    } else {
      ctx.font = `800 ${Math.round(17 * scale)}px ${theme.fontUi}`;
      ctx.fillText(txt, bx + btnW / 2, topY + blueBtnH / 2, btnW - 8 * scale);
    }
  });

  // 3. TOP-RIGHT HEADER (inside waveform side): Room/Patient ID + Alarm Box + Date/Clock
  const rightHeaderH = Math.round(70 * scale);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
  const bedStr = settings.patientMeta || 'OR-005';
  const brandPrefix = settings.showBrandLogo
    ? `${settings.customBrandName.trim() || theme.defaultBrandText} · `
    : '';
  ctx.fillText(
    `${brandPrefix}${settings.patientName || bedStr}`,
    rightX + Math.round(4 * scale),
    topY + Math.round(4 * scale),
    rightW * 0.34
  );

  const modeUpper = getPatientModeLabel(settings.patientMode, isKo, 'upper');
  ctx.fillStyle = '#9ca8b8';
  ctx.font = `600 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  ctx.fillText(
    `${bedStr}  ·  ${modeUpper}`,
    rightX + Math.round(4 * scale),
    topY + Math.round(34 * scale),
    rightW * 0.34
  );

  // Center-right Nihon Kohden Rectangular Alarm Box (solid Red/Yellow/Cyan when alarming, crisp white-framed status when calm!)
  const alarmBoxX = rightX + Math.round(rightW * 0.36);
  const alarmBoxW = Math.round(rightW * 0.37);
  const alarmBoxH = Math.round(58 * scale);
  const topAlarm = vitals.alarms[0];

  if (audioPauseRemainingSec > 0 && !topAlarm) {
    drawAudioPauseBadge(
      ctx,
      alarmBoxX,
      topY + Math.round(10 * scale),
      Math.round(38 * scale),
      audioPauseRemainingSec,
      isKo,
      scale,
      theme.fontUi
    );
  } else if (topAlarm) {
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
          : '#6b0f14'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? theme.colors.alarmMedBg
            : '#706008'
          : theme.colors.alarmLowBg;
    const fg =
      topAlarm.level === 'HIGH'
        ? '#ffffff'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? '#050505'
            : '#fef08a'
          : '#04121a';

    ctx.fillStyle = bg;
    ctx.fillRect(alarmBoxX, topY, alarmBoxW, alarmBoxH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.strokeRect(alarmBoxX, topY, alarmBoxW, alarmBoxH);

    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(23 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topAlarm.messageKo : topAlarm.messageEn,
      alarmBoxX + alarmBoxW / 2,
      topY + alarmBoxH / 2,
      alarmBoxW - 18 * scale
    );
    if (audioPauseRemainingSec > 0) {
      drawAudioPauseBadge(
        ctx,
        rightX + Math.round(4 * scale),
        topY + rightHeaderH - Math.round(4 * scale),
        Math.round(28 * scale),
        audioPauseRemainingSec,
        isKo,
        scale * 0.82,
        theme.fontUi
      );
    }
  } else {
    // Calm white-framed LifeScope status box (homage to the crisp white status box at top of LifeScope TS)
    ctx.fillStyle = '#11161f';
    ctx.fillRect(alarmBoxX, topY, alarmBoxW, alarmBoxH);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.strokeRect(alarmBoxX, topY, alarmBoxW, alarmBoxH);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? `알람 감시 정상 · ${modeUpper}` : `ALARMS ACTIVE · ${modeUpper}`,
      alarmBoxX + alarmBoxW / 2,
      topY + alarmBoxH / 2,
      alarmBoxW - 16 * scale
    );
  }

  // Far top-right: Date + Giant Clock (like "03-16-2022 / 18:05" in NIHONKOHDEN_LifeScope_TS.JPG)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(17 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(formatDateStamp('nk'), width - padX, topY + Math.round(2 * scale));

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(34 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(formatClock(settings, vitals.timeSec), width - padX, topY + Math.round(22 * scale));

  // 4. LEFT NUMERIC COLUMN (High-Density Parameter Stack below the 4 blue tabs!)
  const leftBodyY = topY + blueBtnH + Math.round(10 * scale);
  const leftBodyH = height - leftBodyY - Math.round(12 * scale);
  drawNihonKohdenLeftNumerics(
    ctx,
    padX,
    leftBodyY,
    leftW - padX * 1.6,
    leftBodyH,
    vitals,
    settings,
    theme,
    isKo,
    scale,
    heartBeatFlash
  );

  // 5. RIGHT WAVEFORM COLUMN (ALL Active Waveforms sweeping across the right ~65%!)
  const waveTopY = topY + rightHeaderH + Math.round(4 * scale);
  const waveAreaH = height - waveTopY - Math.round(14 * scale);

  if (settings.showGrid) {
    drawGrid(ctx, rightX, waveTopY, rightW, waveAreaH, theme, scale);
  }

  const activeWaves = getActiveWaveChannels(settings, ['ecg', 'abp', 'spo2', 'resp', 'etco2']);
  const rowH = waveAreaH / activeWaves.length;

  activeWaves.forEach((ch, idx) => {
    const ry = waveTopY + idx * rowH;

    // Crisp horizontal LifeScope lane separator rail (matches NIHONKOHDEN_LifeScope_TS.JPG!)
    ctx.strokeStyle = '#5a6678';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.beginPath();
    ctx.moveTo(rightX, ry);
    ctx.lineTo(rightX + rightW, ry);
    ctx.stroke();

    const color = theme.colors[ch];
    const traceX = rightX + Math.round(8 * scale);
    const traceW = rightW - Math.round(52 * scale);
    const traceTop = ry + Math.round(16 * scale);
    const traceH = Math.max(28, rowH - Math.round(24 * scale));

    // Scale / Channel label perched right on top of the lane rail
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
    const laneTag =
      ch === 'ecg'
        ? `${settings.ecgLeadLabel}`
        : ch === 'abp'
          ? 'ART 160'
          : ch === 'spo2'
            ? 'SpO2'
            : ch === 'etco2'
              ? 'CO2  40'
              : 'RESP';
    ctx.fillText(laneTag, rightX + Math.round(6 * scale), ry + Math.round(4 * scale));

    // Arrhythmia / Rhythm overlay on ECG lane (like "BRADYCARDIA / ADULT" in NIHONKOHDEN_LifeScope_TS.JPG!)
    if (ch === 'ecg') {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(22 * scale)}px ${theme.fontUi}`;
      const rInfo = RHYTHM_CATALOG[vitals.rhythm];
      ctx.fillText(
        isKo ? rInfo.nameKo : rInfo.shortLabel,
        rightX + rightW - Math.round(54 * scale),
        ry + Math.round(10 * scale)
      );
    }

    // Far-right gain/scale marker (signature Nihon Kohden ×1 / ×1/2 on RIGHT edge of waveform!)
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
    const gainTag = ch === 'spo2' ? '×1/2' : ch === 'etco2' ? '40' : '×1';
    ctx.fillText(gainTag, rightX + rightW - Math.round(4 * scale), ry + rowH * 0.42);
    if (ch === 'etco2') {
      ctx.fillText('0', rightX + rightW - Math.round(8 * scale), ry + rowH - Math.round(12 * scale));
    }

    // Draw live waveform trace (notice Nihon Kohden LifeScope TS bottom CO2 trace is crisp WHITE!)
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
  });

  // Bottom horizontal border rail at very bottom of waveform area
  ctx.strokeStyle = '#5a6678';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.beginPath();
  ctx.moveTo(rightX, waveTopY + waveAreaH);
  ctx.lineTo(rightX + rightW, waveTopY + waveAreaH);
  ctx.stroke();

  if (settings.crtEffect) {
    drawCrtOverlay(ctx, width, height);
  }
  ctx.restore();
}

type NkBlockKind = 'hr' | 'abp' | 'nibp' | 'spo2' | 'footer_cluster';

function drawNihonKohdenLeftNumerics(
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
  heartBeatFlash: number
): void {
  // Build dynamic ordered list of left-column numeric blocks with relative weights
  const blocks: Array<{ kind: NkBlockKind; weight: number }> = [];
  if (settings.channels.ecg) blocks.push({ kind: 'hr', weight: 1.5 });
  if (settings.channels.abp) blocks.push({ kind: 'abp', weight: 1.15 });
  if (settings.channels.nibp) blocks.push({ kind: 'nibp', weight: 1.1 });
  if (settings.channels.spo2) blocks.push({ kind: 'spo2', weight: 0.9 });
  if (settings.channels.temp || settings.channels.resp || settings.channels.etco2) {
    blocks.push({ kind: 'footer_cluster', weight: 1.05 });
  }
  if (blocks.length === 0) blocks.push({ kind: 'hr', weight: 1 });

  const totalW = blocks.reduce((s, b) => s + b.weight, 0);
  let curY = y;

  const lim = settings.alarmLimits;
  blocks.forEach((blk) => {
    const bh = (h * blk.weight) / totalW;

    if (blk.kind === 'hr') {
      drawNkHrBlock(ctx, x, curY, w, bh, vitals, settings, theme, isKo, scale, heartBeatFlash);
    } else if (blk.kind === 'abp') {
      drawNkPressureBlock(
        ctx,
        x,
        curY,
        w,
        bh,
        isKo ? '동맥압 ART' : 'ART',
        theme.colors.abp,
        vitals.displayAbp ? `${vitals.abpSys}/` : '---/',
        vitals.displayAbp ? `${vitals.abpDia}` : '---',
        vitals.displayAbp ? `${vitals.abpMap}` : '---',
        String(lim.abpSysHigh),
        String(lim.abpSysLow),
        getParameterAlarmLevel('abp', vitals, settings),
        vitals.timeSec,
        theme,
        scale
      );
    } else if (blk.kind === 'nibp') {
      drawNkPressureBlock(
        ctx,
        x,
        curY,
        w,
        bh,
        vitals.nibpMeasuring
          ? isKo
            ? `NIBP 가압 ${vitals.nibpCuffPressure}`
            : `NIBP CUFF ${vitals.nibpCuffPressure}`
          : 'NIBP',
        theme.colors.nibp,
        vitals.nibpSys > 0 ? `${vitals.nibpSys}/` : '---/',
        vitals.nibpSys > 0 ? `${vitals.nibpDia}` : '---',
        vitals.nibpMap > 0 ? `${vitals.nibpMap}` : '---',
        String(lim.abpSysHigh),
        String(lim.abpSysLow),
        getParameterAlarmLevel('nibp', vitals, settings),
        vitals.timeSec,
        theme,
        scale
      );
    } else if (blk.kind === 'spo2') {
      drawNkSpo2Block(ctx, x, curY, w, bh, vitals, settings, theme, isKo, scale);
    } else if (blk.kind === 'footer_cluster') {
      drawNkBottomCluster(ctx, x, curY, w, bh, vitals, settings, theme, isKo, scale);
    }

    curY += bh;
  });
}

function drawNkHrBlock(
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
  heartBeatFlash: number
): void {
  const col = theme.colors.ecg;
  const prCol = theme.colors.abp;
  const alarmLvl = getParameterAlarmLevel('ecg', vitals, settings);

  ctx.save();
  if (alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM') {
    const blink = Math.sin(vitals.timeSec * Math.PI * 4.0) > 0;
    if (blink) {
      ctx.fillStyle =
        alarmLvl === 'HIGH' ? 'rgba(224, 30, 36, 0.25)' : 'rgba(245, 216, 37, 0.16)';
      ctx.fillRect(x, y, w, h - Math.round(4 * scale));
    }
  }

  // Left mini PRESS-PR column (just like red PRESS-PR 80 on left of green HR 80 in NIHONKOHDEN_LifeScope_TS.JPG!)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = prCol;
  ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '맥박 PR' : 'PRESS-PR', x + Math.round(6 * scale), y + Math.round(4 * scale));

  const prVal = vitals.pulseless || vitals.displayHr === null ? '---' : String(vitals.hr);
  ctx.font = `800 ${Math.round(Math.min(h * 0.28, 56 * scale))}px ${theme.fontNumeric}`;
  ctx.fillText(prVal, x + Math.round(12 * scale), y + Math.round(38 * scale));

  // Center-Right Giant Bright Lime-Green HR
  const hrLabelX = x + Math.round(w * 0.36);
  ctx.fillStyle = col;
  ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '심박수 HR' : 'HR', hrLabelX, y + Math.round(4 * scale));

  // Right stacked [bpm] + dynamic limits
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('[bpm]', x + w - Math.round(4 * scale), y + Math.round(4 * scale));
  ctx.fillText(String(settings.alarmLimits.hrHigh), x + w - Math.round(8 * scale), y + Math.round(24 * scale));
  ctx.fillText(String(settings.alarmLimits.hrLow), x + w - Math.round(8 * scale), y + Math.round(42 * scale));

  // Giant HR digits
  const hrStr = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
  const hrFont = Math.min(Math.round(h * 0.52), Math.round(118 * scale));
  ctx.font = `800 ${hrFont}px ${theme.fontNumeric}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(hrStr, x + w - Math.round(52 * scale), y + h * 0.42, w * 0.56);

  // Subtle green beat indicator
  if (!vitals.artifacts.ecgLeadOff) {
    ctx.fillStyle = `rgba(68, 255, 46, ${(0.25 + heartBeatFlash * 0.75).toFixed(2)})`;
    ctx.font = `700 ${Math.round(22 * scale)}px ${theme.fontUi}`;
    ctx.fillText('♥', x + w - Math.round(12 * scale), y + h * 0.44);
  }

  // Bottom compact ST-II & VPC green row (matching NIHONKOHDEN_LifeScope_TS.JPG!)
  if (h > 110 * scale) {
    const stY = y + h - Math.round(40 * scale);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = col;
    ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('ST-II', x + Math.round(8 * scale), stY);
    ctx.fillText('VPC', x + Math.round(w * 0.52), stY);

    ctx.font = `800 ${Math.round(24 * scale)}px ${theme.fontNumeric}`;
    const stText = `${vitals.stElevation >= 0 ? '+' : ''}${vitals.stElevation.toFixed(2)}`;
    const vpcCount =
      vitals.rhythm === 'PVC'
        ? Math.max(8, Math.round((vitals.hr || 84) / 3))
        : vitals.artifacts.pvcActive
          ? Math.max(4, Math.round((vitals.hr || 76) / 4))
          : 0;
    ctx.fillText(stText, x + Math.round(62 * scale), stY - Math.round(4 * scale));
    ctx.fillText(String(vpcCount), x + Math.round(w * 0.72), stY - Math.round(4 * scale));
  }

  ctx.restore();
}

function drawNkPressureBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  color: string,
  sysSlash: string,
  dia: string,
  map: string,
  hi: string,
  lo: string,
  alarmLvl: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH',
  timeSec: number,
  theme: LayoutRenderArgs['theme'],
  scale: number
): void {
  ctx.save();
  if (alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM') {
    const blink = Math.sin(timeSec * Math.PI * 3.5) > 0;
    if (blink) {
      ctx.fillStyle =
        alarmLvl === 'HIGH' ? 'rgba(224, 30, 36, 0.25)' : 'rgba(245, 216, 37, 0.16)';
      ctx.fillRect(x, y, w, h - Math.round(4 * scale));
    }
  }

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText(label, x + Math.round(6 * scale), y + Math.round(4 * scale));

  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('[mmHg]', x + w - Math.round(4 * scale), y + Math.round(4 * scale));

  // Left stacked limits (authentic LifeScope TS density!)
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(hi, x + Math.round(8 * scale), y + h * 0.34);
  ctx.fillText(lo, x + Math.round(8 * scale), y + h * 0.5);

  // Main Systolic / Diastolic
  const mainFont = Math.min(Math.round(h * 0.42), Math.round(62 * scale));
  ctx.font = `800 ${mainFont}px ${theme.fontNumeric}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${sysSlash}${dia}`, x + w * 0.56, y + h * 0.42, w * 0.72);

  // Tucked centered ( MAP ) directly below Systolic/Diastolic (exact LifeScope TS signature!)
  const mapFont = Math.min(Math.round(h * 0.28), Math.round(38 * scale));
  ctx.font = `800 ${mapFont}px ${theme.fontNumeric}`;
  ctx.fillText(`( ${map} )`, x + w * 0.54, y + h * 0.78);

  ctx.restore();
}

function drawNkSpo2Block(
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
  const col = theme.colors.spo2;
  const alarmLvl = getParameterAlarmLevel('spo2', vitals, settings);

  ctx.save();
  if (alarmLvl === 'HIGH' || alarmLvl === 'MEDIUM') {
    const blink = Math.sin(vitals.timeSec * Math.PI * 3.5) > 0;
    if (blink) {
      ctx.fillStyle =
        alarmLvl === 'HIGH' ? 'rgba(224, 30, 36, 0.25)' : 'rgba(245, 216, 37, 0.16)';
      ctx.fillRect(x, y, w, h - Math.round(4 * scale));
    }
  }

  ctx.fillStyle = col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '산소 SpO₂' : 'SpO2', x + Math.round(6 * scale), y + Math.round(6 * scale));

  // Right stacked [%] + dynamic SpO2 limits
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('[%]', x + w - Math.round(6 * scale), y + Math.round(6 * scale));
  ctx.fillText(String(settings.alarmLimits.spo2High), x + w - Math.round(8 * scale), y + Math.round(28 * scale));
  ctx.fillText(String(settings.alarmLimits.spo2Low), x + w - Math.round(8 * scale), y + Math.round(46 * scale));

  // Bold Cyan SpO2 reading
  const valStr = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
  const fontSz = Math.min(Math.round(h * 0.68), Math.round(80 * scale));
  ctx.font = `800 ${fontSz}px ${theme.fontNumeric}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(valStr, x + w - Math.round(54 * scale), y + h * 0.56);

  // Tiny PI bar at left
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(
    vitals.artifacts.spo2SensorOff ? 'OFF' : `PI ${(vitals.perfusionIndex * 10).toFixed(1)}`,
    x + Math.round(8 * scale),
    y + h * 0.66
  );

  ctx.restore();
}

function drawNkBottomCluster(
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
  // Compact 3-cell bottom-left cluster (matching Tskin 36.5 + GAS-RR 12 + CO2(E) 38 in NIHONKOHDEN_LifeScope_TS.JPG!)
  const items: Array<{ label: string; unit: string; value: string; color: string }> = [];
  if (settings.channels.temp) {
    items.push({
      label: isKo ? '체온 T1' : 'Tskin',
      unit: '[°C]',
      value: vitals.temp.toFixed(1),
      color: theme.colors.temp,
    });
  }
  if (settings.channels.resp) {
    items.push({
      label: isKo ? '호흡 RR' : 'RR',
      unit: '[/m]',
      value: vitals.displayRr !== null ? String(vitals.displayRr) : '---',
      color: theme.colors.resp,
    });
  }
  if (settings.channels.etco2) {
    items.push({
      label: 'CO2(E)',
      unit: '[mmHg]',
      value: vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---',
      color: theme.colors.etco2,
    });
  }

  const colW = w / Math.max(1, items.length);
  items.forEach((it, idx) => {
    const cx = x + idx * colW;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = it.color;
    ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
    ctx.fillText(it.label, cx + Math.round(6 * scale), y + Math.round(8 * scale));

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(it.unit, cx + Math.round(6 * scale), y + Math.round(28 * scale));

    ctx.fillStyle = it.color;
    ctx.font = `800 ${Math.round(Math.min(h * 0.46, 52 * scale))}px ${theme.fontNumeric}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      it.value,
      cx + Math.round(6 * scale),
      y + h * 0.68,
      colW - Math.round(12 * scale)
    );
  });
  ctx.restore();
}
