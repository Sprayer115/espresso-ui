import type { MachineState } from '../../../engine/types';
import { box } from '../controls';

function TutorialGlyph({ kind }: { kind: 'turn' | 'press' | 'hold' }) {
  return (
    <svg aria-hidden="true" width="40" height="40" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" shapeRendering="geometricPrecision">
      {kind === 'turn' && <><circle cx="22" cy="22" r="9" /><path d="M22 13v4M9 18a14 14 0 0 1 26 0M7 15l2 3 3-1.5M37 15l-2 3-3-1.5" /></>}
      {kind === 'press' && <><path d="M13 24h18v5a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2v-5ZM10 34h24" /><path d="M22 8v11m-4-4 4 4 4-4" /></>}
      {kind === 'hold' && <><circle cx="22" cy="22" r="12" stroke="#636363" /><path d="M22 10a12 12 0 1 1-10.4 18" /><circle cx="22" cy="22" r="2.5" fill="currentColor" stroke="none" /></>}
    </svg>
  );
}

const instructions = [
  { kind: 'turn', action: 'TURN', detail: 'NAVIGATE' },
  { kind: 'press', action: 'PRESS', detail: 'SELECT' },
  { kind: 'hold', action: 'HOLD', detail: 'HOME' },
] as const;

export function OnboardingScreen({ state }: { state: MachineState }) {
  const selected = state.experienceMode;
  return (
    <div className="oled-screen oled-onboarding-screen" data-screen="onboarding">
      <div className="oled-tutorial-heading" style={box(120, 42, 240, 12)}>ROTARY CONTROL</div>
      {instructions.map((instruction, index) => (
        <div className="oled-tutorial-instruction" style={box(16 + index * 152, 60, 144, 86)} key={instruction.kind}>
          <TutorialGlyph kind={instruction.kind} />
          <strong>{instruction.action}</strong>
          <span>{instruction.detail}</span>
        </div>
      ))}
      <span className="oled-tutorial-divider" style={box(164, 64, 1, 76)} />
      <span className="oled-tutorial-divider" style={box(316, 64, 1, 76)} />
      <span className="oled-tutorial-rule" style={box(16, 154, 448, 1)} />
      <div className="oled-tutorial-heading" style={box(120, 163, 240, 12)}>EXPERIENCE MODE</div>
      <div className={`oled-onboarding-mode${selected === 'simple' ? ' is-selected' : ''}`} style={box(16, 182, 218, 52)} data-testid="onboarding-mode-simple" aria-pressed={selected === 'simple'}>
        <strong>SIMPLE</strong><span>Amount &amp; Temp</span>
      </div>
      <div className={`oled-onboarding-mode${selected === 'pro' ? ' is-selected' : ''}`} style={box(246, 182, 218, 52)} data-testid="onboarding-mode-pro" aria-pressed={selected === 'pro'}>
        <strong>PRO</strong><span>Bar, Pre-Infusion &amp; Telemetry</span>
      </div>
      <div className="oled-onboarding-footer" style={box(40, 244, 400, 14)}>TURN TO SWITCH · PRESS TO START</div>
    </div>
  );
}
