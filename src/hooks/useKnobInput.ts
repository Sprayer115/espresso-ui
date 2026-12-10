import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
  SyntheticEvent,
} from 'react';
import {
  playDetentTick,
  playLongPressConfirm,
  playPressDown,
  playPressUp,
} from '../audio/haptics';
import {
  HOLD_DEADZONE_MS,
  LONG_PRESS_MS,
  getHoldTiming,
  getPressRelease,
} from './knobTiming';

export const DETENT_THRESHOLD = 45;
export { HOLD_DEADZONE_MS, LONG_PRESS_MS };
const WHEEL_IDLE_MS = 120;
const DRAG_DETENT_DEG = 15;
const DEG_PER_DETENT = 15;

type RotationDirection = 1 | -1;

export interface UseKnobInputOptions {
  onRotate: (delta: RotationDirection) => void;
  onPressShort: () => void;
  /** Context-sensitive back used by Escape/Backspace. */
  onPressLong: () => void;
  /** Global hold-to-home used by pointer, middle-click and held Space. */
  onPressHome: () => void;
  soundEnabled: boolean;
  disabled?: boolean;
  /** Increment for scenario/session resets; value itself is not interpreted. */
  resetSignal?: number;
}

type PressSource = 'pointer' | 'middle' | 'space';

interface PressSession {
  source: PressSource;
  pointerId: number | null;
  startX: number;
  startY: number;
  startedAt: number;
  lastAngle: number | null;
  dragRemainder: number;
  moved: boolean;
  frame: number | null;
  longPressFired: boolean;
}

export interface UseKnobInputResult {
  containerProps: {
    ref: RefObject<HTMLDivElement | null>;
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onAuxClick: (event: React.MouseEvent<HTMLDivElement>) => void;
  };
  knobProps: {
    ref: RefObject<HTMLButtonElement | null>;
    tabIndex: number;
    'aria-label': string;
    'aria-description': string;
    'aria-disabled': boolean | undefined;
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
    onKeyUp: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
    onBlur: () => void;
    onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => void;
  };
  angleDeg: number;
  isPressed: boolean;
  holdProgress: number;
  holdVisible: boolean;
  holdExiting: boolean;
  holdCancelled: boolean;
}

export function useKnobInput({
  onRotate,
  onPressShort,
  onPressLong,
  onPressHome,
  soundEnabled,
  disabled = false,
  resetSignal = 0,
}: UseKnobInputOptions): UseKnobInputResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const callbacksRef = useRef({ onRotate, onPressShort, onPressLong, onPressHome });
  const soundEnabledRef = useRef(soundEnabled);
  const disabledRef = useRef(disabled);
  const reducedMotionRef = useRef(false);
  const angleRef = useRef(0);
  const wheelRemainderRef = useRef(0);
  const wheelModeRef = useRef<'unknown' | 'notched' | 'smooth'>('unknown');
  const lastWheelAtRef = useRef(0);
  const pressRef = useRef<PressSession | null>(null);
  const enterPressedRef = useRef(false);
  const spacePressedRef = useRef(false);
  const mountedRef = useRef(true);
  const holdVisibleRef = useRef(false);
  const holdExitingRef = useRef(false);
  const holdProgressRef = useRef(0);
  const [angleDeg, setAngleDeg] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdVisible, setHoldVisible] = useState(false);
  const [holdExiting, setHoldExiting] = useState(false);
  const [holdCancelled, setHoldCancelled] = useState(false);
  const exitTimerRef = useRef<number | null>(null);

  callbacksRef.current = { onRotate, onPressShort, onPressLong, onPressHome };
  holdVisibleRef.current = holdVisible;
  holdExitingRef.current = holdExiting;
  holdProgressRef.current = holdProgress;
  soundEnabledRef.current = soundEnabled;
  disabledRef.current = disabled;

  const playSound = useCallback((sound: () => void) => {
    if (soundEnabledRef.current) sound();
  }, []);



  const resetHoldVisuals = useCallback(() => {
    if (exitTimerRef.current !== null) cancelAnimationFrame(exitTimerRef.current);
    exitTimerRef.current = null;
    setHoldProgress(0);
    setHoldVisible(false);
    setHoldExiting(false);
    setHoldCancelled(false);
  }, []);

  const unwindHold = useCallback(() => {
    if (!holdVisibleRef.current && !holdExitingRef.current) {
      setHoldProgress(0);
      return;
    }
    if (reducedMotionRef.current) {
      resetHoldVisuals();
      return;
    }
    const startedAt = performance.now();
    const startProgress = holdProgressRef.current;
    setHoldVisible(false);
    setHoldExiting(true);
    setHoldCancelled(true);
    if (exitTimerRef.current !== null) cancelAnimationFrame(exitTimerRef.current);
    const unwindFrame = (now: number) => {
      const fraction = Math.min(1, (now - startedAt) / 180);
      setHoldProgress(startProgress * (1 - fraction));
      if (fraction >= 1) {
        exitTimerRef.current = null;
        resetHoldVisuals();
      } else {
        exitTimerRef.current = requestAnimationFrame(unwindFrame);
      }
    };
    exitTimerRef.current = requestAnimationFrame(unwindFrame);
  }, [resetHoldVisuals]);

  const stopHoldFrame = useCallback(() => {
    if (pressRef.current?.frame !== null && pressRef.current?.frame !== undefined) {
      cancelAnimationFrame(pressRef.current.frame);
      pressRef.current.frame = null;
    }
  }, []);

  const cancelPress = useCallback(() => {
    if (!pressRef.current) return;
    stopHoldFrame();
    pressRef.current = null;
    if (mountedRef.current) {
      setIsPressed(false);
      unwindHold();
    }
  }, [stopHoldFrame, unwindHold]);

  const fireLongPress = useCallback(
    (session: PressSession) => {
      if (session.longPressFired || session.moved || disabledRef.current) return;
      session.longPressFired = true;
      stopHoldFrame();
      setHoldProgress(1);
      setIsPressed(false);
      resetHoldVisuals();
      playSound(playLongPressConfirm);
      callbacksRef.current.onPressHome();
    },
    [playSound, resetHoldVisuals, stopHoldFrame],
  );

  const finishPress = useCallback(
    (emitShortPress: boolean) => {
      const press = pressRef.current;
      if (!press) return;

      const release = emitShortPress
        ? getPressRelease(performance.now() - press.startedAt, press.longPressFired, press.moved)
        : 'none';
      stopHoldFrame();
      if (release === 'long') fireLongPress(press);
      pressRef.current = null;
      if (mountedRef.current) {
        setIsPressed(false);
        unwindHold();
      }
      playSound(playPressUp);

      if (release === 'short' && !disabledRef.current) {
        callbacksRef.current.onPressShort();
      }
    },
    [fireLongPress, playSound, stopHoldFrame, unwindHold],
  );

  const rotate = useCallback(
    (direction: RotationDirection) => {
      if (disabledRef.current) return;
      cancelPress();
      angleRef.current += direction * DEG_PER_DETENT;
      setAngleDeg(angleRef.current);
      playSound(() => playDetentTick(direction));
      callbacksRef.current.onRotate(direction);
    },
    [cancelPress, playSound],
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedMotionRef.current = media.matches;
      if (media.matches) resetHoldVisuals();
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [resetHoldVisuals]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      if (disabledRef.current) return;
      event.preventDefault();

      const now = performance.now();
      if (now - lastWheelAtRef.current > WHEEL_IDLE_MS) {
        wheelRemainderRef.current = 0;
        wheelModeRef.current = 'unknown';
      }
      lastWheelAtRef.current = now;

      let delta = event.deltaY;
      if (delta === 0 && event.deltaX !== 0) delta = event.deltaX;
      if (delta === 0) return;

      if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
        wheelModeRef.current = 'notched';
        wheelRemainderRef.current = 0;
        rotate(delta > 0 ? 1 : -1);
        return;
      }

      if (wheelModeRef.current === 'unknown') {
        wheelModeRef.current =
          Number.isInteger(delta) && Math.abs(delta) >= 100 && Math.abs(delta) % 20 === 0
            ? 'notched'
            : 'smooth';
      } else if (
        wheelModeRef.current === 'notched' &&
        (!Number.isInteger(delta) || Math.abs(delta) % 20 !== 0)
      ) {
        wheelModeRef.current = 'smooth';
      }

      if (wheelModeRef.current === 'notched') {
        rotate(delta > 0 ? 1 : -1);
        return;
      }

      const previous = wheelRemainderRef.current;
      if (previous !== 0 && Math.sign(previous) !== Math.sign(delta)) {
        wheelRemainderRef.current = 0;
      }
      wheelRemainderRef.current += delta;

      while (Math.abs(wheelRemainderRef.current) >= DETENT_THRESHOLD) {
        const direction = wheelRemainderRef.current > 0 ? 1 : -1;
        wheelRemainderRef.current -= direction * DETENT_THRESHOLD;
        rotate(direction);
      }
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [rotate]);

  useEffect(() => {
    if (disabled) {
      resetHoldVisuals();
      cancelPress();
      enterPressedRef.current = false;
      spacePressedRef.current = false;
    }
  }, [cancelPress, disabled, resetHoldVisuals]);

  useEffect(() => {
    // A scenario reset is a hard session boundary, never an animated cancel.
    stopHoldFrame();
    pressRef.current = null;
    enterPressedRef.current = false;
    spacePressedRef.current = false;
    resetHoldVisuals();
    setIsPressed(false);
  }, [resetSignal, resetHoldVisuals, stopHoldFrame]);

  useEffect(() => {
    const onWindowBlur = () => {
      cancelPress();
      enterPressedRef.current = false;
      spacePressedRef.current = false;
    };
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [cancelPress]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopHoldFrame();
      pressRef.current = null;
      if (exitTimerRef.current !== null) cancelAnimationFrame(exitTimerRef.current);
      exitTimerRef.current = null;
    };
  }, [stopHoldFrame]);

  const pointerAngle = useCallback((clientX: number, clientY: number) => {
    const bounds = knobRef.current?.getBoundingClientRect();
    if (!bounds) return null;
    return (
      (Math.atan2(
        clientY - (bounds.top + bounds.height / 2),
        clientX - (bounds.left + bounds.width / 2),
      ) *
        180) /
      Math.PI
    );
  }, []);

  const beginPress = useCallback(
    (
      event: SyntheticEvent<HTMLElement> & {
        clientX: number;
        clientY: number;
        button?: number;
        pointerType?: string;
      },
      pointerId: number | null,
      source: PressSource,
    ) => {
      if (
        disabledRef.current ||
        pressRef.current ||
        (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1)
      ) {
        return;
      }

      event.preventDefault();
      playSound(playPressDown);

      const session: PressSession = {
        source,
        pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startedAt: performance.now(),
        lastAngle:
          pointerId === null ? null : pointerAngle(event.clientX, event.clientY),
        dragRemainder: 0,
        moved: false,
        frame: null,
        longPressFired: false,
      };
      pressRef.current = session;
      resetHoldVisuals();
      setIsPressed(true);

      const updateHold = () => {
        if (pressRef.current !== session || disabledRef.current) return;
        if (session.moved) {
          session.frame = null;
          if (pressRef.current === session && !session.longPressFired) {
            setIsPressed(false);
            unwindHold();
          }
          return;
        }
        const elapsed = performance.now() - session.startedAt;
        const timing = getHoldTiming(elapsed);
        setHoldProgress(reducedMotionRef.current && timing.progress < 1 ? 0 : timing.progress);
        setHoldVisible(timing.visible);

        if (timing.progress >= 1) {
          session.frame = null;
          fireLongPress(session);
          return;
        }
        session.frame = requestAnimationFrame(updateHold);
      };
      session.frame = requestAnimationFrame(updateHold);
    },
    [fireLongPress, playSound, pointerAngle, resetHoldVisuals],
  );

  const onContainerPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button === 1) {
        event.preventDefault();
        beginPress(event, null, 'middle');
      }
    },
    [beginPress],
  );

  const onKnobPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 && event.button !== 1) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      beginPress(event, event.pointerId, 'pointer');
      if (!disabledRef.current && pressRef.current) {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer cancellation/lost capture still resets the press safely.
        }
      }
    },
    [beginPress],
  );

  const onKnobPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      const press = pressRef.current;
      if (
        !press ||
        press.pointerId !== event.pointerId ||
        disabledRef.current
      ) {
        return;
      }

      const distance = Math.hypot(
        event.clientX - press.startX,
        event.clientY - press.startY,
      );
      if (distance > 4) press.moved = true;
      if (press.moved) {
        stopHoldFrame();
        if (!press.longPressFired) {
          setIsPressed(false);
          unwindHold();
        }
      }
      if (press.longPressFired) {
        press.lastAngle = pointerAngle(event.clientX, event.clientY);
        return;
      }

      const nextAngle = pointerAngle(event.clientX, event.clientY);
      if (nextAngle === null) return;
      if (press.lastAngle !== null) {
        let delta = nextAngle - press.lastAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;

        if (press.dragRemainder !== 0 && Math.sign(press.dragRemainder) !== Math.sign(delta)) {
          press.dragRemainder = 0;
        }
        press.dragRemainder += delta;
        while (Math.abs(press.dragRemainder) >= DRAG_DETENT_DEG) {
          const direction = press.dragRemainder > 0 ? 1 : -1;
          press.dragRemainder -= direction * DRAG_DETENT_DEG;
          press.moved = true;
          stopHoldFrame();
          rotate(direction);
        }
      }
      press.lastAngle = nextAngle;
    },
    [pointerAngle, rotate, stopHoldFrame],
  );

  const onKnobPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (pressRef.current?.pointerId !== event.pointerId) return;
      event.preventDefault();
      finishPress(true);
    },
    [finishPress],
  );

  const onKnobPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (pressRef.current?.pointerId === event.pointerId) cancelPress();
    },
    [cancelPress],
  );

  const onKnobLostPointerCapture = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (pressRef.current?.pointerId === event.pointerId) cancelPress();
    },
    [cancelPress],
  );

  useEffect(() => {
    const onMiddleRelease = (event: PointerEvent | MouseEvent) => {
      if (event.button !== 1 || pressRef.current?.source !== 'middle') return;
      event.preventDefault();
      finishPress(true);
    };
    const onWindowBlur = () => {
      if (pressRef.current?.source === 'middle') cancelPress();
    };

    window.addEventListener('pointerup', onMiddleRelease);
    window.addEventListener('mouseup', onMiddleRelease);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('pointerup', onMiddleRelease);
      window.removeEventListener('mouseup', onMiddleRelease);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [cancelPress, finishPress]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (disabledRef.current) {
        if (
          ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Enter', ' ', 'Escape', 'Backspace'].includes(
            event.key,
          )
        ) {
          event.preventDefault();
        }
        return;
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        rotate(-1);
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        rotate(1);
        return;
      }
      if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault();
        cancelPress();
        if (!event.repeat) {
          playSound(playLongPressConfirm);
          callbacksRef.current.onPressLong();
        }
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (event.repeat || enterPressedRef.current || pressRef.current) return;
        enterPressedRef.current = true;
        playSound(playPressDown);
        return;
      }
      if (event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        if (event.repeat || spacePressedRef.current || pressRef.current) return;
        spacePressedRef.current = true;
        beginPress(
          Object.assign(event, { clientX: 0, clientY: 0 }),
          null,
          'space',
        );
      }
    },
    [beginPress, cancelPress, playSound, rotate],
  );

  const onKeyUp = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (!enterPressedRef.current) return;
        enterPressedRef.current = false;
        playSound(playPressUp);
        if (!disabledRef.current && !pressRef.current) callbacksRef.current.onPressShort();
      } else if (event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        const wasSpacePressed = spacePressedRef.current;
        spacePressedRef.current = false;
        if (wasSpacePressed && pressRef.current?.source === 'space') {
          finishPress(true);
        }
      }
    },
    [finishPress, playSound],
  );

  const onBlur = useCallback(() => {
    if (enterPressedRef.current) {
      enterPressedRef.current = false;
      playSound(playPressUp);
    }
    spacePressedRef.current = false;
    if (pressRef.current?.source === 'space') cancelPress();
  }, [cancelPress, playSound]);

  return {
    containerProps: {
      ref: containerRef,
      onPointerDown: onContainerPointerDown,
      onAuxClick: (event) => {
        if (event.button === 1) event.preventDefault();
      },
    },
    knobProps: {
      ref: knobRef,
      tabIndex: disabled ? -1 : 0,
      'aria-label': 'Rotary control',
      'aria-description':
        'Arrow keys rotate. Enter or Space presses. Hold Space, or press Escape or Backspace, for a long press.',
      'aria-disabled': disabled || undefined,
      onPointerDown: onKnobPointerDown,
      onPointerMove: onKnobPointerMove,
      onPointerUp: onKnobPointerUp,
      onPointerCancel: onKnobPointerCancel,
      onLostPointerCapture: onKnobLostPointerCapture,
      onKeyDown,
      onKeyUp,
      onBlur,
      onContextMenu: (event) => event.preventDefault(),
    },
    angleDeg,
    isPressed,
    holdProgress,
    holdVisible,
    holdExiting,
    holdCancelled,
  };
}
