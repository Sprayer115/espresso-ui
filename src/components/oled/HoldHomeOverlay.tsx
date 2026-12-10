import { OledIcon } from './OledIcons';

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function HoldHomeOverlay({ progress, visible, exiting = false, cancelled = false }: { progress: number; visible: boolean; exiting?: boolean; cancelled?: boolean }) {
  if (!visible && !exiting) return null;
  const offset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className={`oled-hold-home-overlay${exiting ? ' is-exiting' : ''}`} data-testid="hold-home-overlay" role="status" aria-label="Hold to return home">
      <div className="oled-hold-home-center">
        <svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r={RADIUS} fill="none" stroke="#636363" strokeWidth="2.5" />
          <circle cx="48" cy="48" r={RADIUS} fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={offset} transform="rotate(-90 48 48)" className={cancelled ? 'is-unwinding' : undefined} data-testid="hold-home-oled-ring" data-progress={progress} />
        </svg>
        <OledIcon name="home" size={28} style={{ position: 'absolute', left: 34, top: 34 }} />
        <span>HOME</span>
      </div>
    </div>
  );
}
