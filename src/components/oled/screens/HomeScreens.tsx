import type { DrinkKind, MachineState } from '../../../engine/types';
import { formatDecimal, formatInteger } from '../format';
import { OledIcon, type OledIconName } from '../OledIcons';
import { box, ThermalStatusStrip } from '../controls';

interface ScreenProps {
  state: MachineState;
}

const tiles: { label: string; icon: OledIconName; drink?: DrinkKind }[] = [
  { label: 'ESPRESSO', icon: 'cup-single', drink: 'espresso' },
  { label: 'DOUBLE', icon: 'cup-double', drink: 'double' },
  { label: 'STEAM', icon: 'steam' },
  { label: 'FLUSH', icon: 'flush' },
  { label: 'SETTINGS', icon: 'gear' },
];

export function HomeScreen({ state }: ScreenProps) {
  const brewReady = state.boilerPhase === 'ready-brew';
  const cooling = state.boilerPhase === 'cooling-brew';
  const heating = state.boilerPhase === 'heating-brew';
  const alertFocused = state.focusIndex === 5;
  const contextDrink = state.focusIndex === 0 ? 'espresso' : state.focusIndex === 1 ? 'double' : state.selectedDrink;
  const recipe = state.recipes[contextDrink];

  return (
    <div className="oled-screen oled-home-screen" data-screen="home">
      {tiles.map((tile, index) => {
        const enabled = tile.label === 'SETTINGS' || brewReady || (tile.label === 'FLUSH' && cooling);
        const disabled = !enabled;
        const focused = state.focusIndex === index;
        return (
          <div
            key={tile.label}
            className={`oled-home-tile${focused ? ' is-focused' : ''}${disabled ? ' is-disabled' : ''}`}
            style={box(16 + index * 91, 54, 84, 112)}
            data-home-key={tile.label.toLowerCase()}
            data-focused={focused}
            data-disabled={disabled}
          >
            <div className="oled-home-key-pad">
              <OledIcon name={tile.icon} size={30} strokeWidth={1.35} style={box(26, 21, 30, 30)} />
              <span className="oled-home-tile-label">{tile.label}</span>
              {tile.label === 'SETTINGS' && state.descaleDue && (
                <OledIcon name="alert" size={12} color="#fff" style={box(64, 8, 12, 12)} />
              )}
            </div>
            <div className="oled-home-key-light" data-testid="home-key-light-bar" />
          </div>
        );
      })}

      {(heating || cooling) && <ThermalStatusStrip state={state} variant={cooling ? 'cooldown' : 'compact'} />}
      {brewReady && <span className="oled-home-shelf" style={box(16, 190, 448, 1)} />}

      {state.descaleDue ? (
        <div className={`oled-home-descale-alert${alertFocused ? ' is-focused' : ''}`} style={box(112, 236, 256, 26)}>
          <OledIcon name="alert" size={13} />
          <span>DESCALE DUE · BREW OK</span>
        </div>
      ) : brewReady ? (
        <div className="oled-home-context" style={box(48, 218, 384, 24)}>
          <div className="oled-home-context-slot">
            {(state.focusIndex === 0 || state.focusIndex === 1) && <ContextReadout icon="scale" value={`${formatDecimal(recipe.yieldG)} g`} />}
          </div>
          <div className="oled-home-context-slot">
            {(state.focusIndex === 0 || state.focusIndex === 1) && <ContextReadout icon="gauge" value={`${formatDecimal(recipe.pressureBar)} bar`} />}
          </div>
          <div className="oled-home-context-slot">
            {state.focusIndex <= 3 && <ContextReadout icon="thermometer" value={state.focusIndex === 2 ? '140.0 °C' : `${formatDecimal(recipe.tempC)} °C`} />}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ContextReadout({ icon, value }: { icon: OledIconName; value: string }) {
  return (
    <span className="oled-home-context-readout">
      <OledIcon name={icon} size={16} />
      <span>{value}</span>
    </span>
  );
}

export function StandbyScreen({ state }: ScreenProps) {
  return (
    <div className="oled-screen oled-standby-screen" data-screen="standby">
      <div className="oled-standby-temperature"><span>↓</span><span>{formatInteger(state.currentTempC)} °C</span></div>
      <span className="oled-standby-hint">PRESS POWER OR KNOB TO WAKE</span>
      {state.descaleDue && <span className="oled-standby-descale">DESCALE DUE</span>}
    </div>
  );
}
