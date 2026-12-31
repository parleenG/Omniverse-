/**
 * Menu System - Pause, inventory, skill tree, settings menus and navigation/focus management.
 *
 * Provides focus-managed menu overlays with gamepad navigation, enter/exit
 * animations, screen reader announcements, and persisted settings.
 */

export interface MenuVector2 {
  x: number;
  y: number;
}

export interface MenuFocus {
  elementId: string;
  label: string;
  role: 'button' | 'list' | 'slider' | 'toggle' | 'text' | 'back';
}

export interface MenuOverlay {
  id: string;
  title: string;
  focus: MenuFocus[];
  focusedIndex: number;
  visible: boolean;
  animationState: 'hidden' | 'entering' | 'visible' | 'exiting';
}

export interface SliderSetting {
  id: string;
  label: string;
  min: number;
  max: number;
  value: number;
  step: number;
}

export interface ToggleSetting {
  id: string;
  label: string;
  value: boolean;
}

export interface SettingsState {
  sliders: Map<string, SliderSetting>;
  toggles: Map<string, ToggleSetting>;
}

export const DEFAULT_SETTINGS_STATE: SettingsState = {
  sliders: new Map(),
  toggles: new Map(),
};

export class MenuSystem {
  private overlays: Map<string, MenuOverlay> = new Map();
  private stack: string[] = [];
  private animationDurationMs = 300;
  private settings: SettingsState = {
    sliders: new Map(),
    toggles: new Map(),
  };
  private screenReaderAnnouncer: (message: string) => void = () => {};

  public setAnimationDurationMs(durationMs: number): void {
    this.animationDurationMs = Math.max(0, durationMs);
  }

  public getAnimationDurationMs(): number {
    return this.animationDurationMs;
  }

  public setScreenReaderAnnouncer(announcer: (message: string) => void): void {
    this.screenReaderAnnouncer = announcer;
  }

  public pushOverlay(id: string, title: string, focus: MenuFocus[]): void {
    if (this.overlays.has(id)) {
      this.stack = this.stack.filter((overlayId) => overlayId !== id);
      this.stack.push(id);
      return;
    }
    this.overlays.set(id, {
      id,
      title,
      focus,
      focusedIndex: focus.length > 0 ? 0 : -1,
      visible: false,
      animationState: 'entering',
    });
    this.stack.push(id);
    this.announce(title);
  }

  public popOverlay(): MenuOverlay | undefined {
    const id = this.stack.pop();
    if (!id) return undefined;
    const overlay = this.overlays.get(id);
    if (!overlay) return undefined;
    overlay.animationState = 'exiting';
    overlay.visible = false;
    return { ...overlay };
  }

  public setOverlayVisible(id: string, visible: boolean): void {
    const overlay = this.overlays.get(id);
    if (!overlay) return;
    overlay.visible = visible;
    overlay.animationState = visible ? 'visible' : 'hidden';
    if (visible) {
      this.announce(overlay.title);
    }
  }

  public getOverlay(id: string): MenuOverlay | undefined {
    const overlay = this.overlays.get(id);
    return overlay ? { ...overlay } : undefined;
  }

  public getTopOverlay(): MenuOverlay | undefined {
    const id = this.stack[this.stack.length - 1];
    if (!id) return undefined;
    const overlay = this.overlays.get(id);
    return overlay ? { ...overlay } : undefined;
  }

  public moveFocus(direction: 'up' | 'down' | 'left' | 'right'): MenuFocus | undefined {
    const overlay = this.getTopOverlay();
    if (!overlay || overlay.focus.length === 0) return undefined;

    let nextIndex = overlay.focusedIndex;
    switch (direction) {
      case 'up':
      case 'left':
        nextIndex = (nextIndex - 1 + overlay.focus.length) % overlay.focus.length;
        break;
      case 'down':
      case 'right':
        nextIndex = (nextIndex + 1) % overlay.focus.length;
        break;
    }

    this.overlays.get(overlay.id)!.focusedIndex = nextIndex;
    const focus = overlay.focus[nextIndex];
    this.announce(focus.label);
    return { ...focus };
  }

  public setFocusIndex(index: number): void {
    const overlay = this.getTopOverlay();
    if (!overlay) return;
    this.overlays.get(overlay.id)!.focusedIndex = Math.max(
      0,
      Math.min(index, overlay.focus.length - 1)
    );
  }

  public getFocusedIndex(): number {
    const overlay = this.getTopOverlay();
    return overlay ? overlay.focusedIndex : -1;
  }

  public announce(message: string): void {
    this.screenReaderAnnouncer(message);
  }

  public setSliderValue(id: string, value: number): void {
    const slider = this.settings.sliders.get(id);
    if (!slider) return;
    slider.value = Math.max(slider.min, Math.min(slider.max, value));
  }

  public getSliderValue(id: string): number | undefined {
    const slider = this.settings.sliders.get(id);
    return slider ? slider.value : undefined;
  }

  public addSlider(setting: SliderSetting): void {
    this.settings.sliders.set(setting.id, { ...setting });
  }

  public setToggleValue(id: string, value: boolean): void {
    const toggle = this.settings.toggles.get(id);
    if (!toggle) return;
    toggle.value = value;
  }

  public getToggleValue(id: string): boolean | undefined {
    const toggle = this.settings.toggles.get(id);
    return toggle ? toggle.value : undefined;
  }

  public addToggle(setting: ToggleSetting): void {
    this.settings.toggles.set(setting.id, { ...setting });
  }

  public getSettingsState(): SettingsState {
    return {
      sliders: new Map(this.settings.sliders),
      toggles: new Map(this.settings.toggles),
    };
  }

  public loadSettingsState(state: SettingsState): void {
    this.settings = {
      sliders: new Map(state.sliders),
      toggles: new Map(state.toggles),
    };
  }

  public getStack(): string[] {
    return [...this.stack];
  }

  public clearOverlays(): void {
    this.overlays.clear();
    this.stack = [];
  }

  public getOverlayCount(): number {
    return this.overlays.size;
  }
}

export function createMenuSystem(): MenuSystem {
  return new MenuSystem();
}