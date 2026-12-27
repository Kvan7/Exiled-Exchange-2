import path from "path";
import { BrowserWindow, dialog, shell, Menu, screen } from "electron";
import {
  OverlayController,
  OVERLAY_WINDOW_OPTS,
} from "electron-overlay-window";
import type { ServerEvents } from "../server";
import type { Logger } from "../RemoteLogger";
import { isWayland } from "./wayland";
import type { GameWindow } from "./GameWindow";

export class OverlayWindow {
  public isInteractable = false;
  public wasUsedRecently = true;
  private window?: BrowserWindow;
  private overlayKey: string = "Shift + Space";
  private isOverlayKeyUsed = false;
  private lastToggleAt = 0;
  private shouldShowOverlay = true;
  private hideOverlayOnBlur = false;

  constructor(
    private server: ServerEvents,
    private logger: Logger,
    private poeWindow: GameWindow,
  ) {
    this.server.onEventAnyClient(
      "OVERLAY->MAIN::focus-game",
      this.assertGameActive,
    );
    this.poeWindow.on("active-change", this.handlePoeWindowActiveChange);
    this.poeWindow.onAttach(this.handleOverlayAttached);

    this.server.onEventAnyClient("CLIENT->MAIN::used-recently", (e) => {
      this.wasUsedRecently = e.isOverlay;
    });

    if (process.argv.includes("--no-overlay")) return;

    this.server.onEventAnyClient("OVERLAY->MAIN::render-state", (e) => {
      this.shouldShowOverlay = e.shouldShow;
      this.syncWindowVisibility();
    });

    const waylandBounds = isWayland()
      ? screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds
      : undefined;
    this.window = new BrowserWindow({
      icon: path.join(__dirname, process.env.STATIC!, "icon.png"),
      ...(waylandBounds
        ? {
            ...waylandBounds,
            frame: false,
            show: false,
            transparent: true,
            resizable: false,
            fullscreenable: true,
            skipTaskbar: true,
            hasShadow: false,
            alwaysOnTop: true,
            focusable: true,
            backgroundColor: "#00000000",
          }
        : { ...OVERLAY_WINDOW_OPTS, width: 800, height: 600 }),
      webPreferences: {
        allowRunningInsecureContent: false,
        webviewTag: true,
        spellcheck: false,
      },
    });

    if (waylandBounds) {
      this.window.setVisibleOnAllWorkspaces(true);
      this.window.on("blur", this.assertGameActive);
    }

    this.window.setMenu(
      Menu.buildFromTemplate([
        { role: "editMenu" },
        { role: "reload" },
        { role: "toggleDevTools" },
      ]),
    );

    this.window.webContents.on("before-input-event", this.handleExtraCommands);
    this.window.webContents.on(
      "did-attach-webview",
      (_, webviewWebContents) => {
        webviewWebContents.on("before-input-event", this.handleExtraCommands);
      },
    );

    this.window.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url);
      return { action: "deny" };
    });
  }

  loadAppPage(port: number) {
    const url =
      process.env.VITE_DEV_SERVER_URL || `http://localhost:${port}/index.html`;

    if (!this.window) {
      shell.openExternal(url);
      return;
    }

    if (process.env.VITE_DEV_SERVER_URL) {
      this.window.loadURL(url);
      this.window.webContents.openDevTools({ mode: "detach", activate: false });
    } else {
      this.window.loadURL(url);
    }
  }

  // A quick price check starts out as a preview. The area tracker promotes
  // it to an interactive overlay only when the cursor enters the widget.
  showWaylandPreview() {
    if (!isWayland() || !this.window || this.isInteractable) return;
    this.showWaylandWindow();
    this.emitFocusChange();
  }

  private showWaylandWindow() {
    if (!this.window || this.window.isVisible()) return;
    const display = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint(),
    );
    this.window.setBounds(display.bounds);
    if (this.window.isMinimized()) this.window.restore();
    // Avoid a second activation request that fights the game's focus.
    this.window.show();
  }

  assertOverlayActive = (opts: { force?: boolean } = {}) => {
    if (this.isInteractable) return;
    if (isWayland()) {
      // A stale mouse event after close must not reopen a dismissed preview.
      if (!this.window || (!opts.force && !this.window.isVisible())) return;
      this.isInteractable = true;
      this.showWaylandWindow();
      this.emitFocusChange();
      return;
    }
    this.isInteractable = true;
    this.onOverlayActive();
    OverlayController.activateOverlay();
    this.poeWindow.isActive = false;
  };

  assertGameActive = () => {
    if (isWayland()) {
      if (!this.isInteractable && !this.window?.isVisible()) return;
      this.isInteractable = false;
      this.window?.hide();
      this.server.sendEventTo("broadcast", {
        name: "MAIN->OVERLAY::hide-exclusive-widget",
        payload: undefined,
      });
      this.emitFocusChange();
      return;
    }
    if (this.isInteractable) {
      this.isInteractable = false;
      OverlayController.focusTarget();
      this.poeWindow.isActive = true;

      this.onGameActive();
    }
  };

  toggleActiveState = () => {
    if (isWayland()) {
      // The focused window and evdev can both receive the same key press.
      const now = Date.now();
      if (now - this.lastToggleAt < 250) return;
      this.lastToggleAt = now;
    }
    this.isOverlayKeyUsed = true;
    if (this.isInteractable || (isWayland() && this.window?.isVisible())) {
      this.assertGameActive();
    } else {
      this.assertOverlayActive({ force: true });
    }
  };

  suppressNextDeactivate() {
    if (isWayland() && this.isInteractable) this.window?.show();
  }

  updateOpts(
    overlayKey: string,
    windowTitle: string,
    hideOverlayOnBlur: boolean,
  ) {
    this.overlayKey = overlayKey;
    this.poeWindow.attach(this.window, windowTitle);
    this.hideOverlayOnBlur = !isWayland() && hideOverlayOnBlur;
  }

  private handleExtraCommands = (
    event: Electron.Event,
    input: Electron.Input,
  ) => {
    if (input.type !== "keyDown") return;

    let { code, control: ctrlKey, shift: shiftKey, alt: altKey } = input;

    if (code.startsWith("Key")) {
      code = code.slice("Key".length);
    } else if (code.startsWith("Digit")) {
      code = code.slice("Digit".length);
    }

    if (shiftKey && altKey) code = `Shift + Alt + ${code}`;
    else if (ctrlKey && shiftKey) code = `Ctrl + Shift + ${code}`;
    else if (ctrlKey && altKey) code = `Ctrl + Alt + ${code}`;
    else if (altKey) code = `Alt + ${code}`;
    else if (ctrlKey) code = `Ctrl + ${code}`;
    else if (shiftKey) code = `Shift + ${code}`;

    switch (code) {
      case "Escape":
      case "Ctrl + W": {
        event.preventDefault();
        process.nextTick(this.assertGameActive);
        break;
      }
      case this.overlayKey: {
        event.preventDefault();
        if (input.isAutoRepeat) return;
        process.nextTick(this.toggleActiveState);
        break;
      }
    }
  };

  private handleOverlayAttached = (hasAccess?: boolean) => {
    if (hasAccess === false) {
      this.logger.write(
        "error [Overlay] PoE2 is running with administrator rights",
      );

      dialog.showErrorBox(
        "PoE2 window - No access",
        // ----------------------
        "Path of Exile 2 is running with administrator rights.\n" +
          "\n" +
          "You need to restart Exiled Exchange 2 with administrator rights.",
      );
    } else {
      this.server.sendEventTo("broadcast", {
        name: "MAIN->OVERLAY::overlay-attached",
        payload: undefined,
      });
    }
    this.syncWindowVisibility();
  };

  private handlePoeWindowActiveChange = (isActive: boolean) => {
    if (isWayland() && this.window?.isVisible()) return;
    if (isActive && this.isInteractable) {
      this.isInteractable = false;
    }
    this.emitFocusChange();
  };

  private emitFocusChange() {
    this.server.sendEventTo("broadcast", {
      name: "MAIN->OVERLAY::focus-change",
      payload: {
        game: this.poeWindow.isActive && !this.isInteractable,
        overlay: this.isInteractable,
        usingHotkey: this.isOverlayKeyUsed,
        isWayland: isWayland(),
      },
    });
    this.isOverlayKeyUsed = false;
    this.syncWindowVisibility();
  }

  private syncWindowVisibility() {
    if (!this.window || !this.hideOverlayOnBlur) return;

    if (
      this.isInteractable ||
      (this.shouldShowOverlay && this.poeWindow.isActive)
    ) {
      this.showOverlay();
    } else if (this.window.isVisible()) {
      this.window.hide();
    }
  }

  private showOverlay() {
    if (!this.window || this.window.isVisible() || !this.hideOverlayOnBlur)
      return;

    this.window.showInactive();
    this.window.setAlwaysOnTop(true, "screen-saver");
  }

  private onGameActive() {
    this.syncWindowVisibility();
  }

  private onOverlayActive() {
    this.showOverlay();
  }
}
