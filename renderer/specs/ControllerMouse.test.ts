import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ControllerMouse,
  PadState,
  stickCurve,
} from "../../main/src/shortcuts/ControllerMouse";

const idle: PadState = { held: [], leftX: 0, leftY: 0, rightY: 0 };

describe("controller mouse", () => {
  const mouse = { moveBy: vi.fn(), setLeftButton: vi.fn(), scroll: vi.fn() };
  const close = vi.fn();
  let pointer: ControllerMouse;

  beforeEach(() => {
    vi.clearAllMocks();
    pointer = new ControllerMouse(mouse, close);
  });

  const send = (state: Partial<PadState>, active = true) =>
    pointer.update({ ...idle, ...state }, 0.02, active);

  it("ignores a stick resting inside the dead zone", () => {
    expect(stickCurve(0.15)).toBe(0);
    send({ leftX: 0.15, rightY: -0.15 });
    expect(mouse.moveBy).not.toHaveBeenCalled();
    expect(mouse.scroll).not.toHaveBeenCalled();
  });

  it("moves with the left stick and scrolls up with the right stick up", () => {
    send({ leftX: 1, leftY: -1, rightY: -1 });
    expect(mouse.moveBy).toHaveBeenCalledWith(32, -32);
    expect(mouse.scroll).toHaveBeenCalledWith(36);
  });

  it("holds the mouse button while A is held", () => {
    send({ held: ["A"] });
    send({ held: ["A"] });
    send({});
    expect(mouse.setLeftButton.mock.calls).toEqual([[true], [false]]);
  });

  it("closes when B is released", () => {
    send({ held: ["B"] });
    expect(close).not.toHaveBeenCalled();
    send({});
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("does not click or close as part of a hotkey combo", () => {
    send({ held: ["Back"] });
    send({ held: ["Back", "A"] });
    send({ held: ["Back", "B"] });
    send({});
    expect(mouse.setLeftButton).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it("does nothing while inactive, and ignores buttons already held", () => {
    send({ held: ["A"], leftX: 1 }, false);
    send({ held: ["A"] });
    expect(mouse.moveBy).not.toHaveBeenCalled();
    expect(mouse.setLeftButton).not.toHaveBeenCalled();
  });

  it("lets go of the mouse button when it becomes inactive", () => {
    send({ held: ["A"] });
    send({ held: ["A"] }, false);
    expect(mouse.setLeftButton.mock.calls).toEqual([[true], [false]]);
  });
});
