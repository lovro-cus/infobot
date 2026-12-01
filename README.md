# Infobot

Samodejni kratki infografični videi (YouTube Shorts / Instagram Reels, 1080×1920) o denarju in ekonomiji.

**Brez API ključev:** ideje, iskanje podatkov in scenarij opravi Claude ali ChatGPT prek MCP. Strežnik
naredi glas (lokalni Kokoro TTS), podnapise in animacijo (Remotion) ter shrani MP4 v galerijo.

## Uporaba

1. V Claude (Settings → Connectors → Add custom connector) ali ChatGPT (Settings → Apps & Connectors →
   Advanced → Developer mode → Create) dodaj MCP strežnik:
   `https://infobot.2-28-52-70.sslip.io/mcp/<ACCESS_TOKEN>` (brez avtentikacije — žeton je v povezavi).
2. V klepetu: »Z infobot naredi 2 nova videa.« Model pokliče `start_here`, poišče ideje in podatke,
   pošlje scenarij z `create_video` in počaka na render.
3. Galerija: `https://infobot.2-28-52-70.sslip.io/g/<ACCESS_TOKEN>` — predvajanje, prenos MP4,
   kopiranje naslova/opisa, označevanje objav.

## MCP orodja

`start_here`, `list_videos`, `get_video`, `create_video`, `delete_video`, `mark_published`,
`save_ideas`, `list_ideas`, `update_idea`, `find_data_worldbank`, `get_data_worldbank`,
`find_data_imf`, `get_data_imf`.

## Razvoj

```
npm install
npm run local      # .env.local: ACCESS_TOKEN=…, PORT=3310
npm run studio     # Remotion Studio za predloge (src/video)
npm run typecheck
```

Predloge prizorov: `src/video/scenes.tsx`. Shema videa: `src/shared/spec.ts`. Navodila za model:
`src/server/playbook.ts`.

## Namestitev

Push na `main` → GitHub Actions pošlje kodo na strežnik (`/srv/infobot/deploy.sh`, ključ sme samo to)
→ `docker compose up -d --build`. `deploy/compose.yml` in `deploy/deploy.sh` sta kopiji datotek na
strežniku; repo ju ne more spremeniti. Podatki (baza, videi, model glasu) so v volumnu `infobot_data`.
