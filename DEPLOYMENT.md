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
- GitHub commit: `53787e4423ff82213234f34b9cf179a4f80557e8`.
- Cloudflare GitHub Build: `cf746459-461e-4d64-8def-9aa6f565fe62` — outcome `success`; trigger metadata identifies repository `LilLeeFR/Operation-Zero`, branch `main`, and the exact commit SHA above.
- Latest Worker deployment: `719eef74-9309-4194-a997-628704a2dda0`.
- Active Worker version: `930` (`07ada946-2984-4907-b2dc-ac627c51f6fd`) — **100% traffic**.
- Browser QA: [run 50670417265](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50670417265) passed **53 local** and **52 live Worker** checks; all nine planned modes launched, paused, resumed and exited.
- Release evidence audit passed for **226 tracked source files**; artifact [17384101587](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50670417265/artifacts/17384101587).
- Build logs confirm that the deployment uploaded the updated `operator-system.js`, `weapon-viewmodel.js`, `range.js`, `checkpoint.js` and regression-test assets.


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
