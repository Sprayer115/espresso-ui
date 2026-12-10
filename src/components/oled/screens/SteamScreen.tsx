import type { MachineState } from '../../../engine/types';
import { BackChip, box, OledButton, ThermalStatusStrip } from '../controls';
import { formatInteger, formatTime } from '../format';
import { OledIcon } from '../OledIcons';

export function SteamScreen({ state }: { state: MachineState }) {
  const heating = state.boilerPhase === 'heating-steam';
  const steaming = state.boilerPhase === 'steaming' || state.steam.active;
  const complete = !heating && !steaming && state.steam.hasSteamed;
  const viewState = heating ? 'heating' : steaming ? 'steaming' : complete ? 'complete' : 'ready';

  return (
    <div className={`oled-screen oled-steam-screen is-${viewState}`} data-screen="steam" data-steam-state={viewState}>
      {!complete && <BackChip focused={state.focusIndex === 0} />}
      <OledIcon name="steam" size={viewState === 'heating' ? 52 : 48} style={box(214, viewState === 'heating' ? 76 : 66, viewState === 'heating' ? 52 : 48, viewState === 'heating' ? 52 : 48)} />
      {heating && (
        <>
          <div className="oled-steam-status" style={box(16, 138, 448, 22)}>HEATING STEAM</div>
          <ThermalStatusStrip state={state} variant="steam" />
        </>
      )}
      {!heating && !steaming && !complete && (
        <>
          <div className="oled-steam-status is-ready" style={box(16, 126, 448, 22)}>STEAM READY</div>
          <OledButton x={130} y={210} label="START STEAM" icon="play" focused={state.focusIndex === 1} testId="steam-start" />
        </>
      )}
      {steaming && (
        <>
          <div className="oled-steam-status" style={box(16, 118, 448, 22)}>STEAMING</div>
          <div className="oled-steam-timer" style={box(160, 140, 160, 46)}>{formatTime(state.steam.elapsedS)}</div>
          <OledButton x={130} y={210} label="STOP STEAM" icon="stop" focused={state.focusIndex === 1} testId="steam-stop" />
        </>
      )}
      {complete && (
        <>
          <div className="oled-steam-status is-ready" style={box(16, 132, 448, 24)}>STEAM COMPLETE · {formatTime(state.steam.elapsedS)}</div>
          <OledButton x={16} y={210} label="BACK HOME" icon="arrow-left" focused={state.focusIndex === 0} testId="steam-back-home" />
          <OledButton x={244} y={210} label="STEAM AGAIN" icon="steam" focused={state.focusIndex === 1} testId="steam-again" />
        </>
      )}
    </div>
  );
}

export function FlushScreen({ state }: { state: MachineState }) {
  const ready = state.boilerPhase === 'ready-brew';
  const cooling = state.boilerPhase === 'cooling-brew';
  const flushing = state.flush.active;
  const status = cooling ? 'COOLDOWN FLUSH' : flushing ? 'FLUSHING / HOT WATER' : 'FLUSH / HOT WATER';

  return (
    <div className="oled-screen oled-steam-screen oled-flush-screen" data-screen="flush" data-flush-state={flushing ? 'active' : 'ready'}>
      <BackChip focused={state.focusIndex === 0} />
      <OledIcon name="flush" size={52} style={box(214, 68, 52, 52)} />
      <div className={`oled-steam-status${ready || cooling ? ' is-ready' : ''}`} style={box(16, 132, 448, 22)}>{status}</div>
      {cooling && !flushing && <div className="oled-flush-subtitle" style={box(16, 158, 448, 16)}>~4× faster cooling</div>}
      {flushing ? (
        <>
          <div className="oled-flush-readout" style={box(96, 164, 288, 24)}>{formatTime(state.flush.elapsedS)} · {formatInteger(state.flush.volumeMl)} ml</div>
          <OledButton x={130} y={210} label="STOP FLUSH" icon="stop" focused={state.focusIndex === 1} testId="flush-stop" />
        </>
      ) : (
        <OledButton x={130} y={210} label={cooling ? 'FLUSH TO COOL' : ready ? 'FLUSH' : 'LOCKED UNTIL READY'} icon={ready || cooling ? 'play' : 'lock'} focused={state.focusIndex === 1} disabled={!ready && !cooling} testId="flush-cool-action" />
      )}
    </div>
  );
}
