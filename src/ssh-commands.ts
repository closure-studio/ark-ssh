export interface ExecuteSshCommandRequest {
  hostname: string;
  port: number;
  username: string;
  password: string;
  command: string;
  timeoutMs?: number;
}

export interface ExecuteHostCommandResult {
  connected: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  success: boolean;
  timedOut: boolean;
}
