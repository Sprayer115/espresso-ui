import { useId } from 'react';
import { useKnobInput } from '../../hooks/useKnobInput';
import type { UseKnobInputOptions, UseKnobInputResult } from '../../hooks/useKnobInput';

export type RotaryKnobProps = UseKnobInputOptions;

export interface RotaryKnobViewProps {
  knobProps: UseKnobInputResult['knobProps'];
  angleDeg: number;
  isPressed: boolean;
  holdProgress: number;
  holdCancelled?: boolean;
  disabled?: boolean;
}

const TICK_COUNT = 24;
const HOLD_ARC_RADIUS = 49;
const HOLD_ARC_LENGTH = 2 * Math.PI * HOLD_ARC_RADIUS;
const rotaryKnobStyles = `
  .rotary-knob {
    transition: transform 70ms ease-out, box-shadow 70ms ease-out, opacity 120ms ease-out;
  }
  .rotary-knob-ticks {
    transition: transform 65ms cubic-bezier(0.23,1,0.32,1);
  }
  .rotary-knob-progress {
    transition: opacity 90ms ease-out;
  }
  .rotary-knob-progress.is-unwinding {
    transition: stroke-dashoffset 180ms linear, opacity 180ms ease-out;
  }
  .rotary-knob:focus-visible {
    outline: 2.5px solid #0e0e10;
    outline-offset: 4px;
  }
  @keyframes rotary-knob-long-press-pulse {
    0%, 100% { opacity: .9; }
    50% { opacity: 1; }
  }
  @media (forced-colors: active) {
    .rotary-knob:focus-visible { outline: 2px solid CanvasText; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rotary-knob, .rotary-knob-ticks, .rotary-knob-progress { transition-duration: 0.01ms !important; }
    .rotary-knob-progress { animation: none !important; }
  }
`;

const ticks = Array.from({ length: TICK_COUNT }, (_, index) => {
  const angle = (index * 360) / TICK_COUNT;
  const radians = ((angle - 90) * Math.PI) / 180;
  const major = index % 2 === 0;
  const outerRadius = 40;
  const innerRadius = major ? 30 : 33.5;

  return {
    major,
    x1: 40 + Math.cos(radians) * innerRadius,
    y1: 40 + Math.sin(radians) * innerRadius,
    x2: 40 + Math.cos(radians) * outerRadius,
    y2: 40 + Math.sin(radians) * outerRadius,
  };
});

export function RotaryKnob(options: RotaryKnobProps) {
  const { containerProps, knobProps, angleDeg, isPressed, holdProgress } =
    useKnobInput(options);

  return (
    <div {...containerProps}>
      <RotaryKnobView
        knobProps={knobProps}
        angleDeg={angleDeg}
        isPressed={isPressed}
        holdProgress={holdProgress}
        disabled={options.disabled}
      />
    </div>
  );
}

export function RotaryKnobView({
  knobProps,
  angleDeg,
  isPressed,
  holdProgress,
  holdCancelled = false,
  disabled,
}: RotaryKnobViewProps) {
  const instanceId = useId().replace(/:/g, '');
  const sheenId = `rotary-knob-sheen-${instanceId}`;
  const edgeId = `rotary-knob-edge-${instanceId}`;
  const shadowId = `rotary-knob-shadow-${instanceId}`;

  return (
    <div
      style={{
        position: 'relative',
        width: 92,
        height: 92,
        display: 'grid',
        placeItems: 'center',
        flex: '0 0 auto',
      }}
    >
      <style>{rotaryKnobStyles}</style>
      <svg
        aria-hidden="true"
        width="108"
        height="108"
        viewBox="0 0 108 108"
        style={{
          position: 'absolute',
          left: -8,
          top: -8,
          overflow: 'visible',
          pointerEvents: 'none',
        }}
      >
        <circle
          cx="54"
          cy="54"
          r={HOLD_ARC_RADIUS}
          fill="none"
          stroke="#8a8a8a"
          strokeWidth="2"
          opacity={isPressed && holdProgress > 0 ? 0.55 : 0}
        />
        <circle
          cx="54"
          cy="54"
          r={HOLD_ARC_RADIUS}
          fill="none"
          stroke="#0e0e10"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={HOLD_ARC_LENGTH}
          strokeDashoffset={HOLD_ARC_LENGTH * (1 - holdProgress)}
          transform="rotate(-90 54 54)"
          className={`rotary-knob-progress${holdCancelled ? ' is-unwinding' : ''}`}
          data-testid="rotary-hold-ring"
          data-progress={holdProgress}
          opacity={holdProgress > 0 ? 1 : 0}
          style={{
            animation:
              holdProgress >= 1
                ? 'rotary-knob-long-press-pulse 420ms ease-in-out infinite'
                : undefined,
          }}
        />
      </svg>

      <button
        type="button"
        {...knobProps}
        style={{
          position: 'relative',
          boxSizing: 'border-box',
          width: 92,
          height: 92,
          minWidth: 92,
          minHeight: 92,
          padding: 0,
          border: '2px solid #2e2e2e',
          borderRadius: '50%',
          background: '#1a1a1a',
          boxShadow: isPressed
            ? '0 1px 2px rgba(0,0,0,.65), inset 0 2px 5px rgba(0,0,0,.55)'
            : '0 6px 12px rgba(0,0,0,.45), 0 2px 4px rgba(0,0,0,.4), inset 0 1px 1px rgba(255,255,255,.06)',
          transform: `scale(${isPressed ? 0.955 : 1})`,
          cursor: disabled ? 'default' : isPressed ? 'grabbing' : 'grab',
          touchAction: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTapHighlightColor: 'transparent',
          opacity: disabled ? 0.48 : 1,
        }}
        className="rotary-knob"
      >
        <svg
          aria-hidden="true"
          width="92"
          height="92"
          viewBox="0 0 92 92"
          style={{
            position: 'absolute',
            inset: -2,
            display: 'block',
            overflow: 'hidden',
            borderRadius: '50%',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <radialGradient id={sheenId} cx="32%" cy="23%" r="82%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.105" />
              <stop offset="38%" stopColor="#bdbdbd" stopOpacity="0.025" />
              <stop offset="72%" stopColor="#000000" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
            </radialGradient>
            <linearGradient id={edgeId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="48%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
            </linearGradient>
            <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          <circle cx="46" cy="46" r="44" fill={`url(#${sheenId})`} />
          <circle
            cx="46"
            cy="46"
            r="42.5"
            fill="none"
            stroke={`url(#${edgeId})`}
            strokeWidth="1"
          />
          <ellipse
            cx="46"
            cy="51"
            rx="31"
            ry="29"
            fill="#000000"
            opacity="0.13"
            filter={`url(#${shadowId})`}
          />
          <g transform="translate(6 6)">
            <g
              className="rotary-knob-ticks"
              transform={`rotate(${angleDeg} 40 40)`}
            >
              {ticks.map((tick, index) => (
                <line
                  key={index}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.major ? '#bdbdbd' : '#8a8a8a'}
                  strokeWidth={tick.major ? 2 : 1.5}
                  strokeLinecap="round"
                />
              ))}
            </g>
          </g>
        </svg>
      </button>
    </div>
  );
}

export default RotaryKnob;
