import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MachineState } from '../../engine/types';
import { StatusBar } from './StatusBar';
import { HoldHomeOverlay } from './HoldHomeOverlay';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { BrewLiveScreen, BrewResultScreen, BrewSetupScreen } from './screens/BrewScreens';
import { HomeScreen, StandbyScreen } from './screens/HomeScreens';
import {
  DescaleCancelScreen,
  DescaleDueScreen,
  DescaleStepScreen,
  RefillWaterScreen,
  SensorErrorScreen,
} from './screens/MaintenanceScreens';
import { DialInLogScreen, SettingsScreen, UnderDevScreen } from './screens/SettingsScreens';
import { FlushScreen, SteamScreen } from './screens/SteamScreen';
import './oled.css';

export interface OledDisplayProps {
  state: MachineState;
  className?: string;
  style?: CSSProperties;
  holdProgress?: number;
  holdVisible?: boolean;
  holdExiting?: boolean;
  holdCancelled?: boolean;
}

function OledScreen({ state }: { state: MachineState }) {
  switch (state.screen) {
    case 'onboarding':
      return <OnboardingScreen state={state} />;
    case 'standby':
      return <StandbyScreen state={state} />;
    case 'home':
      return <HomeScreen state={state} />;
    case 'brew-setup':
      return <BrewSetupScreen state={state} />;
    case 'brew-live':
      return <BrewLiveScreen state={state} />;
    case 'brew-done':
      return <BrewLiveScreen state={state} done />;
    case 'brew-result':
      return <BrewResultScreen state={state} />;
    case 'steam':
      return <SteamScreen state={state} />;
    case 'flush':
      return <FlushScreen state={state} />;
    case 'settings':
      return <SettingsScreen state={state} />;
    case 'dial-in-log':
      return <DialInLogScreen state={state} />;
    case 'descale-due':
      return <DescaleDueScreen state={state} />;
    case 'descale-step':
      return <DescaleStepScreen state={state} />;
    case 'descale-cancel':
      return <DescaleCancelScreen state={state} />;
    case 'refill-water':
      return <RefillWaterScreen />;
    case 'sensor-error':
      return <SensorErrorScreen state={state} />;
    case 'under-dev':
      return <UnderDevScreen state={state} />;
  }
}

export function OledDisplay({ state, className = '', style, holdProgress = 0, holdVisible = false, holdExiting = false, holdCancelled = false }: OledDisplayProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const updateScale = () => setScale(viewport.clientWidth / 480);
    updateScale();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateScale);
      return () => window.removeEventListener('resize', updateScale);
    }

    const observer = new ResizeObserver(updateScale);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={viewportRef} className={`oled-viewport ${className}`.trim()} style={style}>
      <section
        className="oled-display"
        data-screen-id={state.poweredOn ? state.screen : 'power-off'}
        aria-label={
          state.poweredOn
            ? `Espresso machine display: ${state.screen.replaceAll('-', ' ')}`
            : 'Espresso machine display: powered off'
        }
        style={{ transform: `scale(${scale})` }}
      >
        {state.poweredOn && (
          <>
            {state.screen !== 'standby' && <StatusBar state={state} />}
            <OledScreen state={state} />
            <HoldHomeOverlay progress={holdProgress} visible={holdVisible && state.screen !== 'onboarding'} exiting={holdExiting && state.screen !== 'onboarding'} cancelled={holdCancelled && state.screen !== 'onboarding'} />
          </>
        )}
      </section>
    </div>
  );
}

export default OledDisplay;
