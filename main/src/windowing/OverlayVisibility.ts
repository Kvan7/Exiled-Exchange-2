import { uIOhook, UiohookKey } from "uiohook-napi";
import type { ServerEvents } from "../server";
import type { GameConfig } from "../host-files/GameConfig";
import type { OverlayWindow } from "./OverlayWindow";
import type { Logger } from "../RemoteLogger";

export class OverlayVisibility {
  private timerId: NodeJS.Timeout | undefined;
  private isOverlayVisible = true;

  constructor(
    private server: ServerEvents,
    private overlay: OverlayWindow,
    private gameConfig: GameConfig,
    private logger: Logger,
  ) {
    uIOhook.on("keydown", (e) => {
      try {
        if (
          e.altKey &&
          !e.shiftKey &&
          !e.ctrlKey &&
          e.keycode === UiohookKey.Alt
        ) {
          this.makeInvisible();
        } else {
          this.makeVisible();
        }
      } catch (error) {
        this.logger.write(
          `error [OverlayVisibility] ${(error as Error).stack}`,
        );
      }
    });

    uIOhook.on("keyup", (e) => {
      try {
        if (!e.altKey) {
          this.makeVisible();
        }
      } catch (error) {
        this.logger.write(
          `error [OverlayVisibility] ${(error as Error).stack}`,
        );
      }
    });

    uIOhook.on("mousemove", (e) => {
      try {
        if (!e.altKey) {
          this.makeVisible();
        }
      } catch (error) {
        this.logger.write(
          `error [OverlayVisibility] ${(error as Error).stack}`,
        );
      }
    });
  }

  private makeVisible() {
    if (this.isOverlayVisible && this.timerId === undefined) return;

    if (this.timerId !== undefined) {
      clearTimeout(this.timerId);
      this.timerId = undefined;
    } else {
      this.isOverlayVisible = true;
      this.server.sendEventTo("broadcast", {
        name: "MAIN->OVERLAY::visibility",
        payload: { isVisible: this.isOverlayVisible },
      });
    }
  }

  private makeInvisible() {
    if (!this.isOverlayVisible || this.timerId !== undefined) return;

    this.timerId = setTimeout(
      () => {
        this.timerId = undefined;
        this.isOverlayVisible = false;
        this.server.sendEventTo("broadcast", {
          name: "MAIN->OVERLAY::visibility",
          payload: { isVisible: this.isOverlayVisible },
        });
      },
      this.overlay.isInteractable ? 85 : 275,
    );
  }
}
