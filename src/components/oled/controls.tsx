import type { CSSProperties, ReactNode } from 'react';
import type { MachineState } from '../../engine/types';
import { clamp, formatTime } from './format';
import { OledIcon, type OledIconName } from './OledIcons';

export function box(x: number, y: number, width: number, height: number): CSSProperties {
  return { position: 'absolute', left: x, top: y, width, height };
}

export function BackChip({
  kind = 'back',
  focused = false,
  x = 16,
  y = 40,
  label,
}: {
  kind?: 'back' | 'stop' | 'close' | 'check';
  focused?: boolean;
  x?: number;
  y?: number;
  label?: string;
}) {
  const icon: OledIconName = kind === 'back' ? 'arrow-left' : kind === 'stop' ? 'stop' : kind === 'close' ? 'x' : 'check';
  const visibleLabel = label ?? (kind === 'back' ? 'BACK' : kind === 'close' ? 'CANCEL' : undefined);
  return (
    <div
      className={`oled-back-chip${focused ? ' is-focused' : ''}${visibleLabel ? ' has-label' : ''}`}
      style={box(x, y, visibleLabel ? (kind === 'close' ? 96 : 82) : 32, visibleLabel ? 26 : 32)}
      data-testid={visibleLabel ? `back-${visibleLabel.toLowerCase()}` : undefined}
    >
      <OledIcon name={icon} size={visibleLabel ? 14 : 20} strokeWidth={1.5} />
      {visibleLabel && <span>{visibleLabel}</span>}
    </div>
  );
}

export function ScreenHeader({
  icon,
  title,
  focused = true,
  compact = false,
}: {
  icon: OledIconName;
  title: string;
  focused?: boolean;
  compact?: boolean;
}) {
  return (
    <>
      <BackChip focused={focused} y={compact ? 38 : 40} />
      <OledIcon
        name={icon}
        size={compact ? 20 : 24}
        style={box(compact ? 104 : 60, compact ? 41 : 44, compact ? 20 : 24, compact ? 20 : 24)}
      />
      <div
        className="oled-screen-title"
        style={box(compact ? 130 : 92, compact ? 38 : 40, compact ? 280 : 372, compact ? 26 : 32)}
      >
        {title}
      </div>
    </>
  );
}

export type ValueRowTone = 'muted' | 'bright' | 'focus' | 'edit';

export function ValueRow({
  y,
  label,
  value,
  unit,
  tone = 'muted',
  min = 0,
  max = 100,
  numericValue = 0,
  height = 32,
  hint,
  dataField,
}: {
  y: number;
  label: string;
  value: string;
  unit?: string;
  tone?: ValueRowTone;
  min?: number;
  max?: number;
  numericValue?: number;
  height?: number;
  hint?: string;
  dataField?: string;
}) {
  const progress = clamp((numericValue - min) / Math.max(1, max - min));
  return (
    <div className={`oled-value-row is-${tone}`} style={box(16, y, 448, height)} data-brew-field={dataField}>
      <span className="oled-value-row-label">
        <span>{label}</span>
        {hint && <span className="oled-value-row-hint">{hint}</span>}
      </span>
      <span className="oled-value-row-value">
        {tone === 'edit' && <span className="oled-edit-chevron">‹</span>}
        <span>{value}</span>
        {unit && <span className="oled-value-row-unit">{unit}</span>}
        {tone === 'edit' && <span className="oled-edit-chevron">›</span>}
      </span>
      {tone === 'edit' && (
        <span className="oled-edit-range" aria-hidden="true">
          <span className="oled-edit-range-fill" style={{ width: `${progress * 100}%` }} />
          <span className="oled-edit-range-tick" style={{ left: `${progress * 100}%` }} />
        </span>
      )}
    </div>
  );
}

export function StartButton({
  locked,
  etaS,
  focused,
  phase,
}: {
  locked: boolean;
  etaS: number;
  focused: boolean;
  phase?: MachineState['boilerPhase'];
}) {
  const lockLabel = phase === 'cooling-brew' ? 'COOLING' : 'HEATING';
  return (
    <div
      className={`oled-start-button${locked ? ' is-locked' : ' is-ready'}${focused ? ' is-focused' : ''}`}
      style={box(130, 210, 220, 38)}
      data-testid="brew-start"
    >
      <OledIcon name={locked ? 'lock' : 'play'} size={16} />
      <span>{locked ? `${lockLabel} · ${formatTime(etaS)}` : 'START'}</span>
    </div>
  );
}

export function OledButton({
  x,
  y = 210,
  width = 220,
  height = 38,
  label,
  icon,
  focused = false,
  disabled = false,
  testId,
}: {
  x: number;
  y?: number;
  width?: number;
  height?: number;
  label: string;
  icon?: OledIconName;
  focused?: boolean;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <div
      className={`oled-button${focused ? ' is-focused' : ''}${disabled ? ' is-disabled' : ''}`}
      style={box(x, y, width, height)}
      data-testid={testId}
    >
      {icon && <OledIcon name={icon} size={16} />}
      <span>{label}</span>
    </div>
  );
}

export function ProgressBar({
  y,
  progress,
  x = 16,
  width = 448,
  height = 4,
}: {
  y: number;
  progress: number;
  x?: number;
  width?: number;
  height?: number;
}) {
  return (
    <div className="oled-progress-track" style={box(x, y, width, height)}>
      <div className="oled-progress-fill" style={{ width: `${clamp(progress) * 100}%` }} />
    </div>
  );
}

export function ThermalStatusStrip({
  state,
  variant,
}: {
  state: MachineState;
  variant: 'compact' | 'cooldown' | 'steam';
}) {
  const heating = state.boilerPhase === 'heating-brew' || state.boilerPhase === 'heating-steam';
  const progress = clamp(1 - state.tempEtaS / Math.max(1, state.tempEtaTotalS));
  const height = variant === 'cooldown' ? 56 : variant === 'steam' ? 46 : 36;
  const y = variant === 'cooldown' ? 198 : variant === 'steam' ? 208 : 194;
  const label = `${heating ? 'HEATING' : 'COOLING'} TO ${Math.round(state.targetTempC)}°C`;
  return (
    <div
      className={`oled-thermal-strip is-${variant}`}
      style={box(16, y, 448, height)}
      data-testid="thermal-strip"
    >
      <div className="oled-thermal-heading">
        <OledIcon name={heating ? 'thermometer-heat' : 'thermometer-cool'} size={18} />
        <span className="oled-thermal-title">{label}</span>
      </div>
      <span className="oled-thermal-time">
        <OledIcon name="hourglass" size={13} />
        <strong>{formatTime(state.tempEtaS)}</strong>
        <span>/ {formatTime(state.tempEtaTotalS)}</span>
      </span>
      <div className="oled-thermal-progress" aria-hidden="true">
        <div style={{ width: `${progress * 100}%` }} />
      </div>
      {variant === 'cooldown' && <span className="oled-thermal-hint">FLUSH COOLS FASTER</span>}
    </div>
  );
}

export function DescaleStepTrack({ current }: { current: 1 | 2 | 3 | 4 | 5 }) {
  const stages = ['MIX', 'CUP', 'RUN', 'RINSE'];
  return (
    <div className="oled-descale-track" aria-label={`Descaling step ${Math.min(current, 4)} of 4`}>
      {stages.map((stage, index) => {
        const step = index + 1;
        return (
          <div className={`oled-descale-stage${current === step ? ' is-current' : ''}${current > step ? ' is-done' : ''}`} key={stage}>
            {index > 0 && <span className="oled-descale-connector" />}
            <span className="oled-descale-node">{step}</span>
            <span className="oled-descale-stage-label">{stage}</span>
          </div>
        );
      })}
    </div>
  );
}

export function TogglePill({ on }: { on: boolean }) {
  return <span className={`oled-toggle-pill${on ? ' is-on' : ''}`}>{on ? 'ON' : 'OFF'}</span>;
}

export function ModePill({ mode }: { mode: MachineState['experienceMode'] }) {
  return <span className="oled-mode-pill">{mode === 'simple' ? 'SIMPLE' : 'PRO'}</span>;
}

export function MetricCell({
  x,
  icon,
  value,
  target,
  width = 149,
}: {
  x: number;
  icon: OledIconName;
  value: ReactNode;
  target?: ReactNode;
  width?: number;
}) {
  return (
    <div className="oled-inline-metric" style={box(x, 216, width, 40)}>
      <OledIcon name={icon} size={24} />
      <span className="oled-inline-metric-value">{value}</span>
      {target !== undefined && <span className="oled-inline-metric-target">{target}</span>}
    </div>
  );
}
