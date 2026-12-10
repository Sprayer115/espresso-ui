import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { formatDecimal, formatTime } from '../components/oled/format';
import type { MachineState, ShotMetrics } from '../engine/types';
import {
  OLED_HEIGHT,
  OLED_WIDTH,
  type OledPhosphorColor,
  type PixelGfx,
  type PixelZoomMode,
} from './contracts';
import { createPixelGfx } from './gfx';
import { renderStatusBar } from './renderStatusBar';
import { renderHoldHome } from './renderHoldHome';
import {
  renderHomeScreen,
  renderOnboardingScreen,
  renderPlaceholderScreen,
} from './screens/renderHomeScreens';
import {
  renderBrewLiveScreen,
  renderBrewResultScreen,
  renderBrewSetupScreen,
} from './screens/renderBrewScreens';

export interface OledPixelDisplayProps {
  state: MachineState;
  holdProgress?: number;
  holdVisible?: boolean;
  holdCancelled?: boolean;
  zoomMode?: PixelZoomMode;
  showPixelGrid?: boolean;
  phosphor?: OledPhosphorColor;
  onSurfaceClick?: () => void;
}

const PHOSPHORS: Record<OledPhosphorColor, readonly [number, number, number]> = {
  white: [255, 255, 255],
  warm: [255, 244, 218],
  ice: [214, 244, 255],
};

function useDevicePixelRatio(): number {
  const [dpr, setDpr] = useState(() =>
    typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
  );

  useEffect(() => {
    let resolutionQuery: MediaQueryList | null = null;
    const update = () => {
      const nextDpr = window.devicePixelRatio || 1;
      setDpr(nextDpr);
      resolutionQuery?.removeEventListener('change', update);
      resolutionQuery = window.matchMedia(`(resolution: ${nextDpr}dppx)`);
      resolutionQuery.addEventListener('change', update);
    };

    update();
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      resolutionQuery?.removeEventListener('change', update);
    };
  }, []);

  return dpr;
}

function renderScreen(gfx: PixelGfx, state: MachineState): void {
  switch (state.screen) {
    case 'home':
      renderHomeScreen(gfx, state);
      break;
    case 'onboarding':
      renderOnboardingScreen(gfx, state);
      break;
    case 'brew-setup':
      renderBrewSetupScreen(gfx, state);
      break;
    case 'brew-live':
      renderBrewLiveScreen(gfx, state, false);
      break;
    case 'brew-done':
      renderBrewLiveScreen(gfx, state, true);
      break;
    case 'brew-result':
      renderBrewResultScreen(gfx, state);
      break;
    default:
      renderPlaceholderScreen(gfx, state);
      break;
  }
}

function accessibleScreenDetails(state: MachineState): string {
  if (!state.poweredOn) return '';
  const recipe = state.recipes[state.selectedDrink];

  if (state.screen === 'brew-live' || state.screen === 'brew-done') {
    const done = state.screen === 'brew-done';
    const brew = state.activeBrew;
    const elapsed = done ? state.lastShot?.timeS ?? brew?.elapsedS ?? recipe.targetTimeS : brew?.elapsedS ?? 0;
    const yieldG = done ? state.lastShot?.yieldG ?? brew?.yieldG ?? recipe.yieldG : brew?.yieldG ?? 0;
    const pressure = done ? state.lastShot?.pressureBar ?? brew?.pressureBar ?? recipe.pressureBar : brew?.pressureBar ?? recipe.pressureBar;
    const temp = done ? state.lastShot?.tempC ?? brew?.tempC ?? recipe.tempC : brew?.tempC ?? recipe.tempC;
    return `${done ? 'Brew complete' : 'Brew in progress'}. Time ${formatTime(elapsed)} of ${formatTime(recipe.targetTimeS)}. Yield ${formatDecimal(yieldG)} grams${done ? '' : ` of ${formatDecimal(recipe.yieldG)}`}. Pressure ${formatDecimal(pressure)} bar. Temperature ${formatDecimal(temp)} degrees Celsius.`;
  }

  if (state.screen !== 'brew-result') return '';
  const activeBeanName = state.beanPresets.find((bean) => bean.id === state.activeBeanId)?.name ?? 'House Espresso';
  const shot: ShotMetrics = state.lastShot ?? {
    timeS: recipe.targetTimeS,
    yieldG: recipe.yieldG,
    pressureBar: recipe.pressureBar,
    tempC: recipe.tempC,
    beanName: activeBeanName,
  };

  if (state.experienceMode === 'simple') {
    const timeDelta = Math.floor(shot.timeS) - recipe.targetTimeS;
    const yieldDelta = Math.round(shot.yieldG) - Math.round(recipe.yieldG);
    return `Shot result. Time ${formatTime(shot.timeS)}, target ${formatTime(recipe.targetTimeS)}, delta ${timeDelta} seconds. Amount ${Math.round(shot.yieldG)} grams, target ${Math.round(recipe.yieldG)} grams, delta ${yieldDelta} grams.`;
  }

  const actual = `time ${formatTime(shot.timeS)}, yield ${formatDecimal(shot.yieldG)} grams, pressure ${formatDecimal(shot.pressureBar)} bar, temperature ${formatDecimal(shot.tempC)} degrees Celsius`;
  const target = `time ${formatTime(recipe.targetTimeS)}, yield ${formatDecimal(recipe.yieldG)} grams, pressure ${formatDecimal(recipe.pressureBar)} bar, temperature ${formatDecimal(recipe.tempC)} degrees Celsius`;
  let dialIn = '';
  if (state.dialInEnabled) {
    const timeDelta = Math.floor(shot.timeS) - recipe.targetTimeS;
    const verdict = timeDelta < -3
      ? 'Fast; grind finer or increase yield'
      : timeDelta > 3
        ? 'Slow; grind coarser'
        : 'On target; balanced';
    const previous = state.prevShot
      ? ` Previous shot: time ${formatTime(state.prevShot.timeS)}, yield ${formatDecimal(state.prevShot.yieldG)} grams, pressure ${formatDecimal(state.prevShot.pressureBar)} bar, temperature ${formatDecimal(state.prevShot.tempC)} degrees Celsius.`
      : '';
    dialIn = ` Dial-in verdict: ${verdict}.${previous}`;
  }
  return `Shot result. Actual: ${actual}. Targets: ${target}.${dialIn}`;
}

export function OledPixelDisplay({
  state,
  holdProgress = 0,
  holdVisible = false,
  holdCancelled = false,
  zoomMode = '1x',
  showPixelGrid = false,
  phosphor = 'white',
  onSurfaceClick,
}: OledPixelDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gfxRef = useRef<PixelGfx | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const dpr = useDevicePixelRatio();

  if (!gfxRef.current) gfxRef.current = createPixelGfx();

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const gfx = gfxRef.current;
    if (!canvas || !gfx) return;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;

    context.imageSmoothingEnabled = false;
    gfx.clear(false);

    if (state.poweredOn) {
      renderScreen(gfx, state);
      if (state.screen !== 'standby') renderStatusBar(gfx, state);
      if ((holdVisible || holdCancelled) && state.screen !== 'onboarding') {
        renderHoldHome(gfx, holdProgress, holdVisible || holdCancelled, holdCancelled);
      }
    }

    if (!imageDataRef.current) {
      imageDataRef.current = context.createImageData(OLED_WIDTH, OLED_HEIGHT);
    }
    gfx.toImageData(imageDataRef.current, PHOSPHORS[phosphor], [0, 0, 0]);
    context.putImageData(imageDataRef.current, 0, 0);
  }, [state, holdProgress, holdVisible, holdCancelled, phosphor]);

  const scale = zoomMode === '1x-device'
    ? 1 / dpr
    : zoomMode === '1x'
      ? 1
      : zoomMode === '2x'
        ? 2
        : 3;
  const cssWidth = OLED_WIDTH * scale;
  const cssHeight = OLED_HEIGHT * scale;
  const gridLineWidth = Math.min(1, scale / 2);
  const canvasStyle: CSSProperties = {
    display: 'block',
    width: `${cssWidth}px`,
    height: `${cssHeight}px`,
    imageRendering: 'pixelated',
    background: '#000',
  };
  const screenName = state.poweredOn ? state.screen.replaceAll('-', ' ') : 'powered off';
  const screenDetails = accessibleScreenDetails(state);
  const accessibleLabel = `Espresso machine 1-bit display: ${screenName}${screenDetails ? `. ${screenDetails}` : ''}`;

  return (
    <div
      style={{
        position: 'relative',
        width: `${cssWidth}px`,
        height: `${cssHeight}px`,
        flex: '0 0 auto',
        background: '#000',
      }}
    >
      <canvas
        ref={canvasRef}
        width={OLED_WIDTH}
        height={OLED_HEIGHT}
        data-screen-id={state.poweredOn ? state.screen : 'power-off'}
        data-testid="oled-pixel-canvas"
        role="img"
        aria-label={accessibleLabel}
        style={canvasStyle}
        onClick={onSurfaceClick}
      >
        {`${accessibleLabel}. Use the rotary control to interact.`}
      </canvas>
      {showPixelGrid && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage: [
              `linear-gradient(to right, rgba(255,255,255,0.18) ${gridLineWidth}px, transparent ${gridLineWidth}px)`,
              `linear-gradient(to bottom, rgba(255,255,255,0.18) ${gridLineWidth}px, transparent ${gridLineWidth}px)`,
            ].join(','),
            backgroundSize: `${scale}px ${scale}px`,
            backgroundPosition: '0 0',
          }}
        />
      )}
    </div>
  );
}
