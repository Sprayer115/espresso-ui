import type { MachineState } from '../../engine/types';
import { clamp, formatInteger, formatTime } from './format';
import { OledIcon } from './OledIcons';

export interface StatusBarProps {
  state: Pick<
    MachineState,
    | 'waterPct'
    | 'descaleDue'
    | 'boilerPhase'
    | 'currentTempC'
    | 'tempEtaS'
    | 'tempEtaTotalS'
  >;
}

export function StatusBar({ state }: StatusBarProps) {
  const { boilerPhase, currentTempC, tempEtaS, tempEtaTotalS } = state;
  const isHeating = boilerPhase === 'heating-brew' || boilerPhase === 'heating-steam';
  const isCooling = boilerPhase === 'cooling-brew';
  const isReady = boilerPhase === 'ready-brew' || boilerPhase === 'ready-steam' || boilerPhase === 'steaming';
  const progress = clamp(1 - tempEtaS / Math.max(1, tempEtaTotalS));

  return (
    <div className="oled-status-bar" aria-label="Machine status">
      <div className="oled-water-status">
        <OledIcon name={state.waterPct <= 0 ? 'tank-empty' : 'droplet'} size={20} />
        <span>{formatInteger(state.waterPct)}%</span>
        {state.descaleDue && (
          <span className="oled-maintenance-badges" aria-label="Descaling due">
            <OledIcon name="alert" size={14} />
          </span>
        )}
      </div>
      <div className="oled-boiler-status" data-testid="status-boiler">
        {isReady && <span className="oled-ready-dot" />}
        {(isHeating || isCooling) && <span className="oled-temperature-arrow">{isHeating ? '↑' : '↓'}</span>}
        <span>{formatInteger(currentTempC)} °C</span>
        {(isHeating || isCooling) && (
          <>
            <progress
              className="oled-status-progress"
              aria-label={isHeating ? 'Boiler heating progress' : 'Boiler cooling progress'}
              max={1}
              value={progress}
            />
            <span className="oled-boiler-eta">
              <OledIcon name="hourglass" size={14} className="oled-status-hourglass" />
              <span>{formatTime(tempEtaS)}</span>
            </span>
          </>
        )}
      </div>
      <div className="oled-status-divider" />
    </div>
  );
}
