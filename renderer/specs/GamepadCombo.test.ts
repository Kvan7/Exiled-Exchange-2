import { describe, expect, it } from "vitest";
import {
  isPadShortcut,
  isTriggerPressed,
  normalizePadShortcut,
  PadComboDetector,
  PadComboRecorder,
} from "@ipc/GamepadCombo";

describe("controller shortcuts", () => {
  it("tells controller shortcuts from keyboard ones", () => {
    expect(isPadShortcut("Pad Back + Pad X")).toBe(true);
    expect(isPadShortcut("Ctrl + Pad X")).toBe(true);
    expect(isPadShortcut("Shift + Space")).toBe(false);
    expect(isPadShortcut("PageUp")).toBe(false);
  });

  it("treats a released trigger as released in both library states", () => {
    expect(isTriggerPressed(0)).toBe(false);
    expect(isTriggerPressed(32768 / 65535)).toBe(false);
    expect(isTriggerPressed(1)).toBe(true);
  });

  it("writes buttons in one order", () => {
    expect(normalizePadShortcut("Pad X + Pad Back")).toBe("Pad Back + Pad X");
  });

  it("rejects unknown buttons and keyboard parts", () => {
    expect(normalizePadShortcut("Pad Foo")).toBeNull();
    expect(normalizePadShortcut("Ctrl + Pad X")).toBeNull();
  });

  it("reports a combo once, when its last button goes down", () => {
    const detector = new PadComboDetector();
    expect(detector.update(["Back"])).toBe("Pad Back");
    expect(detector.update(["Back"])).toBeNull();
    expect(detector.update(["X", "Back"])).toBe("Pad Back + Pad X");
    expect(detector.update(["X", "Back"])).toBeNull();
  });

  it("does not report a release", () => {
    const detector = new PadComboDetector();
    detector.update(["Back", "X"]);
    expect(detector.update(["Back"])).toBeNull();
    expect(detector.update([])).toBeNull();
  });

  it("reports again after the button is pressed again", () => {
    const detector = new PadComboDetector();
    detector.update(["Back", "X"]);
    detector.update(["Back"]);
    expect(detector.update(["Back", "X"])).toBe("Pad Back + Pad X");
  });
});

describe("recording a controller shortcut", () => {
  it("returns the whole combo on the first release, once", () => {
    const recorder = new PadComboRecorder();
    recorder.update([]);
    expect(recorder.update(["Back"])).toBeNull();
    expect(recorder.update(["Back", "Y"])).toBeNull();
    expect(recorder.update(["Back"])).toBe("Pad Back + Pad Y");
    expect(recorder.update([])).toBeNull();
  });

  it("ignores buttons held when recording starts", () => {
    const recorder = new PadComboRecorder();
    expect(recorder.update(["A"])).toBeNull();
    expect(recorder.update([])).toBeNull();
    recorder.update(["X"]);
    expect(recorder.update([])).toBe("Pad X");
  });
});
