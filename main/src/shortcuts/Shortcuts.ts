import { isWayland } from "../windowing/wayland";
import { app, screen, globalShortcut } from "electron";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import {
  LinuxEvdevHelper,
  parseAccelerator,
  type LinuxEvdevHotkey,
  type LinuxEvdevHelperEvent,
} from "linux-evdev-wayland-helper";
import { uIOhook, UiohookKey, UiohookWheelEvent } from "uiohook-napi";
import {
  isModKey,
  KeyToElectron,
  mergeTwoHotkeys,
} from "../../../ipc/KeyToCode";
import { typeInChat, stashSearch } from "./text-box";
import { WidgetAreaTracker } from "../windowing/WidgetAreaTracker";
import { HostClipboard } from "./HostClipboard";
import { OcrWorker } from "../vision/link-main";
import type { ShortcutAction } from "../../../ipc/types";
import type { Logger } from "../RemoteLogger";
import type { OverlayWindow } from "../windowing/OverlayWindow";
import type { GameWindow } from "../windowing/GameWindow";
import type { GameConfig } from "../host-files/GameConfig";
import type { ServerEvents } from "../server";

type UiohookKeyT = keyof typeof UiohookKey;
const UiohookToName = Object.fromEntries(
  Object.entries(UiohookKey).map(([k, v]) => [v, k]),
);

export class Shortcuts {
  private actions: ShortcutAction[] = [];
  private stashScroll = false;
  private logKeys = false;
  private areaTracker: WidgetAreaTracker;
  private clipboard: HostClipboard;
  private linuxHelper?: LinuxEvdevHelper;
  private linuxHelperSync = Promise.resolve();
  private lastLinuxKey?: { key: string; timestamp: number };
  private linuxHelperHotkeysKey: string | null = null;
  private linuxHelperActions = new Map<string, ShortcutAction>();

  static async create(
    logger: Logger,
    overlay: OverlayWindow,
    poeWindow: GameWindow,
    gameConfig: GameConfig,
    server: ServerEvents,
  ) {
    const ocrWorker = await OcrWorker.create();
    const shortcuts = new Shortcuts(
      logger,
      overlay,
      poeWindow,
      gameConfig,
      server,
      ocrWorker,
    );
    return shortcuts;
  }

  private constructor(
    private logger: Logger,
    private overlay: OverlayWindow,
    private poeWindow: GameWindow,
    private gameConfig: GameConfig,
    private server: ServerEvents,
    private ocrWorker: OcrWorker,
  ) {
    this.areaTracker = new WidgetAreaTracker(server, overlay);
    this.clipboard = new HostClipboard(logger);

    this.poeWindow.on("active-change", (isActive) => {
      process.nextTick(() => {
        if (isActive === this.poeWindow.isActive) {
          if (isActive) {
            this.register();
          } else {
            this.unregister();
          }
        }
      });
    });

    this.server.onEventAnyClient("CLIENT->MAIN::user-action", (e) => {
      if (e.action === "stash-search") {
        stashSearch(e.text, this.clipboard, this.overlay);
      }
    });

    uIOhook.on("keydown", (e) => {
      if (!this.logKeys) return;
      const pressed = eventToString(e);
      this.logger.write(`debug [Shortcuts] Keydown ${pressed}`);
    });
    uIOhook.on("keyup", (e) => {
      if (!this.logKeys) return;
      this.logger.write(
        `debug [Shortcuts] Keyup ${
          UiohookToName[e.keycode] || "not_supported_key"
        }`,
      );
    });

    uIOhook.on("wheel", (e) => {
      if (
        !e.ctrlKey ||
        !this.poeWindow.isActive ||
        this.overlay.isInteractable ||
        !this.stashScroll
      )
        return;

      if (!isStashArea(e, this.poeWindow)) {
        if (e.rotation > 0) {
          uIOhook.keyTap(UiohookKey.ArrowRight);
        } else if (e.rotation < 0) {
          uIOhook.keyTap(UiohookKey.ArrowLeft);
        }
      }
    });
  }

  updateDelay(delay: number) {
    this.clipboard.updateDelay(delay);
  }

  updateActions(
    actions: ShortcutAction[],
    stashScroll: boolean,
    logKeys: boolean,
    restoreClipboard: boolean,
    language: string,
  ) {
    this.stashScroll = stashScroll;
    this.logKeys = logKeys;
    this.clipboard.updateOptions(restoreClipboard);
    this.ocrWorker.updateOptions(language);

    const allShortcuts = new Set([
      "Ctrl + C",
      "Ctrl + V",
      "Ctrl + A",
      "Ctrl + F",
      "Ctrl + Enter",
      "Home",
      "Delete",
      "Enter",
      "ArrowUp",
      "ArrowRight",
      "ArrowLeft",
    ]);

    for (const action of actions) {
      if (
        allShortcuts.has(action.shortcut) &&
        action.action.type !== "test-only"
      ) {
        this.logger.write(
          `error [Shortcuts] Hotkey "${action.shortcut}" reserved by the game will not be registered.`,
        );
      }
    }
    actions = actions.filter((action) => !allShortcuts.has(action.shortcut));

    const duplicates = new Set<string>();
    for (const action of actions) {
      if (allShortcuts.has(action.shortcut)) {
        this.logger.write(
          `error [Shortcuts] It is not possible to use the same hotkey "${action.shortcut}" for multiple actions.`,
        );
        duplicates.add(action.shortcut);
      } else {
        allShortcuts.add(action.shortcut);
      }
    }
    this.actions = actions.filter(
      (action) =>
        !duplicates.has(action.shortcut) ||
        action.action.type === "toggle-overlay",
    );
    this.syncLinuxHelper();
    if (this.poeWindow.isActive) {
      this.unregister();
      this.register();
    }
  }

  private register() {
    // On Wayland, globalShortcut uses XGrabKey via XWayland. This double-fires
    // every action already handled by the evdev helper, and the XGrabKey grabs
    // interfere with PoE2's own input handling. The evdev helper is the sole
    // hotkey mechanism on Wayland.
    if (isWayland()) return;
    for (const entry of this.actions) {
      const isOk = globalShortcut.register(
        shortcutToElectron(entry.shortcut),
        () => {
          if (entry.keepModKeys) {
            const nonModKey = entry.shortcut
              .split(" + ")
              .filter((key) => !isModKey(key))[0];
            uIOhook.keyToggle(UiohookKey[nonModKey as UiohookKeyT], "up");
          } else {
            entry.shortcut
              .split(" + ")
              .reverse()
              .forEach((key) => {
                uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "up");
              });
          }
          this.runAction(entry);
        },
      );

      if (!isOk) {
        this.logger.write(
          `error [Shortcuts] Failed to register a shortcut "${entry.shortcut}". It is already registered by another application.`,
        );
      }

      if (entry.action.type === "test-only") {
        globalShortcut.unregister(shortcutToElectron(entry.shortcut));
      }
    }
  }

  private unregister() {
    if (isWayland()) return;
    globalShortcut.unregisterAll();
  }

  private syncLinuxHelper() {
    if (!isWayland()) return;

    // The helper reports every matching subset. Register Ctrl+Alt+D before
    // Ctrl+D so a single press runs the more specific action first.
    const hotkeys: LinuxEvdevHotkey[] = [];
    this.linuxHelperActions.clear();
    for (const entry of this.actions) {
      if (entry.action.type === "test-only") continue;
      const id = entry.shortcut;
      const accelerator = shortcutToElectron(id).replace(
        /numdec$/,
        "numdecimal",
      );
      try {
        parseAccelerator(accelerator);
      } catch (error) {
        this.logger.write(
          `error [linux-evdev-helper] Skipping "${id}": ${(error as Error).message}`,
        );
        continue;
      }
      hotkeys.push({ id, accelerator });
      this.linuxHelperActions.set(id, entry);
    }
    hotkeys.sort(
      (a, b) =>
        b.accelerator.split("+").length - a.accelerator.split("+").length,
    );
    const key = JSON.stringify(hotkeys);
    if (key === this.linuxHelperHotkeysKey) return;
    this.linuxHelperHotkeysKey = key;

    // Config can be sent repeatedly while the user authorizes startup.
    this.linuxHelperSync = this.linuxHelperSync
      .then(async () => {
        if (this.linuxHelperHotkeysKey !== key) return;
        if (this.linuxHelper) {
          await this.linuxHelper.setHotkeys(hotkeys);
          return;
        }
        if (!hotkeys.length) return;
        const helper = new LinuxEvdevHelper();
        helper.on("event", (event) => {
          this.handleLinuxHelperEvent(event);
        });
        this.logger.write(
          `info [linux-evdev-helper] starting ${hotkeys.length} hotkeys`,
        );
        await startLinuxHelper(helper, hotkeys);
        this.linuxHelper = helper;
      })
      .catch((error: Error) => {
        if (this.linuxHelperHotkeysKey === key)
          this.linuxHelperHotkeysKey = null;
        this.logger.write(`error [linux-evdev-helper] ${error.message}`);
      });
  }

  private handleLinuxHelperEvent(event: LinuxEvdevHelperEvent) {
    if (event.type === "hotkey") {
      const entry = this.linuxHelperActions.get(event.id);
      if (!entry) return;
      // A compositor can leave keyboard focus on the game even while
      // the overlay is visible. Always allow the toggle to close it.
      if (
        entry.action.type !== "toggle-overlay" &&
        (!this.poeWindow.isActive || this.overlay.isInteractable)
      )
        return;
      const key = event.accelerator.split("+").pop()!;
      if (
        this.lastLinuxKey?.key === key &&
        event.timestamp - this.lastLinuxKey.timestamp < 20
      )
        return;
      this.lastLinuxKey = { key, timestamp: event.timestamp };
      this.runAction(entry);
    } else if (event.type === "exit") {
      this.linuxHelper = undefined;
      this.lastLinuxKey = undefined;
      this.linuxHelperHotkeysKey = null;
    } else if (event.type === "error") {
      this.logger.write(`error [linux-evdev-helper] ${event.message}`);
    }
  }

  private runAction(entry: ShortcutAction) {
    if (this.logKeys) {
      this.logger.write(`debug [Shortcuts] Action type: ${entry.action.type}`);
    }
    if (entry.action.type === "toggle-overlay") {
      this.areaTracker.removeListeners();
      this.overlay.toggleActiveState();
    } else if (entry.action.type === "paste-in-chat") {
      typeInChat(entry.action.text, entry.action.send, this.clipboard);
    } else if (entry.action.type === "trigger-event") {
      this.server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::widget-action",
        payload: { target: entry.action.target },
      });
    } else if (entry.action.type === "stash-search") {
      stashSearch(entry.action.text, this.clipboard, this.overlay);
    } else if (entry.action.type === "copy-item") {
      const { action } = entry;
      const pressPosition = screen.getCursorScreenPoint();
      this.clipboard
        .readItemText()
        .then((clipboard) => {
          this.areaTracker.removeListeners();
          this.server.sendEventTo("last-active", {
            name: "MAIN->CLIENT::item-text",
            payload: {
              target: action.target,
              clipboard,
              position: pressPosition,
              focusOverlay: Boolean(action.focusOverlay),
            },
          });
          if (action.focusOverlay && this.overlay.wasUsedRecently) {
            this.overlay.assertOverlayActive({ force: true });
          }
        })
        .catch(() => {});
      pressKeysToCopyItemText(
        entry.keepModKeys
          ? entry.shortcut.split(" + ").filter((key) => isModKey(key))
          : undefined,
        this.gameConfig.showModsKey,
      );
    } else if (
      entry.action.type === "ocr-text" &&
      entry.action.target === "heist-gems"
    ) {
      if (process.platform !== "win32") return;
      const { action } = entry;
      const pressTime = Date.now();
      const imageData = this.poeWindow.screenshot();
      this.ocrWorker
        .findHeistGems({
          width: this.poeWindow.bounds.width,
          height: this.poeWindow.bounds.height,
          data: imageData,
        })
        .then((result) => {
          this.server.sendEventTo("last-active", {
            name: "MAIN->CLIENT::ocr-text",
            payload: {
              target: action.target,
              pressTime,
              ocrTime: result.elapsed,
              paragraphs: result.recognized.map((p) => p.text),
            },
          });
        })
        .catch(() => {});
    }
  }
}

function getLinuxEvdevHelperPath(): string | undefined {
  if (!app.isPackaged) return undefined;

  return path.join(
    process.resourcesPath,
    "app.asar.unpacked",
    "node_modules",
    "linux-evdev-wayland-helper",
    "native",
    "linux-evdev-helper",
    "linux-evdev-helper",
  );
}

async function startLinuxHelper(
  helper: LinuxEvdevHelper,
  hotkeys: LinuxEvdevHotkey[],
) {
  let helperPath = getLinuxEvdevHelperPath();
  let stage: string | undefined;
  try {
    // AppImage's FUSE mount is private to the user. Stage a separate copy
    // for this launch only and discard it as soon as the helper is ready.
    if (helperPath && process.env.APPIMAGE) {
      stage = await fs.mkdtemp(path.join(os.tmpdir(), "ee2-"));
      const dest = path.join(stage, "linux-evdev-helper");
      await fs.copyFile(helperPath, dest);
      await fs.chmod(dest, 0o700);
      helperPath = dest;
    }
    await helper.start({
      helperPath,
      hotkeys,
      allDevices: true,
      elevation: "pkexec",
      enableUinput: false,
      parentPid: process.pid,
    });
  } finally {
    if (stage) await fs.rm(stage, { recursive: true, force: true });
  }
}

function pressKeysToCopyItemText(
  pressedModKeys: string[] = [],
  showModsKey: string,
) {
  showModsKey = "Ctrl";

  let keys = mergeTwoHotkeys("Ctrl + C", showModsKey).split(" + ");
  keys = keys.filter((key) => key !== "C");
  if (process.platform !== "darwin") {
    // On non-Mac platforms, don't toggle keys that are already being pressed.
    //
    // For unknown reasons, we need to toggle pressed keys on Mac for advanced
    // mod descriptions to be copied. You can test this by setting the shortcut
    // to "Alt + any letter". They'll work with this line, but not if it's
    // commented out.
    keys = keys.filter((key) => !pressedModKeys.includes(key));
  }

  for (const key of keys) {
    uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "down");
  }

  // finally press `C` to copy text
  uIOhook.keyTap(UiohookKey.C);

  // Timeout to enforce release of keys
  // Game was dropping the release inputs for some reason
  setTimeout(() => {
    keys.reverse();
    for (const key of keys) {
      uIOhook.keyToggle(UiohookKey[key as UiohookKeyT], "up");
    }
  }, 10);
}

function isStashArea(mouse: UiohookWheelEvent, poeWindow: GameWindow): boolean {
  if (
    !poeWindow.bounds ||
    mouse.x > poeWindow.bounds.x + poeWindow.uiSidebarWidth
  )
    return false;

  return (
    mouse.y > poeWindow.bounds.y + (poeWindow.bounds.height * 154) / 1600 &&
    mouse.y < poeWindow.bounds.y + (poeWindow.bounds.height * 1192) / 1600
  );
}

function eventToString(e: {
  keycode: number;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}) {
  const { ctrlKey, shiftKey, altKey } = e;

  let code = UiohookToName[e.keycode];
  if (!code) return "not_supported_key";

  if (code === "Shift" || code === "Alt" || code === "Ctrl") return code;

  if (ctrlKey && shiftKey && altKey) code = `Ctrl + Shift + Alt + ${code}`;
  else if (shiftKey && altKey) code = `Shift + Alt + ${code}`;
  else if (ctrlKey && shiftKey) code = `Ctrl + Shift + ${code}`;
  else if (ctrlKey && altKey) code = `Ctrl + Alt + ${code}`;
  else if (altKey) code = `Alt + ${code}`;
  else if (ctrlKey) code = `Ctrl + ${code}`;
  else if (shiftKey) code = `Shift + ${code}`;

  return code;
}

function shortcutToElectron(shortcut: string) {
  return shortcut
    .split(" + ")
    .map((k) => KeyToElectron[k as keyof typeof KeyToElectron])
    .join("+");
}
