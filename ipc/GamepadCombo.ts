// Controller hotkeys are stored in the same string fields as keyboard ones,
// e.g. "Pad Back + Pad X". Button names follow the Xbox layout:
// on PlayStation A = Cross, B = Circle, X = Square, Y = Triangle,
// Back = Create/Share, Start = Options, Guide = PS.

const PREFIX = "Pad ";

// The order here is the order buttons are written in a shortcut.
export const PAD_BUTTONS = [
  "Guide",
  "Back",
  "Start",
  "LB",
  "RB",
  "LT",
  "RT",
  "LS",
  "RS",
  "Up",
  "Down",
  "Left",
  "Right",
  "A",
  "B",
  "X",
  "Y",
  "P1",
  "P2",
  "P3",
  "P4",
] as const;

export type PadButton = (typeof PAD_BUTTONS)[number];

/**
 * Takes a trigger value as @kmamal/sdl reports it. A released trigger reads 0
 * until SDL has recorded the raw axis's starting position, and 0.5 after that.
 * Fully pressed reads 1 in both cases.
 */
export function isTriggerPressed(value: number) {
  return value > 0.75;
}

/** True if the shortcut mentions a controller button, even if malformed. */
export function isPadShortcut(shortcut: string) {
  return shortcut.split(" + ").some((part) => part.startsWith(PREFIX));
}

export function buttonsToShortcut(buttons: Iterable<PadButton>) {
  const set = new Set(buttons);
  return PAD_BUTTONS.filter((button) => set.has(button))
    .map((button) => PREFIX + button)
    .join(" + ");
}

/** Returns the canonical spelling, or null if a part is not a controller button. */
export function normalizePadShortcut(shortcut: string) {
  const buttons: PadButton[] = [];
  for (const part of shortcut.split(" + ")) {
    const button = PAD_BUTTONS.find((name) => PREFIX + name === part);
    if (!button) return null;
    buttons.push(button);
  }
  return buttonsToShortcut(buttons);
}

export class PadComboDetector {
  private held = new Set<PadButton>();

  /**
   * Takes every button held right now. Returns the combo when a button has just
   * gone down, and null when nothing new was pressed.
   */
  update(buttons: PadButton[]) {
    const hasNewPress = buttons.some((button) => !this.held.has(button));
    this.held = new Set(buttons);
    return hasNewPress ? buttonsToShortcut(buttons) : null;
  }

  reset() {
    this.held.clear();
  }
}

/** Records a combo for binding: it is complete once one of its buttons is let go. */
export class PadComboRecorder {
  private detector = new PadComboDetector();
  private primed = false;
  private pending: string | null = null;
  private count = 0;

  update(buttons: PadButton[]) {
    const pressed = this.detector.update(buttons);
    const released = buttons.length < this.count;
    this.count = buttons.length;

    // Buttons already held when recording starts are ignored.
    if (!this.primed) {
      this.primed = true;
      return null;
    }
    if (pressed) {
      this.pending = pressed;
      return null;
    }
    if (!released) return null;

    const result = this.pending;
    this.pending = null;
    return result;
  }
}
