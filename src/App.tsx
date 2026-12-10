import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { setMuted } from './audio/haptics';
import { TestHarnessDrawer } from './components/harness/TestHarnessDrawer';
import { MachineSurface } from './components/hardware/MachineSurface';
import { machineReducer } from './engine/machineReducer';
import { rotaryAnnouncement } from './engine/announcements';
import { createInitialState } from './engine/scenarios';

export function App() {
  const [state, dispatch] = useReducer(machineReducer, 'room-temperature', createInitialState);
  const [harnessOpen, setHarnessOpen] = useState(false);
  const [inputResetSignal, setInputResetSignal] = useState(0);
  const lastTickRef = useRef<number>(0);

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
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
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
  const isPowerOn = state.poweredOn;

  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center bg-[#0e0e10] px-3 py-12 sm:px-4">
      <nav
        aria-label="Prototype versions"
        className="fixed top-4 left-4 z-40 flex items-center gap-3 text-xs font-medium text-zinc-400"
      >
        <span aria-current="page" className="border-b border-zinc-500 pb-0.5 text-zinc-200">
          v3 · P3 Redesign
        </span>
        <a
          href={`${import.meta.env.BASE_URL}oled/`}
          className="pb-0.5 text-zinc-400 underline decoration-zinc-600 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          v3 · 1-Bit OLED (480×272)
        </a>
        <a
          href={`${import.meta.env.BASE_URL}p2/`}
          className="pb-0.5 text-zinc-400 underline decoration-zinc-600 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          v2 · P2 Baseline
        </a>
      </nav>

      <h1 className="sr-only">Espresso Machine Interactive Prototype</h1>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {rotaryAnnouncement(state)}
      </div>

      <div className="flex w-full max-w-[1160px] flex-col items-center gap-6">
        <div className="flex w-full flex-col items-center justify-center gap-8 lg:flex-row lg:items-center">
          {/* Detached left-side rocker switch (Wippschalter 0 / I — 4× enlarged) */}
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
              {/* Recessed rocker housing */}
              <span
                className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[8px] border-2 border-black bg-[#070709] shadow-[inset_0_6px_14px_rgba(0,0,0,0.95)]"
                style={{
                  perspective: '360px',
                }}
              >
                {/* Tilted black rocker paddle (I / 0) */}
                <span
                  className="flex h-full w-full flex-col items-center justify-between py-[18px] transition-all duration-150"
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
                  <span
                    className={`font-mono text-[38px] font-bold leading-none transition-colors ${
                      isPowerOn ? 'text-white' : 'text-zinc-500'
                    }`}
                  >
                    I
                  </span>
                  <span className="h-[2px] w-14 rounded-full bg-zinc-700/70" />
                  <span
                    className={`font-mono text-[34px] font-bold leading-none transition-colors ${
                      !isPowerOn ? 'text-white' : 'text-zinc-500'
                    }`}
                  >
                    0
                  </span>
                </span>
              </span>
            </button>

            <div className="flex flex-col items-center text-center">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-200">
                Side Power Switch
              </span>
              <span className="mt-0.5 text-[11px] tracking-wide text-zinc-400">
                {isPowerOn ? 'I (ON) · Powered on' : '0 (OFF) · Display off'}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 justify-center">
            <MachineSurface
              state={state}
              onRotate={handleRotate}
              onPressShort={handlePressShort}
              onPressLong={handlePressLong}
              onPressHome={handlePressHome}
              resetSignal={inputResetSignal}
            />
          </div>
        </div>

        <p className="text-center text-xs tracking-wide text-zinc-400">
          Scroll wheel, drag knob, or Arrow keys to navigate · Middle-click, knob click, or{' '}
          <kbd className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-200">Enter</kbd> to select · Hold 0.9s for home ·{' '}
          <kbd className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-200">Esc</kbd> for back · Side rocker switch for power
        </p>
      </div>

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

export default App;
