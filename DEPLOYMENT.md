# Deployment

## Production target
- Worker: `operation-zero`
- Public URL: https://operation-zero.copsshow209.workers.dev
- Source repository: https://github.com/LilLeeFR/Operation-Zero
- Source branch: `main`
- Hosting: Cloudflare Workers static asset serving.
- Build configuration: no separate build command; deploy command is `npx wrangler deploy`; root directory is `/`.
- Automatic builds: enabled for pushes to `main`; preview builds are enabled.

## Latest verified deployment
- GitHub commit: `18ce2f4288f4ffa8e5b25a5052a193e45bf37abc`
- Cloudflare build: `37803987-28ba-4c16-88c6-24274a12a1c8` — outcome `success`.
- Latest Worker deployment: `547f9104-ae4c-4964-9985-7ffab42e2736`.
- Active version: `bf31e423-7f8c-4f3a-8047-bf7867d88a0f` — 100% traffic.
- Live browser QA: [run 50664522128](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522128) passed 36 checks.
- GitHub build metadata identifies the repository, branch and commit hash. This is the current source-to-build provenance evidence.

## Architecture and resource policy
The current game is a solo-player static browser application with AI opponents. No D1 database, R2 bucket, Durable Object or multiplayer service is currently required by the implemented architecture. Do not provision backend services without a concrete feature requirement. Browser-local save data remains on the player's device.

## Deployment procedure
1. Inspect current source and Worker build configuration.
2. Run syntax and automated tests.
3. Run local and live browser QA.
4. Commit and push verified source to `main`.
5. Confirm the Cloudflare GitHub build reports success for that exact commit.
6. Confirm the new Worker deployment and 100% traffic version.
7. Re-run live browser QA and inspect runtime errors.

Never commit credentials, build tokens or secret values. No final public release has been created.
