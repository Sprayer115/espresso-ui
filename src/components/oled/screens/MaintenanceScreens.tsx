import type { MachineState } from '../../../engine/types';
import { BackChip, box, DescaleStepTrack, OledButton, ProgressBar } from '../controls';
import { clamp, formatTime } from '../format';
import { DescaleIllustration, OledIcon } from '../OledIcons';

export function DescaleDueScreen({ state }: { state: MachineState }) {
  return (
    <div className="oled-screen" data-screen="descale-due">
      <OledIcon name="descale" size={56} className="oled-message-icon" />
      <div className="oled-message-title">DESCALE DUE</div>
      <div className="oled-message-subtitle oled-descale-duration">4 STEPS · ~20 MIN</div>
      <div className="oled-descale-nonblocking">Brewing still possible · Action recommended</div>
      <OledButton x={16} label="LATER" focused={state.focusIndex === 0} />
      <OledButton x={244} label="START" focused={state.focusIndex !== 0} />
    </div>
  );
}

export function DescaleStepScreen({ state }: { state: MachineState }) {
  const step = state.descale.step;
  if (step === 5) {
    return (
      <div className="oled-screen oled-descale-complete" data-screen="descale-step" data-descale-step="5">
        <OledIcon name="check" size={48} style={box(216, 77, 48, 48)} />
        <div className="oled-message-title">DESCALING COMPLETE</div>
        <OledButton x={130} y={187} width={220} label="RETURN TO HOME" icon="home" focused testId="descale-return-home" />
      </div>
    );
  }

  const titles = ['ADD DESCALER TO TANK', 'PLACE CONTAINER', 'DESCALING IN PROGRESS', 'RINSE & REFILL TANK'];
  const next = ['NEXT: PLACE CONTAINER', 'NEXT: AUTOMATIC DESCALING', 'NEXT: RINSE & REFILL TANK', 'FINAL STEP'];
  const illustrations = ['tank', 'container', 'running', 'rinse'] as const;
  const running = step === 3;
  const progress = clamp(1 - state.descale.remainingS / 760);

  return (
    <div className="oled-screen oled-descale-step" data-screen="descale-step" data-descale-step={step}>
      <BackChip kind="close" focused={state.focusIndex === 1} x={16} y={39} />
      <DescaleStepTrack current={step} />
      <span className="oled-descale-track-divider" />
      <DescaleIllustration kind={illustrations[step - 1]} size={running ? 48 : 56} style={box(running ? 216 : 212, running ? 94 : 96, running ? 48 : 56, running ? 48 : 56)} />
      {running ? (
        <>
          <div className="oled-message-title">DESCALING IN PROGRESS</div>
          <ProgressBar x={80} y={174} width={320} height={4} progress={progress} />
          <div className="oled-descale-countdown" style={box(160, 182, 160, 32)}>{formatTime(state.descale.remainingS)}</div>
        </>
      ) : (
        <>
          <div className="oled-message-title">{titles[step - 1]}</div>
          <OledButton x={130} y={212} width={220} label="CONTINUE" focused={state.focusIndex === 0} />
        </>
      )}
      <div className="oled-descale-next" data-testid="descale-next">{next[step - 1]}</div>
    </div>
  );
}

export function DescaleCancelScreen({ state }: { state: MachineState }) {
  return (
    <div className="oled-screen" data-screen="descale-cancel">
      <OledIcon name="descale" size={56} className="oled-message-icon" />
      <div className="oled-message-title">CANCEL?</div>
      <div className="oled-message-subtitle">DESCALING IS NOT FINISHED</div>
      <OledButton x={16} label="CONTINUE" focused={state.focusIndex === 0} />
      <OledButton x={244} label="CANCEL" focused={state.focusIndex !== 0} />
    </div>
  );
}

export function RefillWaterScreen() {
  return (
    <div className="oled-screen" data-screen="refill-water">
      <div className="oled-water-error-icon"><OledIcon name="tank-empty" size={56} /><span className="oled-alert-badge">!</span></div>
      <div className="oled-message-title">REFILL WATER</div>
      <div className="oled-message-subtitle">REFILL TANK TO CONTINUE</div>
    </div>
  );
}

export function SensorErrorScreen({ state }: { state: MachineState }) {
  return (
    <div className="oled-screen" data-screen="sensor-error">
      <div className="oled-sensor-error-icon">!</div>
      <div className="oled-message-title">SENSOR · {state.sensorErrorCode ?? 'E03'}</div>
      <div className="oled-message-subtitle">CONTACT SERVICE</div>
    </div>
  );
}
