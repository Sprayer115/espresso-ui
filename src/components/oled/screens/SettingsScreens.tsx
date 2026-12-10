import type { MachineState } from '../../../engine/types';
import { BackChip, box, ModePill, OledButton, ScreenHeader, TogglePill } from '../controls';
import { OledIcon } from '../OledIcons';

export function SettingsScreen({ state }: { state: MachineState }) {
  const rows = [
    { id: 'mode', label: 'MODE', subtitle: 'Setup & result detail', icon: 'mode' as const },
    { id: 'descale', label: 'DESCALE', subtitle: 'Remove mineral buildup', icon: 'descale' as const },
    { id: 'backflush', label: 'BACKFLUSH', subtitle: 'Clean brew group', icon: 'backflush' as const },
    { id: 'dial-in', label: 'DIAL-IN', subtitle: 'Shot comparison & tips', icon: 'dial-in' as const },
    { id: 'sound', label: 'SOUND', subtitle: 'Knob click audio', icon: 'sound' as const },
  ];
  const focusedItem = Math.max(0, Math.min(4, state.focusIndex - 1));
  const offset = Math.max(0, Math.min(2, focusedItem - 2));

  return (
    <div className="oled-screen oled-settings-screen" data-screen="settings">
      <ScreenHeader icon="gear" title="SETTINGS" focused={state.focusIndex === 0} compact />
      <div className="oled-settings-counter" data-testid="settings-counter">{focusedItem + 1} / 5</div>
      <div className="oled-settings-viewport" data-testid="settings-viewport">
        <div className="oled-settings-list">
          {rows.slice(offset, offset + 3).map((row, visibleIndex) => {
            const index = offset + visibleIndex;
            return (
            <div
              className={`oled-settings-row${state.focusIndex === index + 1 ? ' is-focused' : ''}`}
              style={box(16, 70 + visibleIndex * 64, 440, 60)}
              key={row.label}
              data-settings-item={row.id}
              data-focused={state.focusIndex === index + 1}
            >
              <OledIcon name={row.icon} size={22} />
              <div className="oled-settings-text">
                <span className="oled-settings-label">{row.label}</span>
                <span className="oled-settings-subtitle">{row.subtitle}</span>
              </div>
              {index === 0 && <span className="oled-settings-value"><ModePill mode={state.experienceMode} /></span>}
              {index === 1 && (
                <span className={`oled-settings-value${state.descaleDue ? ' is-due' : ''}`}>
                  {state.descaleDue && <OledIcon name="alert" size={14} />}
                  {state.descaleDue ? 'DUE' : 'OK'}
                </span>
              )}
              {index === 2 && <span className="oled-settings-value is-muted">5 d</span>}
              {index === 3 && <TogglePill on={state.dialInEnabled} />}
              {index === 4 && <TogglePill on={state.soundEnabled} />}
            </div>
            );
          })}
        </div>
      </div>
      <div className="oled-settings-scroll-track" data-testid="settings-scroll-track">
        <div className="oled-settings-scroll-thumb" data-testid="settings-scroll-thumb" style={{ transform: `translateY(${offset * 38}px)` }} />
      </div>
    </div>
  );
}

export function DialInLogScreen({ state }: { state: MachineState }) {
  const activeIndex = Math.max(0, state.beanPresets.findIndex((bean) => bean.id === state.activeBeanId));
  const visiblePresets = state.beanPresets.slice(0, 3);
  const activeBean = state.beanPresets[activeIndex];
  const hasPrevious = state.previousRecipes !== null;

  return (
    <div className="oled-screen oled-dial-log-screen" data-screen="dial-in-log">
      <ScreenHeader icon="dial-in" title="DIAL-IN LOG" focused={state.focusIndex === 0} />
      <div className={`oled-dial-toggle${state.focusIndex === 1 ? ' is-focused' : ''}`} style={box(16, 76, 448, 34)}>
        <span>DIAL-IN TRACKING</span><TogglePill on={state.dialInEnabled} />
      </div>
      <div className="oled-dial-helper" style={box(28, 113, 424, 14)}>Compare shot values with your recipe targets</div>
      <div className="oled-dial-section-label" style={box(28, 134, 424, 16)}>COFFEE BEAN PROFILE <small>· Loads saved brew recipe</small></div>
      <div className="oled-bean-presets" style={box(16, 154, 448, 34)}>
        {visiblePresets.map((bean) => (
          <div className={`oled-bean-preset${bean.id === state.activeBeanId ? ' is-active' : ''}${state.focusIndex === 2 ? ' is-focused' : ''}`} key={bean.id}>
            <span>{bean.name}</span>
          </div>
        ))}
        {visiblePresets.length === 0 && <span className="oled-no-presets">NO BEAN PROFILES</span>}
      </div>
      <div className={`oled-dial-revert${state.focusIndex === 3 ? ' is-focused' : ''}${!hasPrevious ? ' is-disabled' : ''}`} style={box(16, 200, 448, 28)}>
        <OledIcon name="repeat" size={16} /><span>REVERT LAST ADJUSTMENT</span><span>{hasPrevious ? 'AVAILABLE' : '—'}</span>
      </div>
      <div className="oled-dial-active-bean" style={box(28, 238, 424, 20)}>
        {activeBean ? `${activeBean.name.toUpperCase()} · ${state.dialInEnabled ? 'DIAL-IN ON' : 'DIAL-IN OFF'}` : 'SELECT A COFFEE BEAN PROFILE'}
      </div>
    </div>
  );
}

export function UnderDevScreen({ state }: { state: MachineState }) {
  return (
    <div className="oled-screen" data-screen="under-dev">
      <BackChip focused />
      <OledIcon name="wrench" size={56} className="oled-message-icon" />
      <div className="oled-message-title">{state.underDevFeature?.toUpperCase() || 'FEATURE'}</div>
      <div className="oled-message-subtitle">UNDER DEVELOPMENT</div>
      <OledButton x={16} width={448} label="BACK" icon="arrow-left" focused />
    </div>
  );
}
