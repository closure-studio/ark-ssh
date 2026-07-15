# ark-ssh

Private, stateless SSH execution Worker. It has no D1 binding, secrets, static
assets, `workers.dev` endpoint, or public route. `ark-control-api` calls the
named `ArkSshRpc` entrypoint through a Service Binding and supplies temporary
connection credentials for each command.

```sh
npm install
npm test
npm run typecheck
npm run build
npm run deploy
```

The project keeps the `ssh2` compatibility patch and Worker-specific Node.js
shims isolated from the main API Worker.
