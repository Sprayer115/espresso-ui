import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MachineAction, MachineState, ScenarioId } from '../../engine/types';

export interface TestHarnessDrawerProps {
  state: MachineState;
  dispatch: (action: MachineAction) => void;
  open: boolean;
  onToggleOpen: () => void;
  onScenarioReset?: () => void;
}

const SCENARIOS: { id: ScenarioId; label: string; hint: string }[] = [
  { id: 'ready-usual', label: 'Ready (93 °C)', hint: 'KT1 baseline' },
  { id: 'cold-heating', label: 'Cold Heating (64 °C)', hint: 'R1.3 ETA wait' },
  { id: 'overheat-101', label: 'Overheat (101 °C)', hint: 'R1.4 out-of-range' },
  { id: 'post-steam-cooldown', label: 'Post-Steam (118 °C)', hint: 'KT2 cooldown' },
  { id: 'dial-in-sour', label: 'Dial-In Result (19s)', hint: 'KT3 fast/sour' },
  { id: 'descale-due', label: 'Descale Due Alert', hint: 'KT4 signal + wizard' },
  { id: 'low-water', label: 'Empty Tank (0%)', hint: 'R1.7 refill' },
  { id: 'sensor-error', label: 'Sensor Error (E03)', hint: 'R4 fault screen' },
];

function formatStopwatch(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function TestHarnessDrawer({
  state,
  dispatch,
  open,
  onToggleOpen,
  onScenarioReset,
}: TestHarnessDrawerProps) {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [copied, setCopied] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onToggleOpen();
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onToggleOpen]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      setElapsedMs((prev) => prev + (now - last));
      last = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  const handleCopySummary = async () => {
    const summary = [
      `Scenario: ${state.activeScenario}`,
      `Screen: ${state.screen}`,
      `Stopwatch: ${formatStopwatch(elapsedMs)}`,
      `Actions: ${state.actionCount} (Turns: ${state.turnCount}, Clicks: ${state.clickCount})`,
    ].join(' | ');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in non-secure test contexts.
    }
  };

  return (
    <>
      <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_SOUND' })}
          aria-pressed={state.soundEnabled}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-zinc-600 bg-zinc-900/95 px-3 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur transition motion-reduce:transition-none hover:border-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {state.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-400" />}
          <span>{state.soundEnabled ? 'Sound On' : 'Muted'}</span>
        </button>

        <button
          ref={toggleBtnRef}
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-controls="p2-harness-drawer"
          data-testid="toggle-harness"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-zinc-600 bg-zinc-900/95 px-3 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur transition motion-reduce:transition-none hover:border-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Test Controls</span>
          <kbd className="ml-0.5 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
            T
          </kbd>
        </button>
      </div>

      {open && (
        <aside
          id="p2-harness-drawer"
          aria-label="Usability testing harness"
          data-testid="harness-drawer"
          className="fixed top-14 right-4 z-40 max-h-[calc(100dvh-4.5rem)] w-[340px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-950/95 p-4 text-zinc-100 shadow-2xl backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Prototype Test Harness
              </h2>
              <p className="text-[11px] text-zinc-400">
                State: <span className="text-zinc-200">{state.screen}</span> · Boiler{' '}
                <span className="text-zinc-200">{state.currentTempC.toFixed(1)} °C</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleOpen();
                toggleBtnRef.current?.focus();
              }}
              aria-label="Close test controls"
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Facilitator Stopwatch + Telemetry */}
          <div className="mb-4 rounded-xl border border-zinc-700 bg-zinc-900/80 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xl font-semibold tabular-nums text-white">
                {formatStopwatch(elapsedMs)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {running ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setElapsedMs(0);
                    dispatch({ type: 'RESET_COUNTERS' });
                  }}
                  aria-label="Reset timer and action counters"
                  title="Reset timer and action counters"
                  className="rounded-lg bg-zinc-800 p-1.5 text-zinc-200 hover:bg-zinc-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  aria-label="Copy trial summary"
                  title="Copy trial summary"
                  className="rounded-lg bg-zinc-800 p-1.5 text-zinc-200 hover:bg-zinc-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <span className="sr-only" aria-live="polite">
                  {copied ? 'Trial summary copied to clipboard' : ''}
                </span>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
              <span>Actions: <strong className="text-zinc-200">{state.actionCount}</strong></span>
              <span>Turns: <strong className="text-zinc-200">{state.turnCount}</strong></span>
              <span>Clicks: <strong className="text-zinc-200">{state.clickCount}</strong></span>
            </div>
          </div>

          {/* Scenario Presets */}
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Scenario Presets
              </span>
              <button
                type="button"
                onClick={() => dispatch({ type: 'REFILL_WATER' })}
                className="inline-flex min-h-6 items-center gap-1 rounded px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Droplets className="h-3 w-3" />
                Refill 100%
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SCENARIOS.map((item) => {
                const active = state.activeScenario === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-scenario={item.id}
                    aria-pressed={active}
                    onClick={() => {
                      onScenarioReset?.();
                      dispatch({ type: 'LOAD_SCENARIO', scenario: item.id });
                      setRunning(false);
                      setElapsedMs(0);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      active
                        ? 'border-white bg-zinc-800 text-white'
                        : 'border-zinc-700 bg-zinc-900/60 text-zinc-200 hover:border-zinc-500 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="text-xs font-medium leading-tight">{item.label}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-400">{item.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-zinc-800 pt-2.5 text-[11px] leading-relaxed text-zinc-400">
            <strong className="text-zinc-200">Controls:</strong> Mouse wheel, knob drag, or Arrow keys rotate · Middle-click, knob click, or <kbd className="rounded bg-zinc-800 px-1 text-zinc-200">Enter</kbd> selects · Hold ≥0.9s for home; <kbd className="rounded bg-zinc-800 px-1 text-zinc-200">Esc</kbd> goes back.
          </div>
        </aside>
      )}
    </>
  );
}
