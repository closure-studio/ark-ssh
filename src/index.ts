import { WorkerEntrypoint } from "cloudflare:workers";
import type { ExecuteHostCommandResult, ExecuteSshCommandRequest } from "./ssh-commands";
import { executeSshCommand } from "./ssh-command";
import { validateSshCommandRequest } from "./validation";

type Env = Record<string, never>;

export class ArkSshRpc extends WorkerEntrypoint<Env> {
  async executeCommand(request: ExecuteSshCommandRequest): Promise<ExecuteHostCommandResult> {
    const input = validateSshCommandRequest(request);
    return executeSshCommand({
      ip: input.hostname,
      port: input.port,
      username: input.username,
      password: input.password,
      command: input.command,
      timeoutMs: input.timeoutMs
    });
  }
}

export default {
  fetch(): Response {
    return new Response("Not found", { status: 404 });
  }
} satisfies ExportedHandler<Env>;
