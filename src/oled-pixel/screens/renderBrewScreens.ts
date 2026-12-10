import type { MachineState, ShotMetrics } from '../../engine/types';
import { clamp, formatDecimal, formatInteger, formatTime } from '../../components/oled/format';
import type { PixelFontId, PixelGfx, PixelIconName } from '../contracts';

interface BrewField {
  key: 'pressureBar' | 'yieldG' | 'tempC' | 'preInfS';
  label: string;
  value: string;
  unit: string;
  numeric: number;
  min: number;
  max: number;
}

interface ResultColumn {
  key: 'time' | 'yield' | 'pressure' | 'temp';
  label: string;
  icon: PixelIconName;
  target: (state: MachineState) => number;
  actual: (shot: ShotMetrics) => number;
  format: (value: number) => string;
  unit: string;
}

const RESULT_COLUMNS: readonly ResultColumn[] = [
  {
    key: 'time',
    label: 'TIME',
    icon: 'clock',
    target: (state) => state.recipes[state.selectedDrink].targetTimeS,
    actual: (shot) => shot.timeS,
    format: formatTime,
    unit: '',
  },
  {
    key: 'yield',
    label: 'YIELD',
    icon: 'scale',
    target: (state) => state.recipes[state.selectedDrink].yieldG,
    actual: (shot) => shot.yieldG,
    format: (value) => value.toFixed(1),
    unit: 'g',
  },
  {
    key: 'pressure',
    label: 'PRESS',
    icon: 'gauge',
    target: (state) => state.recipes[state.selectedDrink].pressureBar,
    actual: (shot) => shot.pressureBar,
    format: (value) => value.toFixed(1),
    unit: 'bar',
  },
  {
    key: 'temp',
    label: 'TEMP',
    icon: 'thermometer',
    target: (state) => state.recipes[state.selectedDrink].tempC,
    actual: (shot) => shot.tempC,
    format: (value) => value.toFixed(1),
    unit: '°C',
  },
];

function fillPanel(
  gfx: PixelGfx,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  on: boolean,
): void {
  const right = x + width - 1;
  const bottom = y + height - 1;
  gfx.fillRect(x + radius, y, width - radius * 2, height, on);
  gfx.fillRect(x, y + radius, width, height - radius * 2, on);
  gfx.fillCircle(x + radius, y + radius, radius, on);
  gfx.fillCircle(right - radius, y + radius, radius, on);
  gfx.fillCircle(x + radius, bottom - radius, radius, on);
  gfx.fillCircle(right - radius, bottom - radius, radius, on);
}

function strokePanel(
  gfx: PixelGfx,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  thickness: number,
): void {
  const right = x + width - 1;
  const bottom = y + height - 1;
  gfx.fillRect(x + radius, y, width - radius * 2, thickness);
  gfx.fillRect(x + radius, bottom - thickness + 1, width - radius * 2, thickness);
  gfx.fillRect(x, y + radius, thickness, height - radius * 2);
  gfx.fillRect(right - thickness + 1, y + radius, thickness, height - radius * 2);
  gfx.drawArc(x + radius, y + radius, radius, 270, 360, thickness);
  gfx.drawArc(right - radius, y + radius, radius, 0, 90, thickness);
  gfx.drawArc(right - radius, bottom - radius, radius, 90, 180, thickness);
  gfx.drawArc(x + radius, bottom - radius, radius, 180, 270, thickness);
}

function drawToleranceDot(gfx: PixelGfx, x: number, y: number, onTarget: boolean): void {
  if (onTarget) gfx.fillCircle(x, y, 2);
  else gfx.drawCircle(x, y, 2);
}

function drawButton(
  gfx: PixelGfx,
  x: number,
  y: number,
  width: number,
  label: string,
  icon: PixelIconName,
  focused: boolean,
): void {
  const height = 38;
  strokePanel(gfx, x, y, width, height, 6, focused ? 2 : 1);
  if (focused) gfx.fillDitherRect(x + 3, y + 3, width - 6, height - 6, '12%');

  const textOptions = { font: '8x12', letterSpacing: 1 } as const;
  const textWidth = gfx.measureText(label, textOptions).width;
  const contentWidth = 16 + 8 + textWidth;
  const contentX = Math.round(x + (width - contentWidth) / 2);
  gfx.drawIcon(icon, contentX, y + 11, 16);
  gfx.drawText(contentX + 24, y + 13, label, textOptions);
}

function drawHeader(gfx: PixelGfx, state: MachineState): void {
  const focused = state.focusIndex === 0;
  if (focused) strokePanel(gfx, 16, 38, 80, 26, 5, 1);
  gfx.drawIcon('arrow-left', 20, 44, 14);
  gfx.drawText(41, 47, 'BACK', { font: '5x7', letterSpacing: 1 });
  gfx.drawIcon(state.selectedDrink === 'double' ? 'cup-double' : 'cup-single', 106, 41, 20);
  gfx.drawText(134, 42, state.selectedDrink === 'double' ? 'DOUBLE ESPRESSO' : 'ESPRESSO', {
    font: '8x12',
    letterSpacing: 1,
  });
}

function drawValueRow(
  gfx: PixelGfx,
  state: MachineState,
  field: BrewField,
  index: number,
  simple: boolean,
): void {
  const y = simple ? 86 + index * 42 : 74 + index * 32;
  const height = simple ? 40 : 30;
  const editing = state.editingField === field.key;
  const focused = state.focusIndex === index + 1;
  const on = !editing;

  if (editing) {
    fillPanel(gfx, 16, y, 448, height, 5, true);
  } else if (focused) {
    strokePanel(gfx, 16, y, 448, height, 5, 2);
  } else {
    gfx.drawDottedHLine(28, y + height - 1, 424, 3);
  }

  const textY = Math.round(y + (height - 12) / 2) - (editing ? 1 : 0);
  gfx.drawText(30, textY, field.label, {
    font: '8x12',
    on,
    letterSpacing: simple ? 1 : 0,
  });

  if (!simple && field.key === 'preInfS' && focused && !editing) {
    gfx.drawText(158, textY + 2, 'Pre-wets coffee bed', { font: '5x7' });
  }

  const valueOptions = { font: '8x12', on } as const;
  const valueWidth = gfx.measureText(field.value, valueOptions).width;
  const unitWidth = gfx.measureText(field.unit, { font: '5x7', on }).width;
  const chevronWidth = editing ? 22 : 0;
  const contentWidth = chevronWidth * 2 + valueWidth + 5 + unitWidth;
  let valueX = 450 - contentWidth;

  if (editing) {
    gfx.drawText(valueX, textY, '<', { font: '8x12', on: false });
    valueX += chevronWidth;
  }
  gfx.drawText(valueX, textY, field.value, valueOptions);
  gfx.drawText(valueX + valueWidth + 5, textY + 5, field.unit, { font: '5x7', on });
  if (editing) {
    gfx.drawText(valueX + valueWidth + 5 + unitWidth + 8, textY, '>', {
      font: '8x12',
      on: false,
    });
  }

  if (editing) {
    const progress = clamp((field.numeric - field.min) / Math.max(1, field.max - field.min));
    const trackX = 30;
    const trackWidth = 420;
    const trackY = y + height - 4;
    gfx.drawHLine(trackX, trackY, trackWidth, false);
    gfx.fillRect(trackX, trackY - 1, Math.round(trackWidth * progress), 3, false);
    gfx.fillRect(trackX + Math.round(trackWidth * progress) - 1, trackY - 2, 3, 5, false);
  }
}

function drawStartButton(gfx: PixelGfx, state: MachineState, fieldCount: number): void {
  const ready = state.boilerPhase === 'ready-brew';
  const focused = state.focusIndex === fieldCount + 1;
  const x = 130;
  const y = 210;
  const width = 220;
  const height = 38;
  const label = ready
    ? 'START'
    : `${state.boilerPhase === 'cooling-brew' ? 'COOLING' : 'HEATING'} · ${formatTime(state.tempEtaS)}`;

  if (ready) {
    strokePanel(gfx, x, y, width, height, 6, focused ? 2 : 1);
    if (focused) gfx.fillDitherRect(x + 3, y + 3, width - 6, height - 6, '12%');
  } else {
    gfx.strokeDashedRect(x, y, width, height, 4, 3);
    if (focused) gfx.strokeRect(x + 2, y + 2, width - 4, height - 4, 1);
  }

  const textOptions = { font: '8x12', letterSpacing: ready ? 1 : 0 } as const;
  const textWidth = gfx.measureText(label, textOptions).width;
  const contentWidth = 16 + 8 + textWidth;
  const contentX = Math.round(x + (width - contentWidth) / 2);
  gfx.drawIcon(ready ? 'play' : 'lock', contentX, y + 11, 16);
  gfx.drawText(contentX + 24, y + 13, label, textOptions);
}

export function renderBrewSetupScreen(gfx: PixelGfx, state: MachineState): void {
  const recipe = state.recipes[state.selectedDrink];
  const simple = state.experienceMode === 'simple';
  const fields: BrewField[] = simple
    ? [
        { key: 'yieldG', label: 'AMOUNT', value: formatInteger(recipe.yieldG), unit: 'g', numeric: recipe.yieldG, min: 15, max: 60 },
        { key: 'tempC', label: 'TEMP', value: formatInteger(recipe.tempC), unit: '°C', numeric: recipe.tempC, min: 85, max: 98 },
      ]
    : [
        { key: 'pressureBar', label: 'PRESSURE', value: formatDecimal(recipe.pressureBar), unit: 'bar', numeric: recipe.pressureBar, min: 6, max: 12 },
        { key: 'yieldG', label: 'YIELD', value: formatDecimal(recipe.yieldG), unit: 'g', numeric: recipe.yieldG, min: 15, max: 60 },
        { key: 'tempC', label: 'TEMP', value: formatDecimal(recipe.tempC), unit: '°C', numeric: recipe.tempC, min: 85, max: 98 },
        { key: 'preInfS', label: 'PRE-INFUSION', value: formatInteger(recipe.preInfS), unit: 's', numeric: recipe.preInfS, min: 0, max: 15 },
      ];

  drawHeader(gfx, state);
  fields.forEach((field, index) => drawValueRow(gfx, state, field, index, simple));
  drawStartButton(gfx, state, fields.length);
}

function drawLiveMetric(
  gfx: PixelGfx,
  x: number,
  icon: PixelIconName,
  value: number,
  unit: string,
  target?: string,
): void {
  const valueText = formatDecimal(value);
  const valueOptions = { font: '16x24' } as const;
  const valueWidth = gfx.measureText(valueText, valueOptions).width;
  gfx.drawIcon(icon, x, 216, 22);
  gfx.drawText(x + 29, 212, valueText, valueOptions);
  gfx.drawText(x + 33 + valueWidth, 226, unit, { font: '5x7' });
  if (target !== undefined) {
    gfx.drawText(x + 29, 244, target, { font: '5x7', letterSpacing: 0 });
  }
}

export function renderBrewLiveScreen(gfx: PixelGfx, state: MachineState, done = false): void {
  const recipe = state.recipes[state.selectedDrink];
  const brew = state.activeBrew;
  const elapsed = done ? state.lastShot?.timeS ?? brew?.elapsedS ?? recipe.targetTimeS : brew?.elapsedS ?? 0;
  const yieldG = done ? state.lastShot?.yieldG ?? brew?.yieldG ?? recipe.yieldG : brew?.yieldG ?? 0;
  const pressure = done ? state.lastShot?.pressureBar ?? brew?.pressureBar ?? recipe.pressureBar : brew?.pressureBar ?? recipe.pressureBar;
  const temp = done ? state.lastShot?.tempC ?? brew?.tempC ?? recipe.tempC : brew?.tempC ?? recipe.tempC;
  const progress = done ? 1 : clamp(elapsed / Math.max(1, recipe.targetTimeS));

  if (done) {
    gfx.drawText(16, 48, 'DONE', { font: '8x12', letterSpacing: 1 });
  } else {
    gfx.drawIcon('stop', 16, 44, 20);
  }

  const elapsedText = formatTime(elapsed);
  const targetText = `/${formatTime(recipe.targetTimeS)}`;
  const elapsedOptions = { font: '24x40' } as const;
  const targetOptions = { font: '16x24' } as const;
  const elapsedWidth = gfx.measureText(elapsedText, elapsedOptions).width;
  const targetWidth = gfx.measureText(targetText, targetOptions).width;
  const timerX = Math.round((gfx.width - elapsedWidth - 8 - targetWidth) / 2);
  gfx.drawText(timerX, 58, elapsedText, elapsedOptions);
  gfx.drawText(timerX + elapsedWidth + 8, 76, targetText, targetOptions);

  gfx.drawProgressBar(16, 154, 448, 6, progress, 'solid');
  if (done) gfx.drawIcon('check', 440, 180, 24);

  drawLiveMetric(gfx, 16, 'scale', yieldG, 'g', done ? undefined : `/${formatInteger(recipe.yieldG)}g`);
  drawLiveMetric(gfx, 166, 'gauge', pressure, 'bar', done ? undefined : `/${formatDecimal(recipe.pressureBar)}`);
  drawLiveMetric(gfx, 316, 'thermometer', temp, '°C');
}

function drawResultValue(
  gfx: PixelGfx,
  centerX: number,
  y: number,
  value: string,
  unit: string,
  font: PixelFontId,
): number {
  const valueWidth = gfx.measureText(value, { font }).width;
  const unitWidth = unit ? gfx.measureText(unit, { font: '5x7' }).width + 3 : 0;
  const totalWidth = valueWidth + unitWidth;
  const x = Math.round(centerX - totalWidth / 2);
  gfx.drawText(x, y, value, { font });
  if (unit) {
    const unitY = y + (font === '16x24' ? 14 : font === '8x12' ? 4 : 26);
    gfx.drawText(x + valueWidth + 3, unitY, unit, { font: '5x7' });
  }
  return totalWidth;
}

function formatSigned(value: number, unit: string): string {
  if (value === 0) return `(±0${unit})`;
  return `(${value > 0 ? '+' : '-'}${Math.abs(value)}${unit})`;
}

function drawSimpleResult(
  gfx: PixelGfx,
  state: MachineState,
  shot: ShotMetrics,
): void {
  const recipe = state.recipes[state.selectedDrink];
  const displayedTime = Math.floor(shot.timeS);
  const displayedYield = Math.round(shot.yieldG);
  const timeDelta = displayedTime - recipe.targetTimeS;
  const yieldDelta = displayedYield - Math.round(recipe.yieldG);

  gfx.drawText(240, 42, 'SHOT RESULT', { font: '8x12', align: 'center', letterSpacing: 1 });
  gfx.drawVLine(240, 70, 112);

  const metrics = [
    { x: 128, label: 'TIME', value: formatTime(shot.timeS), unit: '', target: `TARGET ${formatTime(recipe.targetTimeS)}`, delta: formatSigned(timeDelta, 's'), differs: timeDelta !== 0 },
    { x: 356, label: 'AMOUNT', value: formatInteger(shot.yieldG), unit: 'g', target: `TARGET ${formatInteger(recipe.yieldG)} g`, delta: formatSigned(yieldDelta, 'g'), differs: yieldDelta !== 0 },
  ];

  for (const metric of metrics) {
    const labelWidth = gfx.measureText(metric.label, { font: '8x12', letterSpacing: 1 }).width;
    const labelX = Math.round(metric.x - (labelWidth + 9) / 2);
    gfx.drawText(labelX, 72, metric.label, { font: '8x12', letterSpacing: 1 });
    drawToleranceDot(gfx, labelX + labelWidth + 6, 77, !metric.differs);
    drawResultValue(gfx, metric.x, 94, metric.value, metric.unit, '24x40');
    gfx.drawText(metric.x, 146, metric.target, { font: '8x12', align: 'center' });
    gfx.drawText(metric.x, 165, metric.delta, { font: '8x12', align: 'center' });
  }

  drawButton(gfx, 16, 210, 220, 'DONE', 'check', state.focusIndex === 0);
  drawButton(gfx, 244, 210, 220, 'ADJUST RECIPE', 'repeat', state.focusIndex === 1);
}

function drawDialInSummary(
  gfx: PixelGfx,
  state: MachineState,
  shot: ShotMetrics,
): void {
  const recipe = state.recipes[state.selectedDrink];
  const timeDelta = Math.floor(shot.timeS) - recipe.targetTimeS;
  const fast = timeDelta < -3;
  const slow = timeDelta > 3;
  const verdict = fast || slow ? `${fast ? 'FAST' : 'SLOW'} ${formatSigned(timeDelta, 's')}` : 'ON TARGET';
  const tip = fast ? 'GRIND FINER / +YIELD' : slow ? 'GRIND COARSER' : 'BALANCED';

  gfx.drawDottedHLine(16, 166, 448, 3);
  if (!fast && !slow) gfx.drawIcon('check', 120, 174, 14);
  gfx.drawText(240, 174, verdict, { font: '8x12', align: 'center', letterSpacing: 1 });
  gfx.drawText(240, 190, tip, { font: '5x7', align: 'center', letterSpacing: 1 });
}

export function renderBrewResultScreen(gfx: PixelGfx, state: MachineState): void {
  const recipe = state.recipes[state.selectedDrink];
  const activeBeanName = state.beanPresets.find((bean) => bean.id === state.activeBeanId)?.name ?? 'House Espresso';
  const shot: ShotMetrics = state.lastShot ?? {
    timeS: recipe.targetTimeS,
    yieldG: recipe.yieldG,
    pressureBar: recipe.pressureBar,
    tempC: recipe.tempC,
    beanName: activeBeanName,
  };

  if (state.experienceMode === 'simple') {
    drawSimpleResult(gfx, state, shot);
    return;
  }

  const dialIn = state.dialInEnabled;
  const actualY = dialIn ? 82 : 94;
  const targetY = dialIn ? 113 : 132;
  const previousY = 139;
  const columnCenters = [103, 206, 309, 412];

  gfx.drawDottedHLine(52, 72, 412, 3);
  RESULT_COLUMNS.forEach((column, index) => {
    const centerX = columnCenters[index];
    const labelWidth = gfx.measureText(column.label, { font: '5x7', letterSpacing: 1 }).width;
    const headerWidth = 12 + 4 + labelWidth;
    const headerX = Math.round(centerX - headerWidth / 2);
    gfx.drawIcon(column.icon, headerX, 47, 12);
    gfx.drawText(headerX + 16, 63, column.label, { font: '5x7', letterSpacing: 1 });

    const target = column.target(state);
    const actual = column.actual(shot);
    const differs = column.format(actual) !== column.format(target);
    const actualWidth = drawResultValue(gfx, centerX, actualY, column.format(actual), column.unit, '16x24');
    drawToleranceDot(gfx, Math.min(centerX + 45, Math.round(centerX + actualWidth / 2) + 7), actualY + 9, !differs);
    drawResultValue(gfx, centerX, targetY, column.format(target), column.unit, '8x12');

    if (dialIn) {
      if (state.prevShot) {
        const previous = column.actual(state.prevShot);
        drawResultValue(gfx, centerX - 7, previousY, column.format(previous), '', '8x12');
        const delta = actual - previous;
        if (Math.abs(delta) >= 0.05) {
          const deltaText = column.key === 'time'
            ? `${delta > 0 ? '+' : '-'}${formatTime(Math.abs(delta))}`
            : `${delta > 0 ? '+' : '-'}${Math.abs(delta).toFixed(1)}`;
          gfx.drawText(centerX + 37, previousY + 4, deltaText, { font: '5x7', align: 'center' });
        }
      } else {
        gfx.drawText(centerX, previousY + 2, '--', { font: '8x12', align: 'center' });
      }
    }
  });

  gfx.drawText(20, actualY + 8, 'ACT', { font: '5x7', letterSpacing: 1 });
  gfx.drawText(20, targetY + 3, 'SET', { font: '5x7', letterSpacing: 1 });
  if (dialIn) {
    gfx.drawText(20, previousY + 3, 'PREV', { font: '5x7', letterSpacing: 0 });
    drawDialInSummary(gfx, state, shot);
  }

  const buttonY = dialIn ? 214 : 210;
  drawButton(gfx, 16, buttonY, 220, 'DONE', 'check', state.focusIndex === 0);
  drawButton(gfx, 244, buttonY, 220, 'ADJUST', 'repeat', state.focusIndex === 1);
}
