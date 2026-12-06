# Open-source screen recorder: record your screen, camera and voice in the browser and share a link

A self-hosted Loom alternative you can run in one command and change in plain words with your AI agent —
for walkthroughs, bug reports, async updates to your team and short video replies to clients.

**Run it:**

```bash
npm install && npm run dev
```

Open http://localhost:3000. No account, no keys, no database to set up — recordings and the built-in database live
in `.data/`. With Docker and Postgres instead: `docker compose up`.

**Put it online:**

```bash
npx -y apiway deploy
```

Publish anywhere. Easiest: the command above — hosting, a database, video storage and an address in a minute, free to
start. No account yet: `npx -y apiway deploy --anonymous`.

## What is inside

- **Record** — screen + camera, screen only or camera only; microphone and the shared tab's sound mixed into one
  track; a 3-2-1 countdown; up to 5 minutes; the browser's own «Stop sharing» ends it too.
- **Camera bubble** — your camera floats in a round always-on-top window (Chrome) or a picture-in-picture window,
  so it is in the video when you share your entire screen.
- **Share by link** — every recording gets a page at `/public/v/<id>`: the video, its title, a download button.
  Not indexed by search engines; the id is 12 random characters.
- **My recordings** — every video as a card with views, «Copy link», rename and delete.
- MP4 where the browser can record it (Chrome 126+, Safari), WebM elsewhere. Uploads go in 4 MB parts with retries.

## Make it yours

Tell your agent what you want — a longer limit (`lib/recorder/media.ts`), your logo on the share page, a comment box
under the video, a team folder. `AGENTS.md` says where everything is.

## On Apiway

Run on Apiway, the videos are kept by Apiway (not in the container), your team signs in with Apiway, and the share
pages stay open to anyone with the link. Self-hosted, the videos are files in `.data/recordings/` — mount that folder
as a volume.

Before a self-hosted copy is reachable from the internet, set `APP_PASSWORD` (and `APP_USER`, default `admin`):
without it anyone who knows the address can record and see your library. Shared recordings (`/public/*`) stay open
on purpose.

## Your agent and Apiway

The folder carries the Apiway MCP config for Claude Code, Cursor, VS Code / Copilot, Codex, Gemini CLI, Qwen Code,
Roo Code, Kilo Code, Kiro, Zed, Continue, OpenCode and Crush — open it and allow `apiway`. Any other agent: see
`AGENTS.md` → «Connect Apiway to your agent».

## Hosting on Apiway

Hosting, a Postgres database, an address and your own domain in one command, free to start:
https://apiway.ai/go/template/screen-recorder

## Self-hosting

- Set `DATABASE_URL` to your Postgres (required in production); migrations run by themselves on start.
- The server listens on `PORT` (3000). `Dockerfile` and `docker-compose.yml` included.
- AI, email and SMS features run through Apiway; without it they stay quietly off and the rest works the same.

License: MIT.
