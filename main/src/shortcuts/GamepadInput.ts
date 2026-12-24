import type * as Sdl from "@kmamal/sdl/src/types";
import {
  PadButton,
  PadComboDetector,
  PadComboRecorder,
  isTriggerPressed,
} from "../../../ipc/GamepadCombo";
import type { Logger } from "../RemoteLogger";

type SdlModule = typeof Sdl;
type Pad = Sdl.Sdl.Controller.ControllerInstance;

// State is polled on a timer. Do not add listeners with `.on()`: that switches
// the library to a busy poll which costs about a quarter of a CPU core.
const POLL_MS = 33;

const SDL_BUTTONS: Array<[Sdl.Sdl.Controller.Button, PadButton]> = [
  ["guide", "Guide"],
  ["back", "Back"],
  ["start", "Start"],
  ["leftShoulder", "LB"],
  ["rightShoulder", "RB"],
  ["leftStick", "LS"],
  ["rightStick", "RS"],
  ["dpadUp", "Up"],
  ["dpadDown", "Down"],
  ["dpadLeft", "Left"],
  ["dpadRight", "Right"],
  ["a", "A"],
  ["b", "B"],
  ["x", "X"],
  ["y", "Y"],
  ["paddle1", "P1"],
  ["paddle2", "P2"],
  ["paddle3", "P3"],
  ["paddle4", "P4"],
];

export class GamepadInput {
  private sdl?: SdlModule;
  private timer?: ReturnType<typeof setInterval>;
  private pads = new Map<
    number,
    { pad: Pad; combo: PadComboDetector; recorder: PadComboRecorder }
  >();

  private hasHotkeys = false;
  private recording = false;

  constructor(
    private logger: Logger,
    private onPress: (shortcut: string) => void,
    private onRecord: (shortcut: string) => void,
  ) {}

  setHasHotkeys(hasHotkeys: boolean) {
    this.hasHotkeys = hasHotkeys;
    this.startOrStop();
  }

  /** While recording, combos are reported to onRecord instead of onPress. */
  setRecording(recording: boolean) {
    if (recording && !this.recording) {
      for (const entry of this.pads.values()) {
        entry.recorder = new PadComboRecorder();
      }
    }
    this.recording = recording;
    this.startOrStop();
  }

  /** Controllers are only read while a hotkey or the settings need them. */
  private startOrStop() {
    if (!this.hasHotkeys && !this.recording) {
      this.stop();
    } else if (!this.timer && this.load()) {
      this.timer = setInterval(() => {
        this.poll();
      }, POLL_MS);
    }
  }

  private load() {
    if (this.sdl) return true;

    // Windows only until the library is verified elsewhere.
    if (process.platform !== "win32") {
      this.logger.write(
        "warn [Gamepad] Controller hotkeys are only supported on Windows.",
      );
      return false;
    }

    // SDL reads these when it is loaded.
    process.env.SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS = "1";
    // SDL would otherwise stop the display from going to sleep.
    process.env.SDL_VIDEO_ALLOW_SCREENSAVER = "1";
    try {
      // Loaded on demand, so users without controller hotkeys never load SDL.
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      this.sdl = require("@kmamal/sdl") as SdlModule;
      return true;
    } catch (e) {
      this.logger.write(`error [Gamepad] Failed to load SDL: ${e}`);
      return false;
    }
  }

  private stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    for (const { pad } of this.pads.values()) {
      if (!pad.closed) pad.close();
    }
    this.pads.clear();
  }

  private poll() {
    try {
      this.syncDevices();
      for (const { pad, combo, recorder } of this.pads.values()) {
        const held = heldButtons(pad);
        // Keep both up to date, so ending a recording does not fire a hotkey.
        const pressed = combo.update(held);
        const recorded = recorder.update(held);
        if (this.recording) {
          if (recorded) this.onRecord(recorded);
        } else if (pressed) {
          this.onPress(pressed);
        }
      }
    } catch (e) {
      this.logger.write(`error [Gamepad] Stopped reading controllers: ${e}`);
      this.stop();
    }
  }

  private syncDevices() {
    const { controller } = this.sdl!;
    const devices = controller.devices;

    for (const [id, { pad }] of this.pads) {
      if (pad.closed || !devices.some((device) => device.id === id)) {
        if (!pad.closed) pad.close();
        this.pads.delete(id);
      }
    }

    for (const device of devices) {
      if (this.pads.has(device.id)) continue;

      const pad = controller.openDevice(device);
      const combo = new PadComboDetector();
      // Buttons already held when the pad is opened are not new presses.
      combo.update(heldButtons(pad));
      const recorder = new PadComboRecorder();
      recorder.update(heldButtons(pad));
      this.pads.set(device.id, { pad, combo, recorder });
      this.logger.write(`info [Gamepad] Connected: ${device.name}`);
    }
  }
}

function heldButtons(pad: Pad) {
  const { buttons, axes } = pad;
  const held = SDL_BUTTONS.filter(([name]) => buttons[name]).map(
    ([, button]) => button,
  );
  if (isTriggerPressed(axes.leftTrigger)) held.push("LT");
  if (isTriggerPressed(axes.rightTrigger)) held.push("RT");
  return held;
}
