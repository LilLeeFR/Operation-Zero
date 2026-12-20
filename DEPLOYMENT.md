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
- GitHub commit: `068619c7a99a22610b20b6cf2f060b0c8ca2b6f5`.
- Cloudflare GitHub Build: `9a4dd0fe-660d-4e60-b411-ca7ddf9562f0` — outcome `success`; trigger metadata identifies repository `LilLeeFR/Operation-Zero`, branch `main`, and the exact commit SHA above.
- Latest Worker deployment: `e76f808c-7e0b-47e5-b2e0-a1493f36cc13`.
- Active Worker version: `926` (`2a04adfb-6515-4f93-ba02-83fe02452b04`) — **100% traffic**.
- Browser QA: [run 50668514503](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50668514503) passed **53 local** and **52 live Worker** checks; all nine planned modes launched, paused, resumed and exited.
- Release evidence audit passed for **225 tracked source files**; artifact [17382294159](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50668514503/artifacts/17382294159).
- Build logs confirm that the deployment uploaded the updated `weapon-viewmodel.js` and `tests/weapon-viewmodel.test.js` assets.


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
