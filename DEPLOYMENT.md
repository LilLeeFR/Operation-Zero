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
- GitHub commit: `e204c53430fd8cf654278c13e12cfa8abbbc642a`.
- Cloudflare GitHub Build: `7a938008-890f-4f90-9f5a-538dd2f6ddee` — outcome `success`; trigger metadata identifies repository `LilLeeFR/Operation-Zero`, branch `main`, and the exact commit SHA above.
- Latest Worker deployment: `d6628ddc-c6c9-46c8-bc1a-8816f16308f1`.
- Active Worker version: `932` (`900ebc18-8adb-4d5c-ba58-d98682d75a08`) — **100% traffic**.
- Browser QA: [run 50672624108](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50672624108) passed **53 local** and **52 live Worker** checks; all nine planned modes launched, paused, resumed and exited.
- Release evidence audit passed for **226 tracked source files**; artifact [17385012317](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50672624108/artifacts/17385012317).
- Build logs confirm that the deployment uploaded the updated `visual-system.js`, `character-animation.js`, `range.js`, and regression-test assets.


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
