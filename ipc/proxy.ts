import type { ProxyConfig } from "./types";

export function defaultProxyConfig(): ProxyConfig {
  return {
    enabled: false,
    protocol: "https",
    host: "",
    port: null,
    username: "",
    password: "",
  };
}

export type ProxyConfigError =
  "invalid_protocol" | "host_missing" | "host_invalid" | "port_invalid";

export function validateProxyConfig(
  config: ProxyConfig,
): ProxyConfigError | null {
  if (config.protocol !== "https" && config.protocol !== "socks5") {
    return "invalid_protocol";
  }

  const host = config.host.trim();
  if (!host) return "host_missing";
  if (host.includes("://") || /[\s/?#@\\]/.test(host)) return "host_invalid";

  if (host.startsWith("[") || host.endsWith("]")) {
    if (!host.startsWith("[") || !host.endsWith("]")) return "host_invalid";
    if (!isIpv6Literal(host.slice(1, -1))) return "host_invalid";
  } else if (host.includes(":")) {
    // Accept a bare IPv6 address, but reject "host:port" since the port
    // has its own separate field.
    if (!isIpv6Literal(host)) return "host_invalid";
  } else if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?$/.test(host)) {
    return "host_invalid";
  }

  if (
    typeof config.port !== "number" ||
    !Number.isInteger(config.port) ||
    config.port < 1 ||
    config.port > 65535
  ) {
    return "port_invalid";
  }

  return null;
}

export function buildProxyRules(config: ProxyConfig): string {
  if (config.port === null) {
    throw new Error("Proxy port is required");
  }
  const host = config.host.trim();
  const formattedHost =
    host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
  return `${config.protocol}://${formattedHost}:${config.port}`;
}

function isIpv6Literal(host: string): boolean {
  return host.includes(":") && /^[0-9a-fA-F:.]+$/.test(host);
}
