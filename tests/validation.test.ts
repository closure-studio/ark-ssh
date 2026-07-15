import { describe, expect, it } from "vitest";
import { validateSshCommandRequest } from "../src/validation";

describe("validateSshCommandRequest", () => {
  it("normalizes a valid request", () => {
    expect(
      validateSshCommandRequest({
        hostname: " 203.0.113.8 ",
        port: 22,
        username: " root ",
        password: "secret",
        command: " echo ok "
      })
    ).toEqual({
      hostname: "203.0.113.8",
      port: 22,
      username: "root",
      password: "secret",
      command: "echo ok",
      timeoutMs: 60_000
    });
  });

  it.each([
    [{ hostname: "", port: 22, username: "root", password: "x", command: "id" }, "hostname_invalid"],
    [{ hostname: "host", port: 0, username: "root", password: "x", command: "id" }, "port_invalid"],
    [{ hostname: "host", port: 22, username: "root", password: "", command: "id" }, "password_invalid"],
    [{ hostname: "host", port: 22, username: "root", password: "x", command: "", timeoutMs: 1 }, "command_invalid"],
    [{ hostname: "host", port: 22, username: "root", password: "x", command: "id", timeoutMs: 600_001 }, "timeout_invalid"]
  ])("rejects invalid input", (input, message) => {
    expect(() => validateSshCommandRequest(input)).toThrow(message);
  });
});
