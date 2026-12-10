import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { MachineState } from '../../engine/types';
import { useKnobInput } from '../../hooks/useKnobInput';
import { OledDisplay } from '../oled/OledDisplay';
import { RotaryKnobView } from './RotaryKnob';

export interface MachineSurfaceProps {
  state: MachineState;
  onRotate: (delta: 1 | -1) => void;
  onPressShort: () => void;
  onPressLong: () => void;
  onPressHome: () => void;
  resetSignal?: number;
}

const FRAME_WIDTH = 656;
const FRAME_HEIGHT = 328;

export function MachineSurface({
  state,
  onRotate,
  onPressShort,
  onPressLong,
  onPressHome,
  resetSignal,
}: MachineSurfaceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [knobHintPulse, setKnobHintPulse] = useState(false);
  const reducedMotion = useReducedMotion();
  const pulseTimerRef = useRef<number | null>(null);

  const { containerProps, knobProps, angleDeg, isPressed, holdProgress, holdVisible, holdExiting, holdCancelled } =
    useKnobInput({
      onRotate,
      onPressShort,
      onPressLong,
      onPressHome,
      soundEnabled: state.soundEnabled,
      disabled: !state.poweredOn,
      resetSignal,
    });

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const triggerKnobPulse = () => {
    if (reducedMotion) return;
    setKnobHintPulse(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setKnobHintPulse(false);
    }, 700);
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const update = () => {
      const maxWidth = stage.clientWidth;
      const targetScale = Math.min(1.38, Math.max(0.35, maxWidth / FRAME_WIDTH));
      setScale(targetScale);
    };

    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={stageRef}
      className="w-full max-w-[905px] flex justify-center items-center"
    >
      <div
        style={{
          width: FRAME_WIDTH * scale,
          height: FRAME_HEIGHT * scale,
          position: 'relative',
        }}
      >
        <div
          {...containerProps}
          onMouseDown={(event) => {
            if (event.button === 1) event.preventDefault();
          }}
          data-testid="device-frame"
          style={{
            width: FRAME_WIDTH,
            height: FRAME_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            borderRadius: 24,
            background:
              'linear-gradient(165deg, #e1e1e1 0%, #dadada 55%, #cfcfcf 100%)',
            boxShadow:
              '0 28px 70px rgba(0, 0, 0, 0.6), 0 6px 18px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.72), inset 0 -1px 0 rgba(0, 0, 0, 0.12)',
            position: 'relative',
            userSelect: 'none',
          }}
        >
          <div style={{ position: 'absolute', left: 520, top: 76, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.14em', lineHeight: '14px', textAlign: 'center' }}>TURN</div>
          <svg aria-hidden="true" width="76" height="14" viewBox="0 0 76 14" style={{ position: 'absolute', left: 544, top: 92, pointerEvents: 'none' }}>
            <path d="M 10 12 A 58 58 0 0 1 66 12 M 13 7.5 L 9.5 12 L 14.5 12.5 M 63 7.5 L 66.5 12 L 61.5 12.5" fill="none" stroke="#3c3c3c" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ position: 'absolute', left: 520, top: 226, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.11em', lineHeight: '14px', textAlign: 'center' }}>○ PRESS · OK</div>
          <div style={{ position: 'absolute', left: 520, top: 244, width: 124, height: 14, color: '#3c3c3c', fontSize: 9.5, fontWeight: 600, letterSpacing: '.11em', lineHeight: '14px', textAlign: 'center' }}>↺ HOLD · HOME</div>

          {/* Figma Display slot: 480x272 at (28, 28) — non-touch OLED */}
          <div
            onClick={(event) => {
              if (event.button === 0 && state.poweredOn) triggerKnobPulse();
            }}
            style={{
              position: 'absolute',
              left: 28,
              top: 28,
              width: 480,
              height: 272,
              background: '#000000',
              boxShadow:
                'inset 0 0 0 1px rgba(0, 0, 0, 0.85), 0 1px 0 rgba(255, 255, 255, 0.45)',
            }}
          >
            <OledDisplay state={state} holdProgress={holdProgress} holdVisible={holdVisible} holdExiting={holdExiting} holdCancelled={holdCancelled} />
          </div>

          {/* Figma Knob slot: 92x92 at (536, 118) */}
          <div
            data-knob-pulse={knobHintPulse ? 'true' : 'false'}
            style={{
              position: 'absolute',
              left: 536,
              top: 118,
              width: 92,
              height: 92,
              borderRadius: '50%',
              boxShadow: knobHintPulse
                ? '0 0 0 4px rgba(255, 255, 255, 0.92), 0 0 20px rgba(255, 255, 255, 0.45)'
                : 'none',
              transition: reducedMotion ? 'none' : 'box-shadow 220ms ease',
            }}
          >
            <RotaryKnobView
              knobProps={knobProps}
              angleDeg={angleDeg}
              isPressed={isPressed}
              holdProgress={holdProgress}
              holdCancelled={holdCancelled}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
