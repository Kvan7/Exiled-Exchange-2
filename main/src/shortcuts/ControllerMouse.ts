// Drives the mouse pointer from a controller while the overlay has focus:
// left stick moves, A (Cross) clicks, right stick scrolls, B (Circle) closes.

import type { PadButton } from "../../../ipc/GamepadCombo";

export interface Mouse {
  moveBy: (dx: number, dy: number) => void;
  setLeftButton: (down: boolean) => void;
  /** In wheel units, 120 per notch. Positive scrolls up. */
  scroll: (amount: number) => void;
}

export interface PadState {
  held: PadButton[];
  leftX: number;
  leftY: number;
  rightY: number;
}

const DEAD_ZONE = 0.2;
const POINTER_SPEED = 1600; // pixels per second at full tilt
const SCROLL_SPEED = 1800; // wheel units per second at full tilt
// A longer gap between updates (a stalled process) must not make the pointer jump.
const MAX_STEP_SECONDS = 0.05;

/** Squared response: small tilts are precise, full tilt is fast. */
export function stickCurve(value: number) {
  const tilt = (Math.abs(value) - DEAD_ZONE) / (1 - DEAD_ZONE);
  return tilt > 0 ? Math.sign(value) * Math.min(tilt, 1) ** 2 : 0;
}

export class ControllerMouse {
  private held = new Set<PadButton>();
  private clicking = false;
  private closing = false;
  // Fractions of a pixel or wheel unit carried to the next update.
  private restX = 0;
  private restY = 0;
  private restScroll = 0;

  constructor(
    private mouse: Mouse,
    private close: () => void,
  ) {}

  /** Call on every poll, so buttons held before activation are not presses. */
  update(state: PadState, seconds: number, active: boolean) {
    const held = new Set(state.held);
    const pressed = (button: PadButton) =>
      held.has(button) && !this.held.has(button);
    const released = (button: PadButton) =>
      !held.has(button) && this.held.has(button);

    if (active) {
      const step = Math.min(seconds, MAX_STEP_SECONDS);
      this.move(state, step);
      // Only a button pressed on its own, so hotkey combos do not click.
      if (pressed("A") && held.size === 1) this.setClicking(true);
      if (pressed("B") && held.size === 1) this.closing = true;
      if (released("A")) this.setClicking(false);
      // Close on release, so the game does not see the button still down.
      if (released("B") && this.closing) {
        this.closing = false;
        this.close();
      }
    } else {
      this.release();
    }

    this.held = held;
  }

  /** Lets go of the mouse button if it is down. */
  release() {
    this.setClicking(false);
    this.closing = false;
  }

  private setClicking(clicking: boolean) {
    if (this.clicking === clicking) return;
    this.clicking = clicking;
    this.mouse.setLeftButton(clicking);
  }

  private move(state: PadState, seconds: number) {
    const x = this.restX + stickCurve(state.leftX) * POINTER_SPEED * seconds;
    const y = this.restY + stickCurve(state.leftY) * POINTER_SPEED * seconds;
    const dx = Math.trunc(x);
    const dy = Math.trunc(y);
    this.restX = x - dx;
    this.restY = y - dy;
    if (dx || dy) this.mouse.moveBy(dx, dy);

    // Stick up is negative.
    const scroll =
      this.restScroll - stickCurve(state.rightY) * SCROLL_SPEED * seconds;
    const amount = Math.trunc(scroll);
    this.restScroll = scroll - amount;
    if (amount) this.mouse.scroll(amount);
  }
}
