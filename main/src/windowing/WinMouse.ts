import type { Mouse } from "../shortcuts/ControllerMouse";

const LEFT_DOWN = 0x0002;
const LEFT_UP = 0x0004;
const WHEEL = 0x0800;

/** Mouse control through user32. Windows only. */
export function createWinMouse(): Mouse {
  // Loaded on demand, so users without a controller never load it.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const koffi = require("koffi") as typeof import("koffi");
  const user32 = koffi.load("user32.dll");

  koffi.struct("POINT", { x: "int32", y: "int32" });
  const getCursorPos = user32.func(
    "bool __stdcall GetCursorPos(_Out_ POINT *point)",
  );
  const setCursorPos = user32.func("bool __stdcall SetCursorPos(int x, int y)");
  const mouseEvent = user32.func(
    "void __stdcall mouse_event(uint32 flags, int32 dx, int32 dy, int32 data, uintptr_t extra)",
  );

  return {
    moveBy(dx, dy) {
      const point = { x: 0, y: 0 };
      if (getCursorPos(point)) setCursorPos(point.x + dx, point.y + dy);
    },
    setLeftButton(down) {
      mouseEvent(down ? LEFT_DOWN : LEFT_UP, 0, 0, 0, 0);
    },
    scroll(amount) {
      mouseEvent(WHEEL, 0, 0, amount, 0);
    },
  };
}
