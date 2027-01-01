import { app, session } from "electron";
import type { Session } from "electron";
import { buildProxyRules, validateProxyConfig } from "../../ipc/proxy";
import type { ProxyConfig } from "../../ipc/types";
import type { Logger } from "./RemoteLogger";

export interface ProxyCredentials {
  username: string;
  password: string;
}

export class NetworkProxy {
  private credentials: ProxyCredentials | null = null;
  private customProxyApplied = false;
  private lastProcessedKey: string | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private logger: Logger) {
    app.on("login", (event, _webContents, _details, authInfo, callback) => {
      if (!authInfo.isProxy) return;
      if (!this.credentials) return;
      event.preventDefault();
      callback(this.credentials.username, this.credentials.password);
    });
  }

  getCredentials(): ProxyCredentials | null {
    return this.credentials;
  }

  async apply(config: ProxyConfig | undefined): Promise<void> {
    this.queue = this.queue
      .then(async () => {
        await this.applyNow(config);
      })
      .catch((error: unknown) => {
        this.lastProcessedKey = null;
        this.logger.write(
          `error [proxy] failed to apply upstream proxy: ${(error as Error).message}`,
        );
      });
    await this.queue;
  }

  private async applyNow(config: ProxyConfig | undefined): Promise<void> {
    if (!config?.enabled) {
      const key = "disabled";
      if (key === this.lastProcessedKey) return;
      this.credentials = null;
      if (this.customProxyApplied) {
        await this.applyToSessions(async (ses) => {
          await ses.setProxy({ mode: "system" });
        });
        await this.closeConnections();
        this.customProxyApplied = false;
        this.logger.write(
          "info [proxy] upstream proxy disabled, using system network settings",
        );
      }
      this.lastProcessedKey = key;
      return;
    }

    const signature = [
      config.protocol,
      config.host.trim(),
      config.port,
      config.username,
      config.password,
    ].join("\u0000");
    if (signature === this.lastProcessedKey) return;

    const invalid = validateProxyConfig(config);
    if (invalid) {
      this.lastProcessedKey = `invalid:${signature}`;
      this.credentials = null;
      await this.resetToSystem();
      this.logger.write(
        `error [proxy] invalid upstream proxy settings (${invalid}), using system network settings`,
      );
      return;
    }

    const credentials = config.username
      ? { username: config.username, password: config.password }
      : null;

    const proxyRules = buildProxyRules(config);
    await this.applyToSessions(async (ses) => {
      await ses.setProxy({
        mode: "fixed_servers",
        proxyRules,
        proxyBypassRules: "<local>",
      });
    });
    this.credentials = credentials;
    this.customProxyApplied = true;
    this.lastProcessedKey = signature;
    await this.closeConnections();
    this.logger.write(
      `info [proxy] using ${config.protocol.toUpperCase()} proxy ${config.host.trim()}:${config.port}${credentials ? " with authentication" : ""}`,
    );
  }

  private async resetToSystem(): Promise<void> {
    if (!this.customProxyApplied) return;
    await this.applyToSessions(async (ses) => {
      await ses.setProxy({ mode: "system" });
    });
    await this.closeConnections();
    this.customProxyApplied = false;
  }

  private getSessions(): Session[] {
    return [
      session.defaultSession,
      // electron-updater uses its own session partition
      session.fromPartition("electron-updater", { cache: false }),
    ];
  }

  private async applyToSessions(
    apply: (ses: Session) => Promise<void>,
  ): Promise<void> {
    for (const ses of this.getSessions()) {
      await apply(ses);
    }
  }

  private async closeConnections(): Promise<void> {
    for (const ses of this.getSessions()) {
      await ses.closeAllConnections();
    }
  }
}
