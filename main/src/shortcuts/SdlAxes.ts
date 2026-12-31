// Reads sticks and triggers straight from SDL.
//
// The axis values of @kmamal/sdl are relative to the first value each axis
// reported. A stick that was tilted at that moment reads as tilted the other
// way once it is back at rest, which makes the pointer drift without stopping.

import path from "path";

export interface PadAxes {
  leftX: number;
  leftY: number;
  rightY: number;
  leftTrigger: number;
  rightTrigger: number;
}

// SDL_GameControllerAxis
const AXIS = {
  leftX: 0,
  leftY: 1,
  rightY: 3,
  leftTrigger: 4,
  rightTrigger: 5,
};

/** Loads the SDL library that @kmamal/sdl already uses. Windows only. */
export function createAxisReader(): (deviceId: number) => PadAxes {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const koffi = require("koffi") as typeof import("koffi");
  const dll = path
    .join(path.dirname(require.resolve("@kmamal/sdl")), "../../dist/SDL2.dll")
    // A library cannot be loaded from inside the app archive.
    .replace(/app\.asar(?!\.unpacked)/, "app.asar.unpacked");
  const sdl = koffi.load(dll);
  const fromInstanceId = sdl.func(
    "void *SDL_GameControllerFromInstanceID(int32 id)",
  );
  const getAxis = sdl.func(
    "int16 SDL_GameControllerGetAxis(void *controller, int axis)",
  );

  return (deviceId) => {
    const controller = fromInstanceId(deviceId) as unknown;
    const read = (axis: number) =>
      Math.max(-1, (getAxis(controller, axis) as number) / 32767);
    return {
      leftX: read(AXIS.leftX),
      leftY: read(AXIS.leftY),
      rightY: read(AXIS.rightY),
      leftTrigger: read(AXIS.leftTrigger),
      rightTrigger: read(AXIS.rightTrigger),
    };
  };
}
