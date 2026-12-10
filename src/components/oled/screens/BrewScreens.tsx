import type { MachineState, ShotMetrics } from '../../../engine/types';
import { box, MetricCell, OledButton, ProgressBar, ScreenHeader, StartButton, ValueRow } from '../controls';
import { clamp, formatDecimal, formatInteger, formatTime } from '../format';
import { OledIcon, type OledIconName } from '../OledIcons';

interface ScreenProps { state: MachineState; }

export function BrewSetupScreen({ state }: ScreenProps) {
  const recipe = state.recipes[state.selectedDrink];
  const ready = state.boilerPhase === 'ready-brew';
  const simple = state.experienceMode === 'simple';
  const editing = state.editingField;
  const proFields = [
    { key: 'pressureBar', label: 'PRESSURE', value: formatDecimal(recipe.pressureBar), unit: 'bar', numeric: recipe.pressureBar, min: 6, max: 12 },
    { key: 'yieldG', label: 'YIELD', value: formatDecimal(recipe.yieldG), unit: 'g', numeric: recipe.yieldG, min: 15, max: 60 },
    { key: 'tempC', label: 'TEMP', value: formatDecimal(recipe.tempC), unit: '°C', numeric: recipe.tempC, min: 85, max: 98 },
    { key: 'preInfS', label: 'PRE-INFUSION', value: formatInteger(recipe.preInfS), unit: 's', numeric: recipe.preInfS, min: 0, max: 15 },
  ] as const;
  const simpleFields = [
    { key: 'yieldG', label: 'AMOUNT', value: formatInteger(recipe.yieldG), unit: 'g', numeric: recipe.yieldG, min: 15, max: 60 },
    { key: 'tempC', label: 'TEMP', value: formatInteger(recipe.tempC), unit: '°C', numeric: recipe.tempC, min: 85, max: 98 },
  ] as const;
  const fields = simple ? simpleFields : proFields;

  return (
    <div className={`oled-screen oled-brew-setup${simple ? ' is-simple' : ' is-pro'}`} data-screen="brew-setup">
      <ScreenHeader icon={state.selectedDrink === 'double' ? 'cup-double' : 'cup-single'} title={state.selectedDrink === 'double' ? 'DOUBLE ESPRESSO' : 'ESPRESSO'} focused={state.focusIndex === 0} compact />
      {fields.map((field, index) => {
        const isEditing = editing === field.key;
        const focused = state.focusIndex === index + 1;
        return (
          <ValueRow
            key={field.key}
            y={simple ? 88 + index * 40 : 76 + index * 32}
            height={simple ? 40 : 32}
            label={field.label}
            value={field.value}
            unit={field.unit}
            tone={isEditing ? 'edit' : focused ? 'focus' : index === 0 && !simple ? 'bright' : 'muted'}
            numericValue={field.numeric}
            min={field.min}
            max={field.max}
            dataField={field.key}
            hint={!simple && field.key === 'preInfS' && focused ? 'Pre-wets coffee bed' : undefined}
          />
        );
      })}
      <StartButton locked={!ready} etaS={state.tempEtaS} focused={state.focusIndex === fields.length + 1} phase={state.boilerPhase} />
    </div>
  );
}

export function BrewLiveScreen({ state, done = false }: ScreenProps & { done?: boolean }) {
  const recipe = state.recipes[state.selectedDrink];
  const brew = state.activeBrew;
  const elapsed = done ? state.lastShot?.timeS ?? brew?.elapsedS ?? recipe.targetTimeS : brew?.elapsedS ?? 0;
  const yieldG = done ? state.lastShot?.yieldG ?? brew?.yieldG ?? recipe.yieldG : brew?.yieldG ?? 0;
  const pressure = done ? state.lastShot?.pressureBar ?? brew?.pressureBar ?? recipe.pressureBar : brew?.pressureBar ?? recipe.pressureBar;
  const temp = done ? state.lastShot?.tempC ?? brew?.tempC ?? recipe.tempC : brew?.tempC ?? recipe.tempC;
  const progress = done ? 1 : clamp(elapsed / Math.max(1, recipe.targetTimeS));

  return (
    <div className={`oled-screen oled-brew-live${done ? ' is-done' : ''}`} data-screen={done ? 'brew-done' : 'brew-live'}>
      {!done && <div className="oled-brew-stop"><OledIcon name="stop" size={20} /></div>}
      <div className="oled-brew-timer" style={box(120, 57, 240, 77)}><span>{formatTime(elapsed)}</span><span className="oled-brew-timer-target">/{formatTime(recipe.targetTimeS)}</span></div>
      <ProgressBar y={160} progress={progress} />
      {done && <OledIcon name="check" size={24} style={box(440, 182, 24, 24)} />}
      <MetricCell x={16} width={149} icon="scale" value={<>{formatDecimal(yieldG)} <small>g</small></>} target={done ? undefined : `/${formatInteger(recipe.yieldG)}g`} />
      <MetricCell x={166} width={149} icon="gauge" value={<>{formatDecimal(pressure)} <small>bar</small></>} target={done ? undefined : `/${formatDecimal(recipe.pressureBar)}`} />
      <MetricCell x={316} width={148} icon="thermometer" value={<>{formatDecimal(temp)} <small>°C</small></>} />
    </div>
  );
}

const resultColumns: {
  key: 'time' | 'yield' | 'pressure' | 'temp'; label: string; icon: OledIconName;
  target: (state: MachineState) => number; actual: (shot: ShotMetrics) => number; format: (value: number) => string;
}[] = [
  { key: 'time', label: 'TIME', icon: 'clock', target: (s) => s.recipes[s.selectedDrink].targetTimeS, actual: (s) => s.timeS, format: formatTime },
  { key: 'yield', label: 'YIELD', icon: 'scale', target: (s) => s.recipes[s.selectedDrink].yieldG, actual: (s) => s.yieldG, format: (v) => `${v.toFixed(1)} g` },
  { key: 'pressure', label: 'PRESS', icon: 'gauge', target: (s) => s.recipes[s.selectedDrink].pressureBar, actual: (s) => s.pressureBar, format: (v) => `${v.toFixed(1)} bar` },
  { key: 'temp', label: 'TEMP', icon: 'thermometer', target: (s) => s.recipes[s.selectedDrink].tempC, actual: (s) => s.tempC, format: (v) => `${v.toFixed(1)} °C` },
];

export function BrewResultScreen({ state }: ScreenProps) {
  const recipe = state.recipes[state.selectedDrink];
  const activeBeanName = state.beanPresets.find((bean) => bean.id === state.activeBeanId)?.name ?? 'House Espresso';
  const shot: ShotMetrics = state.lastShot ?? { timeS: recipe.targetTimeS, yieldG: recipe.yieldG, pressureBar: recipe.pressureBar, tempC: recipe.tempC, beanName: activeBeanName };

  if (state.experienceMode === 'simple') {
    const timeTarget = recipe.targetTimeS;
    const yieldTarget = recipe.yieldG;
    const displayedTime = Math.floor(shot.timeS);
    const displayedYield = Math.round(shot.yieldG);
    const timeDelta = displayedTime - timeTarget;
    const yieldDelta = displayedYield - Math.round(yieldTarget);
    return (
      <div className="oled-screen oled-result-screen is-simple" data-screen="brew-result">
        <div className="oled-simple-result-title">SHOT RESULT</div>
        <SimpleMetric x={16} label="TIME" value={formatTime(shot.timeS)} target={`TARGET ${formatTime(timeTarget)}`} delta={formatSigned(timeDelta, 's')} differs={timeDelta !== 0} />
        <span className="oled-simple-result-divider" />
        <SimpleMetric x={244} label="AMOUNT" value={`${formatInteger(shot.yieldG)} g`} target={`TARGET ${formatInteger(yieldTarget)} g`} delta={formatSigned(yieldDelta, 'g')} differs={yieldDelta !== 0} />
        <OledButton x={16} width={220} label="DONE" icon="check" focused={state.focusIndex === 0} testId="result-done" />
        <OledButton x={244} width={220} label="ADJUST RECIPE" icon="repeat" focused={state.focusIndex === 1} testId="result-adjust" />
      </div>
    );
  }

  return (
    <div className="oled-screen oled-result-screen is-pro" data-screen="brew-result">
      <div className="oled-result-grid" style={box(16, 66, 448, 112)} role="table" aria-label="Shot result: actual and target values">
        <span className="oled-result-row-head" />
        {resultColumns.map((column) => <div role="columnheader" className="oled-result-col-head" key={`head-${column.key}`}><OledIcon name={column.icon} size={16} /><span>{column.label}</span></div>)}
        <span role="rowheader" className="oled-result-row-head is-actual" aria-label="Actual">ACT</span>
        {resultColumns.map((column) => {
          const target = column.target(state);
          const actual = column.actual(shot);
          const deviates = column.format(actual) !== column.format(target);
          return <span role="cell" aria-label={`${column.label}: actual ${column.format(actual)}, target ${column.format(target)}${deviates ? ', differs from target' : ', on target'}`} className={`oled-result-cell is-actual${deviates ? ' is-deviation' : ''}`} key={`act-${column.key}`} data-deviates={deviates} data-result-metric={column.key}>{column.format(actual)}</span>;
        })}
        <span role="rowheader" className="oled-result-row-head" aria-label="Target">SET</span>
        {resultColumns.map((column) => <span role="cell" className="oled-result-cell is-target" key={`set-${column.key}`} data-result-metric={column.key}>{column.format(column.target(state))}</span>)}
      </div>
      <OledButton x={16} width={220} label="DONE" icon="check" focused={state.focusIndex === 0} testId="result-done" />
      <OledButton x={244} width={220} label="ADJUST" icon="repeat" focused={state.focusIndex === 1} testId="result-adjust" />
    </div>
  );
}

function formatSigned(value: number, unit: string): string {
  if (value === 0) return `(±0${unit})`;
  return `(${value > 0 ? '+' : '−'}${Math.abs(value)}${unit})`;
}

function SimpleMetric({ x, label, value, target, delta, differs }: { x: number; label: string; value: string; target: string; delta: string; differs: boolean }) {
  return (
    <div className="oled-simple-metric" style={box(x, 70, 220, 112)} data-deviates={differs} aria-label={`${label}: actual ${value}, ${target}, ${differs ? `${delta} from target` : 'on target'}`}>
      <span className="oled-simple-metric-label">{label} <span aria-hidden="true">{differs ? '◦' : '•'}</span></span>
      <strong>{value}</strong>
      <span className="oled-simple-metric-target">{target} <span>{delta}</span></span>
    </div>
  );
}
