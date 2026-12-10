import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { setMuted } from '../audio/haptics';
import { TestHarnessDrawer } from '../components/harness/TestHarnessDrawer';
import { RotaryKnobView } from '../components/hardware/RotaryKnob';
import { rotaryAnnouncement } from '../engine/announcements';
import { machineReducer } from '../engine/machineReducer';
import { createInitialState } from '../engine/scenarios';
import { useKnobInput } from '../hooks/useKnobInput';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { OledPhosphorColor, PixelZoomMode } from './contracts';
import { OledPixelDisplay } from './OledPixelDisplay';

const FRAME_WIDTH = 656;
const FRAME_HEIGHT = 328;

const ZOOM_OPTIONS: readonly { id: PixelZoomMode; label: string }[] = [
  { id: '1x-device', label: '1:1 Hardware (Device px)' },
  { id: '1x', label: '1× (480×272)' },
  { id: '2x', label: '2× (960×544)' },
  { id: '3x', label: '3× (1440×816)' },
];

const PHOSPHOR_OPTIONS: readonly { id: OledPhosphorColor; label: string }[] = [
  { id: 'white', label: 'White' },
  { id: 'warm', label: 'Warm' },
  { id: 'ice', label: 'Ice' },
];

type QuickScreen = 'home' | 'brew-setup' | 'brew-live' | 'brew-result';

const QUICK_SCREENS: readonly { id: QuickScreen; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'brew-setup', label: 'Brew Setup' },
  { id: 'brew-live', label: 'Brew Live' },
  { id: 'brew-result', label: 'Brew Result' },
];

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

function inspectorButtonClass(active: boolean): string {
  return `min-h-7 rounded border px-2 py-1 text-[10px] font-medium leading-4 transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
    active
      ? 'border-zinc-300 bg-zinc-200 text-zinc-950'
      : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
  }`;
}

function InspectorGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </legend>
      <div className="flex flex-wrap gap-1">{children}</div>
    </fieldset>
  );
}

export function OledApp() {
  const [state, dispatch] = useReducer(machineReducer, 'ready-usual', createInitialState);
  const [harnessOpen, setHarnessOpen] = useState(false);
  const [inputResetSignal, setInputResetSignal] = useState(0);
  const [zoomMode, setZoomMode] = useState<PixelZoomMode>('1x');
  const [showPixelGrid, setShowPixelGrid] = useState(false);
  const [phosphor, setPhosphor] = useState<OledPhosphorColor>('white');
  const [knobHintPulse, setKnobHintPulse] = useState(false);
  const lastTickRef = useRef<number>(0);
  const pulseTimerRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const dpr = useDevicePixelRatio();

  const handleRotate = useCallback(
    (delta: 1 | -1) => dispatch({ type: 'ROTATE', delta }),
    [],
  );
  const handlePressShort = useCallback(() => dispatch({ type: 'PRESS_SHORT' }), []);
  const handlePressLong = useCallback(() => dispatch({ type: 'PRESS_LONG' }), []);
  const handlePressHome = useCallback(() => {
    setInputResetSignal((value) => value + 1);
    dispatch({ type: 'PRESS_HOME' });
  }, []);
  const handleTogglePower = useCallback(() => dispatch({ type: 'TOGGLE_POWER' }), []);

  const {
    containerProps,
    knobProps,
    angleDeg,
    isPressed,
    holdProgress,
    holdVisible,
    holdCancelled,
  } = useKnobInput({
    onRotate: handleRotate,
    onPressShort: handlePressShort,
    onPressLong: handlePressLong,
    onPressHome: handlePressHome,
    soundEnabled: state.soundEnabled,
    disabled: !state.poweredOn,
    resetSignal: inputResetSignal,
  });

  useEffect(() => {
    setMuted(!state.soundEnabled);
  }, [state.soundEnabled]);

  useEffect(() => {
    lastTickRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtMs = Math.min(250, Math.max(16, now - lastTickRef.current));
      lastTickRef.current = now;
      dispatch({ type: 'TICK', dtMs });
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) return;

      if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        setHarnessOpen((open) => !open);
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        dispatch({ type: 'TOGGLE_SOUND' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => () => {
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
  }, []);

  const triggerKnobPulse = useCallback(() => {
    if (reducedMotion) return;
    setKnobHintPulse(true);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setKnobHintPulse(false), 700);
  }, [reducedMotion]);

  const handleSurfaceClick = useCallback(() => {
    if (state.poweredOn) triggerKnobPulse();
  }, [state.poweredOn, triggerKnobPulse]);

  const jumpToScreen = useCallback((target: QuickScreen) => {
    setInputResetSignal((value) => value + 1);

    if (target === 'home') {
      dispatch({ type: 'LOAD_SCENARIO', scenario: 'ready-usual' });
      return;
    }

    dispatch({
      type: 'LOAD_SCENARIO',
      scenario: target === 'brew-result' ? 'dial-in-sour' : 'ready-usual',
    });
    dispatch({ type: 'PRESS_SHORT' });
    if (target === 'brew-setup') return;

    dispatch({ type: 'PRESS_SHORT' });
    if (target === 'brew-live') {
      dispatch({ type: 'TICK', dtMs: 8000 });
      return;
    }

    dispatch({ type: 'TICK', dtMs: 28_000 });
    dispatch({ type: 'TICK', dtMs: 1300 });
  }, []);

  const displayScale = zoomMode === '1x-device'
    ? 1 / dpr
    : zoomMode === '1x'
      ? 1
      : zoomMode === '2x'
        ? 2
        : 3;
  const isPowerOn = state.poweredOn;
  const dprLabel = Number.isInteger(dpr) ? String(dpr) : dpr.toFixed(2);

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#0e0e10] px-0 pb-8 pt-20 text-zinc-100">
      <nav
        aria-label="Prototype versions"
        className="fixed top-4 left-4 z-40 flex items-center gap-3 text-xs font-medium text-zinc-400"
      >
        <a
          href={import.meta.env.BASE_URL}
          className="pb-0.5 text-zinc-400 underline decoration-zinc-600 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          v3 · P3 Redesign
        </a>
        <span aria-current="page" className="border-b border-zinc-500 pb-0.5 text-zinc-200">
          v3 · 1-Bit OLED (480×272)
        </span>
        <a
          href={`${import.meta.env.BASE_URL}p2/`}
          className="pb-0.5 text-zinc-400 underline decoration-zinc-600 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          v2 · P2 Baseline
        </a>
      </nav>

      <h1 className="sr-only">Espresso Machine 1-Bit OLED Interactive Prototype</h1>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {rotaryAnnouncement(state)}
      </div>

      <section
        aria-label="1-Bit OLED Display Inspector"
        className="relative z-20 mx-3 mb-6 rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 shadow-xl sm:mx-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-200">
            1-Bit OLED Display Inspector
          </h2>
          <output className="font-mono text-[10px] tracking-wide text-zinc-400">
            480×272 · 1-bit monochrome · DPR {dprLabel}
          </output>
        </div>

        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <InspectorGroup label="Scale">
            {ZOOM_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={zoomMode === option.id}
                onClick={() => setZoomMode(option.id)}
                className={inspectorButtonClass(zoomMode === option.id)}
              >
                {option.label}
              </button>
            ))}
          </InspectorGroup>

          <InspectorGroup label="Pixel Grid">
            {(['ON', 'OFF'] as const).map((label) => {
              const active = showPixelGrid === (label === 'ON');
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setShowPixelGrid(label === 'ON')}
                  className={inspectorButtonClass(active)}
                >
                  {label}
                </button>
              );
            })}
          </InspectorGroup>

          <InspectorGroup label="Phosphor">
            {PHOSPHOR_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={phosphor === option.id}
                onClick={() => setPhosphor(option.id)}
                className={inspectorButtonClass(phosphor === option.id)}
              >
                {option.label}
              </button>
            ))}
          </InspectorGroup>

          <InspectorGroup label="Quick Screens">
            {QUICK_SCREENS.map((screen) => {
              const active = screen.id === 'brew-live'
                ? state.screen === 'brew-live' || state.screen === 'brew-done'
                : state.screen === screen.id;
              return (
                <button
                  key={screen.id}
                  type="button"
                  data-screen-jump={screen.id}
                  aria-pressed={active}
                  onClick={() => jumpToScreen(screen.id)}
                  className={inspectorButtonClass(active)}
                >
                  {screen.label}
                </button>
              );
            })}
          </InspectorGroup>
        </div>
      </section>

      <div className="w-full flex-1 overflow-x-auto px-3 pb-6 sm:px-4">
        <div className="mx-auto flex w-max flex-col items-center justify-center gap-8 lg:flex-row lg:items-center">
          <div className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 px-6 py-5 shadow-2xl">
            <button
              type="button"
              data-testid="power-button"
              role="switch"
              aria-checked={isPowerOn}
              aria-label="Side Power Switch"
              onClick={handleTogglePower}
              className="group relative flex h-[192px] w-[128px] cursor-pointer items-center justify-center rounded-[14px] border-2 border-zinc-700 bg-[#141417] p-[12px] shadow-[0_18px_36px_rgba(0,0,0,0.75),inset_0_2px_1px_rgba(255,255,255,0.12),inset_0_-3px_6px_rgba(0,0,0,0.7)] transition-transform active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <span className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[8px] border-2 border-black bg-[#070709] shadow-[inset_0_6px_14px_rgba(0,0,0,0.95)]" style={{ perspective: '360px' }}>
                <span
                  className="flex h-full w-full flex-col items-center justify-between py-[18px] transition-all duration-150 motion-reduce:transition-none"
                  style={{
                    background: isPowerOn
                      ? 'linear-gradient(180deg, #121215 0%, #232329 48%, #34343d 100%)'
                      : 'linear-gradient(180deg, #34343d 0%, #232329 52%, #121215 100%)',
                    transform: isPowerOn ? 'rotateX(14deg)' : 'rotateX(-14deg)',
                    boxShadow: isPowerOn
                      ? 'inset 0 14px 20px rgba(0,0,0,0.85), inset 0 -6px 10px rgba(255,255,255,0.14)'
                      : 'inset 0 -14px 20px rgba(0,0,0,0.85), inset 0 6px 10px rgba(255,255,255,0.14)',
                  }}
                >
                  <span className={`font-mono text-[38px] font-bold leading-none ${isPowerOn ? 'text-white' : 'text-zinc-500'}`}>I</span>
                  <span className="h-[2px] w-14 rounded-full bg-zinc-700/70" />
                  <span className={`font-mono text-[34px] font-bold leading-none ${!isPowerOn ? 'text-white' : 'text-zinc-500'}`}>0</span>
                </span>
              </span>
            </button>
            <div className="flex flex-col items-center text-center">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-200">Side Power Switch</span>
              <span className="mt-0.5 text-[11px] tracking-wide text-zinc-400">
                {isPowerOn ? 'I (ON) · Powered on' : '0 (OFF) · Display off'}
              </span>
            </div>
          </div>

          <div
            style={{
              width: FRAME_WIDTH * displayScale,
              height: FRAME_HEIGHT * displayScale,
              position: 'relative',
              flex: '0 0 auto',
            }}
          >
            <div
              {...containerProps}
              onMouseDown={(event) => {
                if (event.button === 1) event.preventDefault();
              }}
              data-testid="device-frame"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 24 * displayScale,
                background: 'linear-gradient(165deg, #e1e1e1 0%, #dadada 55%, #cfcfcf 100%)',
                boxShadow: '0 28px 70px rgba(0, 0, 0, 0.6), 0 6px 18px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.72), inset 0 -1px 0 rgba(0, 0, 0, 0.12)',
                position: 'relative',
                userSelect: 'none',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: FRAME_WIDTH,
                  height: FRAME_HEIGHT,
                  transform: `scale(${displayScale})`,
                  transformOrigin: 'top left',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ position: 'absolute', left: 520, top: 76, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.14em', lineHeight: '14px', textAlign: 'center' }}>TURN</div>
                <svg aria-hidden="true" width="76" height="14" viewBox="0 0 76 14" style={{ position: 'absolute', left: 544, top: 92 }}>
                  <path d="M 10 12 A 58 58 0 0 1 66 12 M 13 7.5 L 9.5 12 L 14.5 12.5 M 63 7.5 L 66 12 L 61.5 12.5" fill="none" stroke="#3c3c3c" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div style={{ position: 'absolute', left: 520, top: 226, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.11em', lineHeight: '14px', textAlign: 'center' }}>○ PRESS · OK</div>
                <div style={{ position: 'absolute', left: 520, top: 244, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.11em', lineHeight: '14px', textAlign: 'center' }}>↺ HOLD · HOME</div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: 28 * displayScale,
                  top: 28 * displayScale,
                  width: 480 * displayScale,
                  height: 272 * displayScale,
                  background: '#000',
                  boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                <OledPixelDisplay
                  state={state}
                  holdProgress={holdProgress}
                  holdVisible={holdVisible}
                  holdCancelled={holdCancelled}
                  zoomMode={zoomMode}
                  showPixelGrid={showPixelGrid}
                  phosphor={phosphor}
                  onSurfaceClick={handleSurfaceClick}
                />
              </div>

              <div
                data-knob-pulse={knobHintPulse ? 'true' : 'false'}
                style={{
                  position: 'absolute',
                  left: 536 * displayScale,
                  top: 118 * displayScale,
                  width: 92 * displayScale,
                  height: 92 * displayScale,
                  borderRadius: '50%',
                  boxShadow: knobHintPulse
                    ? `0 0 0 ${4 * displayScale}px rgba(255,255,255,0.92), 0 0 ${20 * displayScale}px rgba(255,255,255,0.45)`
                    : 'none',
                  transition: reducedMotion ? 'none' : 'box-shadow 220ms ease',
                }}
              >
                <div style={{ width: 92, height: 92, transform: `scale(${displayScale})`, transformOrigin: 'top left' }}>
                  <RotaryKnobView
                    knobProps={knobProps}
                    angleDeg={angleDeg}
                    isPressed={isPressed}
                    holdProgress={holdProgress}
                    holdCancelled={holdCancelled}
                    disabled={!state.poweredOn}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="mx-auto max-w-4xl px-4 text-center text-xs leading-relaxed tracking-wide text-zinc-400">
        Scroll wheel, drag knob, or Arrow keys to navigate · Middle-click, knob click, or{' '}
        <kbd className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-200">Enter</kbd> to select · Hold 0.9s for home ·{' '}
        <kbd className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-200">Esc</kbd> for back · Side rocker switch for power
      </p>

      <TestHarnessDrawer
        state={state}
        dispatch={dispatch}
        open={harnessOpen}
        onScenarioReset={() => setInputResetSignal((value) => value + 1)}
        onToggleOpen={() => setHarnessOpen((open) => !open)}
      />
    </main>
  );
}
