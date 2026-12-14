<div align="center">

<img src="unraid/icon.png" width="96" alt="p5assets">

# p5assets

[Deutsch](README.de.md) · **English**

**Find and replace missing posters and season posters for Plex, Sonarr, Radarr and Kometa.**

A small Docker container with a Matrix look. It compares your libraries with your
[Kometa](https://kometa.wiki) assets folder, shows what is missing and saves new images with Kometa-compatible names.

![Docker](https://img.shields.io/badge/Docker-ghcr.io%2Fp5lukas%2Fp5assets-00ff5a?logo=docker&logoColor=white&labelColor=0a1a0f)
![Unraid](https://img.shields.io/badge/Unraid-Template-00ff5a?labelColor=0a1a0f)
![Status](https://img.shields.io/badge/Status-0.11-00ff5a?labelColor=0a1a0f)

<img src="docs/images/dashboard.png" alt="p5assets dashboard with poster grid, tabs and coverage statistics" width="900">

<sub>All titles in the screenshots are made up.</sub>

</div>

> **New in 0.11:** a **statistics page**, a **“Coming soon” strip** you can size yourself, a **webhook** so Sonarr/Radarr start a scan, a **diagnosis page**, **backup and restore** of your settings, season text spelled out or with digits in the builder, **old → new** in the import dialog, and links to TMDb, TVDB and fanart.tv.
>
> **New in 0.10:** a **history** with restore, **Search later** for textless posters, **Plex posters** as a source, whole **sets (ZIP, folders) in the poster builder**, a slim **icon bar** on every poster, clear **drop targets**, and a faster, lighter start (compressed pages and lists, cached statistics).

## Features

The interface is available in English and German. English is the default; use the `$ EN/DE` switch in the header to change it.

### Find what is missing
p5assets matches Plex, Sonarr and Radarr titles by their TMDb, TVDB and IMDb IDs. The tabs show what needs work:

- “In Plex, poster missing” (the start view): titles that show up in Plex without an image
- “Coming Soon”
- “All”
- “All missing”: also includes titles that only Sonarr/Radarr know about, marked “Not in Plex yet”. Titles that are not released yet show their date under the poster (“from 14/03/2027”) and can be hidden or sorted by release date
- “Weak posters”

You also get a source filter and a search next to the tabs (it always searches all titles in the current world), and an A–Z bar. Scan progress, errors and warnings show up in a slim line above the list, only when there is something to say.

**Coming soon:** above the list, a strip shows titles and seasons that Sonarr/Radarr know, that are not in Plex yet (or have a season still to come) and that come out within the next days (60 by default, adjustable) or just did and still have no poster. Three at a time on a desktop, two on a tablet, one on a phone; it moves on by itself and stops while you point at it. Each card shows a dimmed TMDb preview (clearly “not set yet”), the dates with the Radarr symbols, and the usual bar to upload, search, build or open ThePosterDB and MediUX, so you can prepare posters before the title arrives.
Large libraries are no problem: with more than 6000 titles, the lists respond in about 30 ms, and scripts, styles and lists are compressed and cached by the browser.

### Replace by drag & drop
Drop an image onto a tile, or drop several files, whole folders or ZIPs anywhere in the window. While you drag, every tile that takes the file shows a dashed frame, and the one under the pointer says what happens (“Release: replace poster”). A picture dragged out of a TMDb, TVDB or fanart.tv page works too. You can also use “Upload posters:” in the header (file/ZIP icon or folder icon; on iPhone and iPad there is a single button, and folders have to be zipped first).
p5assets reads the title, year and season from file and folder names, shows you the matches to confirm, and renames everything the way Kometa expects (`<media folder>/poster.jpg`, `Season01.jpg` …). New folders are created next to your existing titles.

**Set check on import:** When an upload contains a series set (or several series in one ZIP, grouped by series), p5assets checks for each series how many seasons Plex and Sonarr know, whether the set covers all of them, whether the series poster and specials are included, and which existing images would be replaced.

<img src="docs/images/set-check.png" alt="Set check during import, grouped by series" width="640">

<table>
<tr>
<td width="50%"><img src="docs/images/matrix-replace.gif" alt="Adding season posters to a series"><br><sub>Adding season posters: the Matrix rain only runs where something changes</sub></td>
<td width="50%"><img src="docs/images/import-zip.gif" alt="Importing posters from a ZIP file"><br><sub>Uploading a ZIP: automatic matching, and coverage goes up</sub></td>
</tr>
</table>

### Movies and series
<table>
<tr>
<td width="50%"><img src="docs/images/movie-actions.png" alt="Actions on a movie poster"><br><sub>Edit movies directly on the poster: three icons (replace, search, build) and “⋯” for the rest; tap it on a touchscreen</sub></td>
<td width="50%"><img src="docs/images/detail.png" alt="Series detail view"><br><sub>Series: poster and seasons, “Upload set”, ThePosterDB link, ZIP download</sub></td>
</tr>
</table>

- Tiles for the poster and **Season00 to Season50**, including seasons that do not exist yet.
- **One slim bar on every poster** (hover, or tap on a touchscreen): replace or upload, search online, build, and “⋯” for preview download, apply to all, delete, search later and more. A click on the poster opens the preview. The bar always lies inside the poster, from phones to iPad Pro.
- **Take the Plex poster:** the tab “Plex” in the online search lists every poster Plex holds for a title, season or collection; empty tiles get “Take Plex poster”. Nothing is sent back to Plex.
- **Copy** a poster to another tile by dragging it there, or to several tiles at once with “Apply to all …”.
- **Plex collections:** The tab **Collections** shows every collection as a fan of its posters (missing ones as dashed cards), whether it holds movies or series. The preview of a movie or series lists its collections. One click opens the collection's detail view with all its posters (replace, upload, upload a set). On import, movies and series are grouped by Plex collection, and p5assets tells you which titles in the collection will still have no poster. The online search for a collection poster also covers the posters of its titles and has the ThePosterDB and MediUX tabs like for single titles. Each collection tile shows its own poster in front: upload it or drop a picture right onto the tile (it lands as a Kometa asset in the collections folder); in the import review files can be assigned to a collection, and files named “… Collection” are matched to it by name, never to a single title. The tab can be filtered (“Missing”: collection poster and/or title posters) and has an A–Z bar. Large catch-all collections that are not a series can be hidden; “Settings → Libraries” lists them and lets you show them again.

<table>
<tr>
<td width="50%"><img src="docs/images/collection-preview.png" alt="Movie preview listing its Plex collections"><br><sub>The preview lists the movie's Plex collections</sub></td>
<td width="50%"><img src="docs/images/collection.png" alt="Collection detail view"><br><sub>Detail view with every poster in the collection; missing ones can be replaced right there</sub></td>
</tr>
</table>

- **Download** in original quality: single posters, or a selection as a ZIP. On iPhone/iPad the original opens in p5assets; long-press the image and choose “Add to Photos”.

### Poster builder
No suitable poster? Build one right in p5assets. It is saved like any other poster (Kometa naming, 1000×1500 JPG, trash and undo).

- **Background:** search online (posters, backdrops, episode pictures, season pictures) or use your own file. Crop and zoom out with a filled free area, optional colour filter and a fade from the bottom.
- **Title:** a clear logo from TMDb, fanart.tv or TheTVDB (or your own PNG/WebP), or the title as text. Size, height, colour, eight bundled fonts.
- **Series:** one look for all posters, with a season line (“Season One”, “Specials”) in a colour taken from the picture. Settings apply to all posters, with exceptions per poster.
- **Check:** compare all posters side by side (built, current or both), view each one large, switch between draft and existing poster.
- **Sets:** “Load set” (or drop a ZIP, folder or several pictures on the builder) assigns the files to the tiles by their names; they become the backgrounds, and nothing is saved until you press save. Series and collections.
- **Remembered:** the look of each series is kept, so later you can swap only the logo on all posters or add a season in the same style. Looks can also be saved as presets, exported to a file, imported again, and one preset can be the default for new looks.
- **Where:** movies: “Build” in the hover menu. Series: “Build” in the detail view. Collections: “Build” builds all films of a collection in one look, and the poster of the collection itself, saved as a Kometa asset (`<collections folder>/<name of the collection>/poster.jpg`). Or “Build it myself” in the online search.

<img src="docs/images/poster-builder.png" alt="Poster builder for a series: all posters in one look" width="640">

<img src="docs/images/poster-builder-search.png" alt="Background search with backdrops, episode pictures and season pictures" width="640">

### Online search
Posters from TMDb, TVDB and fanart.tv, sorted by your **preferred poster languages per world** (e.g. Textless → German → English), applied with one click.
For ThePosterDB, a link opens the site's search with the matching title. For MediUX, a link opens the page of the title, or you paste a set link and p5assets pulls its poster and season posters from the public Mediux API (no login). A downloaded file can still be dropped in.

<img src="docs/images/online-search.png" alt="Online search results from TMDb, TVDB and fanart.tv" width="560">

### Worlds (HD, 4K, …)
Each world is a separate area with its own assets folder, title list, dashboard and **color**. There are ten worlds to choose from, each with its own planet in the header, and switching between them is a short trip through a wormhole. You assign libraries and Sonarr/Radarr instances to worlds by drag & drop.

<table>
<tr>
<td width="50%"><img src="docs/images/world-switch.gif" alt="Switching from the HD world to the 4K world"><br><sub>Switching worlds: HD ↔ 4K</sub></td>
<td width="50%"><img src="docs/images/settings-worlds.png" alt="World selection in the settings"><br><sub>Ten worlds, each with its own planet</sub></td>
</tr>
</table>

### Coming Soon
Plex placeholders with `{edition-Coming Soon}` in the folder name get their own tab (optionally only those without a poster).
Their posters are also saved in the real Radarr/Sonarr folder (you can turn this off per world), so they are still there once the real file arrives. Other editions are not affected.

<img src="docs/images/coming-soon.png" alt="Coming Soon tab" width="560">

### Weak posters
This tab finds images that are too small or not 2:3. You set the thresholds (minimum width, aspect ratio) yourself; image sizes are read in the background.

<img src="docs/images/weak.png" alt="Weak posters tab" width="560">

### Statistics
The chart symbol in the header opens a page with a ring of where your posters come from (built, chosen online, uploaded, Plex, import), the online sources (ThePosterDB and MediUX count when the picture was dropped in their tab), activity per week, what is waiting for you, quality, poster builder and storage. The history exists since 0.9.15, so earlier posters are not counted.

<img src="docs/images/statistics.png" alt="Statistics page" width="560">

### Webhook, diagnosis, backup, keys
- **Webhook:** under Settings → Libraries you can let Sonarr/Radarr start a scan. Copy the address shown there into Sonarr/Radarr (Settings → Connect → + → Webhook, method POST, on import and on add). New titles then show up at once; many messages in a row lead to one scan. The key is part of the address, so do not share it.
- **Diagnosis:** the link “Diagnosis” in the footer checks Plex, Sonarr/Radarr, the image sources, the assets folders (writable, free space), the last scan and folders that belong to no title. Nothing is changed.
- **Backup:** Settings → Libraries → “Download backup” saves settings, presets, saved looks and “Search later” as a ZIP (without API keys and tokens); “Restore backup” puts it back and keeps the API keys that are already set.
- **Keys:** `/` jumps to the search, `Esc` leaves statistics, logs and diagnosis and closes dialogs, `←` `→` move the “Coming soon” strip while you point at it.

<img src="docs/images/diagnosis.png" alt="Diagnosis page" width="560">

### History and “Search later”
The tab **History** next to the trash lists every change of a poster with a small before/after picture, how it was made (upload, builder, online, Plex, import …), and “Restore” (as long as the trash still has the old one).

<img src="docs/images/history.png" alt="History tab with before and after pictures" width="560">

**Search later** marks a tile you wait for a better poster for (e.g. a textless one): p5assets looks once a day, shows “New” and notifies you. Nothing is taken over by itself.

### Trash and cleanup
Replaced or deleted posters stay in the trash for **30 days** (2 GB max.). After every change, a notice offers “Undo”, and the trash icon in the header opens the full list.
**Orphaned folders** (posters for titles that are no longer in Plex or Sonarr/Radarr) can be found and moved to the trash. Titles that Sonarr/Radarr still know are never touched.

<table>
<tr>
<td width="50%"><img src="docs/images/cleanup.png" alt="Trash with restore buttons"><br><sub>Trash with restore</sub></td>
<td width="50%"><img src="docs/images/orphans.png" alt="Cleaning up orphaned folders"><br><sub>Cleaning up orphaned folders</sub></td>
</tr>
</table>

### Notifications
After a scan, p5assets can notify you via **Discord, Telegram or ntfy**, but only about two things:
new titles in “In Plex, poster missing” (one message, with Coming Soon titles marked, e.g. “4 new titles without poster, 2 of them Coming Soon”) and scan errors (once per error). The messages themselves are always in English.
The first scan only records the starting point. Set this up during onboarding (optional) or later in the settings, where you can also send a test message.

<img src="docs/images/settings-notifications.png" alt="Notification settings" width="560">

### Logs, updates, mobile
- **Logs** (`>_` icon): live log with search, level filter and download; a group “Problems” sums up repeated warnings and errors. When there are new warnings or errors, the icon lights up and shows how many. Tokens and API keys are never logged.
- **Updates:** After an update, a short “New in version …” notice lists the highlights. The full list, grouped by version, is under “What's new” in the footer, with buttons to set up new features right away.
- **Home screen app** on iPhone/iPad (Share → Add to Home Screen) with a compact top bar and large tap targets. On mobile the settings are a grouped list; on desktop they have a sidebar.
- **Keyboard shortcuts:** `/` jumps to the search field, `Esc` clears it, and `←`/`→` page through movies in the poster preview. Clicking the logo always takes you back to the start view.

<table>
<tr>
<td width="50%"><img src="docs/images/alert.png" alt="Log icon showing a warning count"><br><sub>Log icon with alert, plus a notice on the dashboard</sub></td>
<td width="50%"><img src="docs/images/mobile.png" alt="p5assets on an iPhone"><br><sub>Mobile view on iPhone</sub></td>
</tr>
</table>

## Quick start (Docker Compose)
```yaml
services:
  p5assets:
    image: ghcr.io/p5lukas/p5assets:latest
    ports: ["8484:8080"]
    environment: { PUID: 99, PGID: 100, UMASK: "002", TZ: Europe/Berlin }
    volumes:
      - ./config:/config
      - /path/to/kometa/assets:/assets          # world 1 (e.g. HD), must be your Kometa asset_directory
      - /path/to/kometa/assets-4k:/assets-4k    # optional: world 2 (e.g. 4K)
    restart: unless-stopped
```
Then open http://localhost:8484 and go through onboarding (Plex, worlds, Sonarr/Radarr, API keys). In the worlds step, enter the container path of each world's assets folder (`/assets`, `/assets-4k`).

The assets folders must be mounted **writable**. Folder names are taken from the media path in Plex or Sonarr/Radarr, because that is where Kometa looks for assets.

To build from source instead: `docker compose up -d --build` (with `build: .` in the compose file).

## Unraid
1. Copy the template to your server, for example from the Unraid terminal:
   `wget -O /boot/config/plugins/dockerMan/templates-user/my-p5assets.xml https://raw.githubusercontent.com/p5lukas/p5assets/main/unraid/p5assets.xml`
   (or copy `unraid/p5assets.xml` over the network share to `\\<Unraid-IP>\flash\config\plugins\dockerMan\templates-user\my-p5assets.xml`).
2. Go to *Docker → Add Container* and pick **p5assets** under *User templates*.
3. Set the paths: **Config** (e.g. `/mnt/user/appdata/p5assets`), **Assets 1** (your Kometa `asset_directory`) and, if needed, **Assets 2** (e.g. 4K). **Assets 3** is under the advanced settings. Leave unused assets paths empty.
4. The host port defaults to **8484**. If it is taken, change only the host port, not the container port 8080.
5. Open the WebUI and go through onboarding. Use `http://<Unraid-IP>:32400` as the Plex URL, and `/assets`, `/assets-4k` or `/assets-3` as the worlds' assets folders.

Files are written as `PUID=99` / `PGID=100` (nobody/users). To update, use *Force Update* on the container.

### Image tags
| Tag | Source | Purpose |
|---|---|---|
| `:latest` | branch `main` | stable (the template and compose file use this) |
| `:dev` | branch `dev` | newest features, for testing |
| `:0.11.0` | Git tag `v0.11.0` | pinned version |
| `:sha-…` | every build | troubleshooting |

The template and the compose file use `:latest` (branch `main`). To try the newest features, set the *Repository* field in the container settings to `ghcr.io/p5lukas/p5assets:dev`; to stay on one version, use a version tag such as `ghcr.io/p5lukas/p5assets:0.11.0`.

> If the GHCR package is private, Unraid needs to log in: `docker login ghcr.io -u p5lukas` with a token that has **only** the `read:packages` scope.

Images are built by a GitHub Action (`.github/workflows/docker.yml`) on every push to `dev` or `main` and on version tags. The tests (`pytest`) run before every build.

## Storage in `/config`
| Path | Contents | Size |
|---|---|---|
| `config.json` | settings and credentials (token, API keys; never logged) | small |
| `auth.json` | login (username and password hash) | small |
| `cache/thumbs-v3` | thumbnails for fast lists | up to 600 MB, cleaned up automatically |
| `trash` | trash for undo | up to 2 GB, 30 days |
| `builder` | poster builder: look of each series, pictures from your computer | a few MB per series, cleaned up 30 days after a title is gone |
| `styles.json` | poster builder presets and the default look | small |
| `changes.jsonl`, `changes` | history of poster changes (newest 5000) with small pictures | a few MB |
| `watch.json` | titles marked “Search later” | small |
| `cache/dims.json`, `history.json`, `logs` | image sizes, coverage history, logs | small |

## Login and password reset
You can protect p5assets with a **username and password** (onboarding step “Login” or later in the settings).
The password is stored only as a scrypt hash in `/config/auth.json`. You can stay signed in for 30 days, and after several failed attempts there is a waiting period. The login page uses the color of the world you used last.

<table>
<tr>
<td width="50%"><img src="docs/images/login.png" alt="Login page"><br><sub>Login page (after a wrong password, a small terminal joke appears; you can turn it off)</sub></td>
<td width="50%"><img src="docs/images/settings-auth.png" alt="Login settings"><br><sub>Settings → Login</sub></td>
</tr>
</table>

**Forgot your password?** If you have access to the server, there are three ways:
1. `docker exec -it p5assets python -m app.auth reset` sets a new password or turns login off (`python -m app.auth status` shows the current state).
2. Set the environment variable `P5_AUTH_RESET=1` and restart the container. This turns login off; remove the variable afterwards and set up login again.
3. Delete `/config/auth.json`.

## Security
- Without login, anyone on your network can use p5assets. Do not expose it directly to the internet (no port forwarding). Use a VPN (e.g. WireGuard or Tailscale) or a reverse proxy with `https://`, so passwords and sessions are encrypted.
- The Plex token, API keys and notification credentials are stored in `/config/config.json` and are never written to the log.
- The Sonarr/Radarr webhook works without a login (they cannot sign in); its secret key is part of the address, so do not share it. You can switch it off or create a new key under Settings → Libraries.
- Connections to Plex, Sonarr and Radarr accept self-signed certificates (common with `https://` on a LAN). Online search and notifications use normal certificate verification.

## License
p5assets is licensed under the [GNU General Public License v3.0](LICENSE) (GPL-3.0): you may use, modify and share the code.
If you distribute modified versions, they must also be licensed under the GPL-3.0 and come with their source code.
p5assets is an independent project and is not affiliated with Plex, Sonarr, Radarr, Kometa, TMDb, TVDB, fanart.tv or ThePosterDB.
