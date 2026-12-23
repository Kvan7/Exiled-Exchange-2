import { uIOhook, UiohookKey as Key } from "uiohook-napi";
import process from "process";
import type { HostClipboard } from "./HostClipboard";
import type { OverlayWindow } from "../windowing/OverlayWindow";

const PLACEHOLDER_LAST = "@last";
const AUTO_CLEAR = [
  "#", // Global
  "%", // Party
  "@", // Whisper
  "$", // Trade
  "&", // Guild
  "/", // Command
];

// proton focuses chat late
const LINUX_CHAT_FOCUS_DELAY = 150;

export function typeInChat(
  text: string,
  send: boolean,
  clipboard: HostClipboard,
) {
  const isLinux = process.platform === "linux";
  const focusDelay = isLinux ? LINUX_CHAT_FOCUS_DELAY : 0;

  clipboard.restoreShortly((clipboard) => {
    const modifiers = process.platform === "darwin" ? [Key.Meta] : [Key.Ctrl];
    let editChat = () => {};

    if (text.startsWith(PLACEHOLDER_LAST)) {
      text = text.slice(`${PLACEHOLDER_LAST} `.length);
      clipboard.writeText(text);
      uIOhook.keyTap(Key.Enter, modifiers);
    } else if (text.endsWith(PLACEHOLDER_LAST)) {
      text = text.slice(0, -PLACEHOLDER_LAST.length);
      clipboard.writeText(text);
      uIOhook.keyTap(Key.Enter, modifiers);
      editChat = () => {
        uIOhook.keyTap(Key.Home);
        // press twice to focus input when using controller
        uIOhook.keyTap(Key.Home);
        uIOhook.keyTap(Key.Delete);
      };
    } else {
      clipboard.writeText(text);
      uIOhook.keyTap(Key.Enter);
      if (!AUTO_CLEAR.includes(text[0])) {
        editChat = () => {
          uIOhook.keyTap(Key.A, modifiers);
        };
      }
    }

    const paste = () => {
      editChat();
      uIOhook.keyTap(Key.V, modifiers);
      if (!send) return;

      uIOhook.keyTap(Key.Enter);
      // cmd might change zone, dont reopen chat
      if (isLinux && text.startsWith("/")) return;
      // restore the last chat
      uIOhook.keyTap(Key.Enter);
      uIOhook.keyTap(Key.ArrowUp);
      uIOhook.keyTap(Key.ArrowUp);
      uIOhook.keyTap(Key.Escape);
    };

    if (focusDelay) {
      setTimeout(paste, focusDelay);
    } else {
      paste();
    }
  }, focusDelay);
}

export function stashSearch(
  text: string,
  clipboard: HostClipboard,
  overlay: OverlayWindow,
) {
  clipboard.restoreShortly((clipboard) => {
    overlay.assertGameActive();
    clipboard.writeText(text);
    uIOhook.keyTap(Key.F, [Key.Ctrl]);

    uIOhook.keyTap(Key.V, [
      process.platform === "darwin" ? Key.Meta : Key.Ctrl,
    ]);
    uIOhook.keyTap(Key.Enter);
  });
}
