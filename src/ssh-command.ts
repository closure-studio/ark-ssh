import { connect } from "cloudflare:sockets";
import { Duplex } from "node:stream";
import type ClientConstructor from "ssh2/lib/client.js";
import type { ExecuteHostCommandResult } from "./ssh-commands";

export type SshClientConstructor = typeof ClientConstructor;

export interface SshCommandRequest {
  ip: string;
  port: number;
  username: string;
  password: string;
  command: string;
  timeoutMs: number;
}

interface SshCommandDependencies {
  loadClient?: () => Promise<SshClientConstructor>;
  createSocket?: (host: string, port: number) => Duplex;
}

class WorkerSocketDuplex extends Duplex {
  readonly connecting = false;

  private readonly socketReadable: ReadableStream<Uint8Array>;
  private readonly writer: WritableStreamDefaultWriter<Uint8Array>;
  private readClosed: Promise<void> | undefined;

  constructor(host: string, port: number) {
    super();

    const socket = connect({ hostname: host, port });
    this.socketReadable = socket.readable;
    this.writer = socket.writable.getWriter();

    queueMicrotask(() => {
      this.emit("connect");
      this.emit("ready");
    });
  }

  setMaxListeners(): this {
    return this;
  }

  setTimeout(): this {
    return this;
  }

  _read(): void {
    this.readClosed ??= this.readFrom(this.socketReadable);
  }

  _write(chunk: Buffer | string, encoding: BufferEncoding, callback: (error?: Error | null) => void): void {
    const data = typeof chunk === "string" ? Buffer.from(chunk, encoding) : chunk;

    this.writer
      .write(data)
      .then(() => callback())
      .catch((error: unknown) => callback(toError(error)));
  }

  _final(callback: (error?: Error | null) => void): void {
    this.writer
      .close()
      .then(() => callback())
      .catch((error: unknown) => callback(toError(error)));
  }

  _destroy(error: Error | null, callback: (error?: Error | null) => void): void {
    this.writer
      .abort(error ?? undefined)
      .catch(() => undefined)
      .finally(() => {
        (this.readClosed ?? Promise.resolve())
          .catch(() => undefined)
          .finally(() => callback(error));
      });
  }

  private async readFrom(readable: ReadableStream<Uint8Array>): Promise<void> {
    const reader = readable.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          this.push(null);
          return;
        }
        this.push(Buffer.from(value));
      }
    } catch (error) {
      this.destroy(toError(error));
    } finally {
      reader.releaseLock();
    }
  }
}

export async function executeSshCommand(
  request: SshCommandRequest,
  dependencies: SshCommandDependencies = {}
): Promise<ExecuteHostCommandResult> {
  const loadClient = dependencies.loadClient ?? loadSshClient;
  const createSocket = dependencies.createSocket ?? ((host: string, port: number) => new WorkerSocketDuplex(host, port));
  const Client = await loadClient();

  return new Promise((resolve, reject) => {
    const client = new Client();
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const stdout = () => Buffer.concat(stdoutChunks).toString("utf8");
    const stderr = () => Buffer.concat(stderrChunks).toString("utf8");

    const finish = (result: ExecuteHostCommandResult) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      client.end();
      resolve(result);
    };

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      client.end();
      reject(toError(error));
    };

    client
      .once("ready", () => {
        client.exec(request.command, (error, stream) => {
          if (error) {
            fail(error);
            return;
          }

          timeout = setTimeout(() => {
            finish({
              connected: true,
              stdout: stdout(),
              stderr: stderr(),
              exitCode: null,
              signal: null,
              success: false,
              timedOut: true
            });
          }, request.timeoutMs);

          stream
            .on("close", (code: number | null | undefined, signal: string | null | undefined) => {
              const exitCode = typeof code === "number" ? code : null;
              finish({
                connected: true,
                stdout: stdout(),
                stderr: stderr(),
                exitCode,
                signal: typeof signal === "string" ? signal : null,
                success: exitCode === 0,
                timedOut: false
              });
            })
            .on("data", (chunk: Buffer) => stdoutChunks.push(chunk));

          stream.stderr.on("data", (chunk: Buffer) => stderrChunks.push(chunk));
        });
      })
      .once("error", fail)
      .connect({
        sock: createSocket(request.ip, request.port),
        username: request.username,
        password: request.password,
        algorithms: {
          cipher: ["aes128-ctr", "aes192-ctr", "aes256-ctr"],
          compress: ["none"]
        },
        readyTimeout: 20_000
      });
  });
}

async function loadSshClient(): Promise<SshClientConstructor> {
  const module = await import("ssh2/lib/client.js");
  return module.default;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
