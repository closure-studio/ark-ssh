import type { ExecuteSshCommandRequest } from "./ssh-commands";

export interface NormalizedSshCommandRequest {
  hostname: string;
  port: number;
  username: string;
  password: string;
  command: string;
  timeoutMs: number;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TIMEOUT_MS = 600_000;

export function validateSshCommandRequest(input: ExecuteSshCommandRequest): NormalizedSshCommandRequest {
  if (!input || typeof input !== "object") throw new Error("request_invalid");

  const hostname = requiredTrimmed(input.hostname, "hostname", 253);
  const username = requiredTrimmed(input.username, "username", 256);
  const command = requiredTrimmed(input.command, "command", 65_536);

  if (typeof input.password !== "string" || input.password.length === 0 || input.password.length > 4_096) {
    throw new Error("password_invalid");
  }
  if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65_535) {
    throw new Error("port_invalid");
  }

  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error("timeout_invalid");
  }

  return { hostname, port: input.port, username, password: input.password, command, timeoutMs };
}

function requiredTrimmed(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") throw new Error(`${field}_invalid`);
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) throw new Error(`${field}_invalid`);
  return normalized;
}
