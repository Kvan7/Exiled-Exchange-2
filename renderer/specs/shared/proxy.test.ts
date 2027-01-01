import { describe, expect, it } from "vitest";
import {
  buildProxyRules,
  defaultProxyConfig,
  validateProxyConfig,
} from "@ipc/proxy";

describe("upstream proxy config", () => {
  it("has empty host and port by default", () => {
    const defaults = defaultProxyConfig();
    expect(defaults.host).toBe("");
    expect(defaults.port).toBeNull();
    expect(validateProxyConfig({ ...defaults, enabled: true })).toBe(
      "host_missing",
    );
  });

  it("validates host, port and protocol", () => {
    const base = { ...defaultProxyConfig(), enabled: true };

    expect(
      validateProxyConfig({ ...base, host: "proxy.example.com", port: 8443 }),
    ).toBeNull();
    expect(
      validateProxyConfig({ ...base, host: "127.0.0.1", port: 1080 }),
    ).toBeNull();
    expect(
      validateProxyConfig({ ...base, host: "::1", port: 1080 }),
    ).toBeNull();
    expect(
      validateProxyConfig({ ...base, host: "[2001:db8::1]", port: 1080 }),
    ).toBeNull();

    expect(validateProxyConfig({ ...base, host: "   ", port: 8080 })).toBe(
      "host_missing",
    );
    expect(
      validateProxyConfig({
        ...base,
        host: "https://proxy.example.com",
        port: 8080,
      }),
    ).toBe("host_invalid");
    expect(
      validateProxyConfig({
        ...base,
        host: "proxy.example.com:8080",
        port: 8080,
      }),
    ).toBe("host_invalid");
    expect(
      validateProxyConfig({
        ...base,
        host: "proxy.example.com/path",
        port: 8080,
      }),
    ).toBe("host_invalid");
    expect(validateProxyConfig({ ...base, host: "", port: 0 })).toBe(
      "host_missing",
    );
    expect(
      validateProxyConfig({ ...base, host: "proxy.example.com", port: 0 }),
    ).toBe("port_invalid");
    expect(
      validateProxyConfig({ ...base, host: "proxy.example.com", port: 65536 }),
    ).toBe("port_invalid");
    expect(
      validateProxyConfig({ ...base, host: "proxy.example.com", port: 1.5 }),
    ).toBe("port_invalid");
    expect(
      validateProxyConfig({
        ...base,
        protocol: "http" as unknown as "https",
        host: "proxy.example.com",
        port: 8080,
      }),
    ).toBe("invalid_protocol");
  });

  it("requires a port to build proxy rules", () => {
    expect(() => buildProxyRules(defaultProxyConfig())).toThrow();
  });

  it("builds Chromium proxy rules", () => {
    expect(
      buildProxyRules({
        ...defaultProxyConfig(),
        protocol: "https",
        host: " proxy.example.com ",
        port: 8443,
      }),
    ).toBe("https://proxy.example.com:8443");
    expect(
      buildProxyRules({
        ...defaultProxyConfig(),
        protocol: "socks5",
        host: "127.0.0.1",
        port: 1080,
      }),
    ).toBe("socks5://127.0.0.1:1080");
    expect(
      buildProxyRules({
        ...defaultProxyConfig(),
        protocol: "socks5",
        host: "::1",
        port: 1080,
      }),
    ).toBe("socks5://[::1]:1080");
  });
});
