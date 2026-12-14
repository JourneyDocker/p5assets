<div align="center">

<img src="unraid/icon.png" width="96" alt="p5assets">

# p5assets

**Deutsch** · [English](README.md)

**Fehlende Poster und Staffelcover für Plex, Sonarr, Radarr und Kometa – finden, ersetzen, fertig.**

Ein schlanker Docker-Container im Matrix-Look. Er vergleicht deine Bibliotheken mit dem
[Kometa](https://kometa.wiki)-Assets-Ordner, zeigt dir, was fehlt, und legt neue Bilder automatisch unter Kometa-konformen Namen ab.

![Docker](https://img.shields.io/badge/Docker-ghcr.io%2Fp5lukas%2Fp5assets-00ff5a?logo=docker&logoColor=white&labelColor=0a1a0f)
![Unraid](https://img.shields.io/badge/Unraid-Template-00ff5a?labelColor=0a1a0f)
![Status](https://img.shields.io/badge/Status-0.11-00ff5a?labelColor=0a1a0f)

<img src="docs/images/dashboard.png" alt="Dashboard" width="900">

<sub>Alle Titel in den Bildern sind erfunden.</sub>

</div>

> **Neu in 0.11:** eine **Statistikseite**, eine **„Bald erscheinend“-Leiste** mit einstellbarer Größe, ein **Webhook**, mit dem Sonarr/Radarr einen Scan auslösen, eine **Diagnoseseite**, **Sicherung und Wiederherstellung** der Einstellungen, Staffeltext im Builder ausgeschrieben oder mit Ziffern, **alt → neu** im Import-Dialog und Links zu TMDb, TVDB und fanart.tv.
>
> **Neu in 0.10:** ein **Verlauf** mit Wiederherstellen, **Später suchen** für Textless-Poster, **Plex-Poster** als Quelle, ganze **Sets (ZIP, Ordner) im Poster-Builder**, eine schmale **Symbolleiste** auf jedem Poster, klare **Ablege-Ziele** und ein schnellerer, leichterer Start (komprimierte Seiten und Listen, zwischengespeicherte Statistik).

## Funktionen

Die Oberfläche gibt es auf Englisch und Deutsch (Sprachumschalter in der Kopfzeile, Standard ist Englisch).

### Lücken finden
p5assets führt Plex, Sonarr und Radarr zusammen (über TMDb-, TVDB- und IMDb-IDs). Die Reiter zeigen sofort, was zu tun ist:
**In Plex, Poster fehlt** (die Startansicht: alles, was in Plex ohne Bild erscheint), **Coming Soon**, **Alle**, **Alle fehlenden** (Titel, die noch nicht erschienen sind, zeigen ihr Datum unter dem Poster, z. B. „ab 14.03.2027“, und lassen sich ausblenden oder nach Erscheinungsdatum sortieren; auch Titel, die nur Sonarr oder Radarr kennen und die noch nicht in Plex sind; sie tragen das Etikett „Noch nicht in Plex“) und **Schwache Poster**.
Dazu kommen eine Quellenauswahl und eine Schnellsuche (rechts neben den Reitern; sie durchsucht immer alle Titel der Welt) und eine A–Z-Leiste. Scan-Fortschritt, Fehler und Warnungen erscheinen in einer schmalen Zeile über der Liste, nur wenn es etwas zu melden gibt.

**Bald erscheinend:** Über der Liste zeigt eine Leiste Titel und Staffeln, die Sonarr/Radarr kennen, die noch nicht in Plex sind (oder eine kommende Staffel haben) und in den nächsten Tagen erscheinen (standardmäßig 60, einstellbar) oder gerade erschienen sind und noch kein Poster haben. Auf dem Desktop drei nebeneinander, auf dem Tablet zwei, auf dem Handy eine; sie wandert von selbst weiter und hält an, solange du darauf zeigst. Jede Karte zeigt eine abgedunkelte TMDb-Vorschau (klar „noch nicht gesetzt“), die Termine mit den Radarr-Symbolen und die bekannte Leiste zum Hochladen, Suchen, Bauen oder zum Öffnen von ThePosterDB und MediUX: So bereitest du Poster vor, bevor der Titel da ist.
Große Bibliotheken sind kein Problem: Bei über 6000 Titeln antworten die Listen in rund 30 ms, und Skripte, Stile und Listen werden komprimiert und vom Browser zwischengespeichert.

### Ersetzen per Drag & Drop
Zieh ein Bild auf eine Kachel oder mehrere Dateien, ganze Ordner oder ZIPs irgendwo ins Fenster (beim Ziehen zeigt jede Kachel, die das Bild annimmt, einen gestrichelten Rahmen, und die unter dem Zeiger nennt, was passiert; auch ein Bild von einer TMDb-, TVDB- oder fanart.tv-Seite funktioniert) – oder wähl sie über „Poster hochladen:“ in der Kopfzeile aus (Datei-/ZIP-Symbol oder Ordner-Symbol; auf iPhone und iPad gibt es eine einzige Schaltfläche, Ordner lädst du dort als ZIP hoch). p5assets erkennt Titel,
Jahr und Staffel an den Datei- und Ordnernamen, zeigt dir die Zuordnung zur Kontrolle und benennt alles Kometa-konform
(`<Medienordner>/poster.jpg`, `Season01.jpg` …). Neue Ordner landen dort, wo deine anderen Titel schon liegen.

**Set-Kontrolle beim Import:** Enthält ein Upload ein Serien-Set (auch mehrere Serien in einer ZIP, nach Serie gruppiert), prüft p5assets
für jede Serie, wie viele Staffeln Plex (und Sonarr) kennen, ob das Set alle abdeckt, ob Serienposter und Specials dabei sind
und welche vorhandenen Bilder ersetzt würden.

<img src="docs/images/set-check.png" alt="Set-Kontrolle beim Import" width="640">

<table>
<tr>
<td width="50%"><img src="docs/images/matrix-replace.gif" alt="Poster ersetzen"><br><sub>Staffelposter ergänzen – Matrix-Regen nur dort, wo sich etwas ändert</sub></td>
<td width="50%"><img src="docs/images/import-zip.gif" alt="Import per ZIP"><br><sub>ZIP hochladen: automatische Zuordnung, Abdeckung steigt</sub></td>
</tr>
</table>

### Filme und Serien
<table>
<tr>
<td width="50%"><img src="docs/images/movie-actions.png" alt="Film-Aktionen"><br><sub>Filme direkt am Poster bearbeiten: drei Symbole (ersetzen, suchen, bauen) und „⋯“ für den Rest; am Touchscreen per Tippen</sub></td>
<td width="50%"><img src="docs/images/detail.png" alt="Serien-Detailansicht"><br><sub>Serien: Poster und Staffeln, <b>Set hochladen</b>, ThePosterDB-Link, ZIP-Download</sub></td>
</tr>
</table>

- Kacheln für das Poster und **Season00 – Season50**, auch für Staffeln, die es noch nicht gibt
- **Eine schmale Leiste auf jedem Poster** (Hover, am Touchscreen Tippen): ersetzen oder hochladen, online suchen, bauen, und „⋯“ für Herunterladen, Auf alle, Löschen, Später suchen und mehr. Ein Klick aufs Poster öffnet die Vorschau. Die Leiste liegt immer ganz im Poster, vom Handy bis zum iPad Pro.
- **Plex-Poster übernehmen:** Der Tab „Plex“ in der Online-Suche listet alle Poster, die Plex für Titel, Staffel oder Collection kennt; leere Kacheln bieten „Plex-Poster übernehmen“. Zu Plex wird nichts zurückgeschickt.
- Poster per Drag & Drop auf eine andere Kachel **kopieren** oder mit **„Auf alle …“** auf mehrere Kacheln übertragen
- **Plex-Collections:** Der Reiter **Collections** zeigt jede Collection als Fächer ihrer Poster (fehlende als gestrichelte Karten), egal ob sie Filme oder Serien enthält. Filme und Serien zeigen in der Vorschau ihre Collections; ein Klick öffnet deren Detailansicht mit allen Postern (ersetzen, hochladen, Set-Upload). Beim Import gruppiert p5assets Filme und Serien nach Plex-Collection und sagt dir, welche Titel der Collection danach noch kein Poster haben. Die Online-Suche nach einem Collection-Poster durchsucht auch die Poster der Titel und hat wie bei einzelnen Titeln die Tabs ThePosterDB und MediUX. Jede Collection-Kachel zeigt vorn ihr eigenes Poster: hochladen oder ein Bild direkt auf die Kachel ziehen (es landet als Kometa-Asset im Collection-Ordner); im Import-Dialog lassen sich Dateien einer Collection zuordnen, Dateien wie „… Collection“ werden ihr per Namen zugeordnet, nie einem einzelnen Titel. Der Reiter lässt sich filtern („Fehlend“: Collection-Poster und/oder Titelposter) und hat eine A–Z-Leiste. Große Sammel-Collections, die keine Reihe sind, kannst du ausblenden (unter Einstellungen → Bibliotheken siehst du sie und holst sie zurück)

<table>
<tr>
<td width="50%"><img src="docs/images/collection-preview.png" alt="Vorschau mit Collections"><br><sub>Die Vorschau nennt die Plex-Collections des Films</sub></td>
<td width="50%"><img src="docs/images/collection.png" alt="Collection-Detailansicht"><br><sub>Detailansicht: alle Poster der Collection, fehlende sofort ersetzbar</sub></td>
</tr>
</table>

- **Herunterladen** in Originalqualität: einzelne Poster oder eine Auswahl als ZIP (auf iPhone und iPad öffnet sich das Original in p5assets: Bild lange drücken → „Zu Fotos hinzufügen“)

### Poster-Builder
Kein passendes Poster? Dann baust du eins direkt in p5assets. Es wird wie jedes andere Poster gespeichert (Kometa-Benennung, 1000×1500-JPG, Papierkorb und Rückgängig).

- **Hintergrund:** online suchen (Poster, Backdrops, Episodenbilder, Staffelbilder) oder eigene Datei. Bildausschnitt, Wegzoomen mit gefülltem freiem Bereich, optionaler Farbfilter und Überblendung von unten.
- **Titel:** Clear-Logo von TMDb, fanart.tv oder TheTVDB (oder eigenes PNG/WebP) oder der Titel als Text. Größe, Höhe, Farbe, acht mitgelieferte Schriften.
- **Serien:** ein Look für alle Poster, mit Staffelzeile („Season One“, „Specials“) in einer Farbe aus dem Bild. Einstellungen gelten für alle Poster, mit Ausnahmen pro Poster.
- **Prüfen:** alle Poster nebeneinander vergleichen (gebaut, aktuell oder beides), jedes groß ansehen, zwischen Entwurf und vorhandenem Poster umschalten.
- **Sets:** „Set laden“ (oder eine ZIP, einen Ordner oder mehrere Bilder auf den Builder ziehen) ordnet die Dateien anhand der Namen den Kacheln zu; sie werden die Hintergründe, gespeichert wird erst mit „Poster speichern“. Serien und Collections.
- **Gemerkt:** der Look jeder Serie bleibt erhalten. Später tauschst du zum Beispiel nur das Logo für alle Poster oder baust eine neue Staffel passend nach. Looks lassen sich auch als Vorlagen speichern, in eine Datei exportieren, wieder importieren, und eine Vorlage kann der Standard für neue Looks sein.
- **Wo:** Filme: **Bauen** im Hover-Menü. Serien: **Bauen** in der Detailansicht. Collections: **Bauen** baut alle Filme einer Collection in einem Look und das Poster der Collection selbst, gespeichert als Kometa-Asset (`<Collection-Ordner>/<Name der Collection>/poster.jpg`). Oder **Selbst bauen** in der Online-Suche.

<img src="docs/images/poster-builder.png" alt="Poster-Builder für eine Serie" width="640">

<img src="docs/images/poster-builder-search.png" alt="Hintergrund-Suche mit Backdrops, Episodenbildern und Staffelbildern" width="640">

### Online-Suche
Poster von TMDb, TVDB und fanart.tv, gruppiert nach deiner **Sprach-Priorität pro Welt** (z. B. Textless → Deutsch → Englisch),
übernimmst du mit einem Klick. Für ThePosterDB öffnet ein Link die Suche mit dem passenden Namen, für MediUX die Seite des Titels.
Alternativ fügst du einen MediUX-Set-Link ein: p5assets lädt Poster und Staffelposter über die öffentliche Mediux-API (kein Login).
Heruntergeladene Dateien lassen sich weiterhin einfach ablegen.

<img src="docs/images/online-search.png" alt="Online-Suche" width="560">

### Welten (HD, 4K, …)
Getrennte Bereiche mit eigenem Assets-Ordner, eigener Titelliste, eigenem Dashboard und **eigener Farbe**: Zehn Welten
stehen zur Auswahl, jede mit eigenem Planeten in der Kopfzeile; der Wechsel ist eine kurze Reise durchs Wurmloch. Bibliotheken und
Sonarr-/Radarr-Instanzen ordnest du den Welten per Drag & Drop zu.

<table>
<tr>
<td width="50%"><img src="docs/images/world-switch.gif" alt="Weltenwechsel"><br><sub>Weltenwechsel HD ↔ 4K</sub></td>
<td width="50%"><img src="docs/images/settings-worlds.png" alt="Weltenauswahl"><br><sub>Zehn Welten mit eigenem Planeten</sub></td>
</tr>
</table>

### Coming Soon
Plex-Platzhalter mit `{edition-Coming Soon}` im Ordnernamen haben einen eigenen Reiter (auf Wunsch nur die ohne Poster).
Ihre Poster landen zusätzlich im echten Radarr- bzw. Sonarr-Ordner (pro Welt abschaltbar), damit sie den Wechsel
zur echten Datei überstehen. Andere Editionen bleiben getrennt.

<img src="docs/images/coming-soon.png" alt="Coming Soon" width="560">

### Qualität prüfen: Schwache Poster
Der Reiter findet Bilder, die zu klein sind oder nicht das Seitenverhältnis 2:3 haben. Die Schwellwerte (Mindestbreite, Seitenverhältnis) wählst du selbst;
die Bildgrößen liest p5assets im Hintergrund.

<img src="docs/images/weak.png" alt="Schwache Poster" width="560">

### Statistik
Das Diagramm-Symbol in der Kopfzeile öffnet eine Seite mit einem Ring „Woher die Poster stammen“ (gebaut, online gewählt, hochgeladen, Plex, Import), den Online-Quellen (ThePosterDB und MediUX zählen, wenn das Bild in ihrem Tab abgelegt wurde), der Aktivität pro Woche, Wartendem, Qualität, Poster-Builder und Speicher. Den Verlauf gibt es seit 0.9.15, frühere Poster werden nicht mitgezählt.

<img src="docs/images/statistics.png" alt="Statistikseite" width="560">

### Webhook, Diagnose, Sicherung, Tasten
- **Webhook:** unter Einstellungen → Bibliotheken kannst du Sonarr/Radarr einen Scan auslösen lassen. Die dort angezeigte Adresse trägst du in Sonarr/Radarr ein (Einstellungen → Verbinden → + → Webhook, Methode POST, beim Import und beim Hinzufügen). Neue Titel erscheinen dann sofort; mehrere Meldungen kurz hintereinander ergeben einen Scan. Der Schlüssel steckt in der Adresse, gib sie nicht weiter.
- **Diagnose:** der Link „Diagnose“ in der Fußzeile prüft Plex, Sonarr/Radarr, die Bildquellen, die Assets-Ordner (beschreibbar, freier Platz), den letzten Scan und Ordner, die zu keinem Titel gehören. Es wird nichts verändert.
- **Sicherung:** Einstellungen → Bibliotheken → „Sicherung herunterladen“ speichert Einstellungen, Vorlagen, gespeicherte Looks und „Später suchen“ als ZIP (ohne API-Schlüssel und Tokens); „Sicherung einspielen“ stellt sie wieder her und behält die bereits eingetragenen API-Schlüssel.
- **Tasten:** `/` springt zur Suche, `Esc` verlässt Statistik, Logs und Diagnose und schließt Dialoge, `←` `→` blättern „Bald erscheinend“, solange du darauf zeigst.

<img src="docs/images/diagnosis.png" alt="Diagnoseseite" width="560">

### Verlauf und „Später suchen“
Der Reiter **Verlauf** neben dem Papierkorb listet jede Änderung eines Posters mit kleinem Vorher/Nachher-Bild, der Art der Änderung (Upload, Builder, Online-Wahl, Plex, Import …) und „Wiederherstellen“ (solange der Papierkorb die alte Version hat).

<img src="docs/images/history.png" alt="Verlauf mit Vorher- und Nachher-Bildern" width="560">

**Später suchen** merkt eine Kachel, für die du ein besseres Poster erwartest (z. B. ein Textless-Poster): p5assets schaut einmal am Tag nach, zeigt „Neu“ und benachrichtigt dich. Nichts wird von selbst übernommen.

### Papierkorb & Aufräumen
Ersetzte oder gelöschte Poster bleiben **30 Tage im Papierkorb** (höchstens 2 GB). Nach jeder Aktion bietet ein Hinweis
„Rückgängig“ an; das Papierkorb-Symbol in der Kopfzeile öffnet die ganze Liste. **Verwaiste Ordner** (Poster ohne Titel in Plex,
Sonarr oder Radarr) kannst du aufspüren und in den Papierkorb verschieben; Titel, die Sonarr oder Radarr
noch kennen, bleiben geschützt.

<table>
<tr>
<td width="50%"><img src="docs/images/cleanup.png" alt="Papierkorb"><br><sub>Papierkorb mit Wiederherstellen</sub></td>
<td width="50%"><img src="docs/images/orphans.png" alt="Verwaiste Ordner"><br><sub>Verwaiste Ordner aufräumen</sub></td>
</tr>
</table>

### Benachrichtigungen
Nach einem Scan meldet sich p5assets per **Discord, Telegram oder ntfy**, und zwar nur in zwei Fällen:
neue Titel unter „In Plex, Poster fehlt“ (eine Nachricht, Coming-Soon-Titel sind markiert, zum Beispiel „4 new titles without poster, 2 of them Coming Soon“) und
Fehler beim Scan (einmal pro Fehler). Die Nachrichten selbst sind immer englisch. Der erste Scan legt nur den
Ausgangsstand fest. Du richtest die Benachrichtigungen bei der Einrichtung ein (Schritt überspringbar) oder später in den Einstellungen; eine Testnachricht zeigt, ob alles ankommt.

<img src="docs/images/settings-notifications.png" alt="Benachrichtigungen" width="560">

### Logs, Neuigkeiten, Mobil
- **Log-Seite** (Symbol `>_`): Live-Log mit Suche, Level-Filter und Download; die Gruppe „Probleme“ fasst wiederholte Warnungen und Fehler zusammen. Bei neuen Warnungen oder Fehlern leuchtet das Symbol auf und zeigt die Anzahl. Tokens und API-Keys landen nie im Log.
- **Neu in diesem Update**: Nach einem Update zeigt dir p5assets, was neu ist, und bietet an, neue Funktionen gleich einzurichten (später jederzeit über „Neuigkeiten“ in der Fußzeile).
- **Als App** auf iPhone und iPad (Teilen → Zum Home-Bildschirm), mit kompakter Kopfleiste und großen Tippflächen; die Einstellungen sind dort eine gruppierte Liste (am Desktop eine Seitenleiste).
- **Tastaturkürzel:** `/` springt ins Suchfeld, `Esc` leert es, in der Poster-Vorschau blätterst du mit `←`/`→` durch die Filme. Ein Klick aufs Logo führt immer zur Startseite.

<table>
<tr>
<td width="50%"><img src="docs/images/alert.png" alt="Log-Symbol mit Alarm"><br><sub>Log-Symbol mit Alarm und Hinweis im Dashboard</sub></td>
<td width="50%"><img src="docs/images/mobile.png" alt="Mobile Ansicht"><br><sub>Mobil / iPhone</sub></td>
</tr>
</table>

## Schnellstart (Docker Compose)
```yaml
services:
  p5assets:
    image: ghcr.io/p5lukas/p5assets:latest
    ports: ["8484:8080"]
    environment: { PUID: 99, PGID: 100, UMASK: "002", TZ: Europe/Berlin }
    volumes:
      - ./config:/config
      - /pfad/zu/kometa/assets:/assets          # Welt 1 (z. B. HD) – muss dein Kometa asset_directory sein
      - /pfad/zu/kometa/assets-4k:/assets-4k    # optional: Welt 2 (4K)
    restart: unless-stopped
```
Öffne dann http://localhost:8484 und geh die Einrichtung durch (Plex, Welten, Sonarr/Radarr, API-Keys).
Die Assets-Ordner müssen **beschreibbar** eingebunden sein. Die Ordnernamen leitet p5assets aus dem Medienpfad in Plex bzw.
Sonarr/Radarr ab – genau so sucht Kometa nach Assets.

Aus dem Quellcode: `docker compose up -d --build`.

## Unraid
1. Bring das Template **und das Icon** auf den Server. Am einfachsten geht das über die Netzwerkfreigabe (klappt auch bei einem privaten Repo):
   `unraid/p5assets.xml` → `\\<Unraid-IP>\flash\config\plugins\dockerMan\templates-user\my-p5assets.xml`
   (Alternativ bei einem öffentlichen Repo per Terminal:
   `wget -O /boot/config/plugins/dockerMan/templates-user/my-p5assets.xml https://raw.githubusercontent.com/p5lukas/p5assets/main/unraid/p5assets.xml`)
2. *Docker → Add Container* → unter *User templates* das Template **p5assets** wählen.
3. Pfade setzen: **Config** (z. B. `/mnt/user/appdata/p5assets`), **Assets 1** (dein Kometa-`asset_directory`),
   bei Bedarf **Assets 2** (z. B. 4K). Nicht benötigte Assets-Pfade lässt du leer.
4. Der Host-Port ist standardmäßig **8484**. Ist er belegt, änderst du nur den Host-Port, nicht den Container-Port 8080.
5. WebUI öffnen und die Einrichtung durchgehen. Als Plex-URL trägst du `http://<Unraid-IP>:32400` ein.

### Image-Tags
| Tag | Quelle | Zweck |
|---|---|---|
| `:latest` | Branch `main` | stabil (Template und Compose-Datei nutzen diesen Tag) |
| `:dev` | Branch `dev` | Neues testen |
| `:0.11.0` | Git-Tag `v0.11.0` | feste Version |
| `:sha-…` | jeder Build | Fehlersuche |

Template und Compose-Datei nutzen `:latest` (Branch `main`). Neueste Funktionen testest du, indem du im Container-Formular das Feld *Repository* auf `ghcr.io/p5lukas/p5assets:dev` stellst; für eine feste Version nimmst du einen Versions-Tag wie `ghcr.io/p5lukas/p5assets:0.11.0`.

> Ist das GHCR-Paket privat, braucht Unraid einen Login: `docker login ghcr.io -u p5lukas` mit einem Token, das **nur** `read:packages` darf.

Gebaut wird per GitHub Action (`.github/workflows/docker.yml`) bei jedem Push auf `dev` bzw. `main`.
Dateien werden mit `PUID=99` / `PGID=100` (nobody/users) geschrieben.
Updates: Container in Unraid per *Force Update* aktualisieren.

## Speicherbedarf in `/config`
| Ordner | Inhalt | Größe |
|---|---|---|
| `config.json` | Einstellungen, Zugangsdaten (Token/API-Keys, nie im Log) | klein |
| `cache/thumbs-v3` | Vorschaubilder für schnelle Listen | höchstens 600 MB, wird automatisch bereinigt |
| `trash` | Papierkorb mit Rückgängig-Funktion | höchstens 2 GB, 30 Tage |
| `builder` | Poster-Builder: Look jeder Serie, Bilder vom eigenen Rechner | einige MB pro Serie, 30 Tage nach Wegfall des Titels aufgeräumt |
| `styles.json` | Vorlagen des Poster-Builders und Standard-Look | klein |
| `changes.jsonl`, `changes` | Verlauf der Poster-Änderungen (die neuesten 5000) mit kleinen Bildern | einige MB |
| `watch.json` | mit „Später suchen“ markierte Titel | klein |
| `cache/dims.json`, `history.json`, `logs` | Bildgrößen, Abdeckungsverlauf, Log | klein |

## Anmeldung & Passwort zurücksetzen
Auf Wunsch schützt du p5assets mit **Benutzername und Passwort** (Einrichtungsschritt „Anmeldung“ oder später in den Einstellungen).
Das Passwort wird nur als Hash (scrypt) in `/config/auth.json` gespeichert. Die Anmeldung gilt auf Wunsch 30 Tage, und nach mehreren
Fehlversuchen gibt es eine Wartezeit. Die Anmeldeseite übernimmt die Farbe der zuletzt benutzten Welt.

<table>
<tr>
<td width="50%"><img src="docs/images/login.png" alt="Anmeldeseite"><br><sub>Anmeldeseite (nach einem falschen Passwort: kleine Terminal-Überraschung, abschaltbar)</sub></td>
<td width="50%"><img src="docs/images/settings-auth.png" alt="Einstellungen: Anmeldung"><br><sub>Einstellungen → Anmeldung</sub></td>
</tr>
</table>

**Passwort vergessen?** Mit Zugriff auf den Server gibt es drei Wege:
1. `docker exec -it p5assets python -m app.auth reset` – neues Passwort setzen oder die Anmeldung ausschalten (`python -m app.auth status` zeigt den aktuellen Zustand).
2. Die Umgebungsvariable `P5_AUTH_RESET=1` setzen und den Container neu starten: Die Anmeldung wird zurückgesetzt (danach die Variable wieder entfernen und die Anmeldung neu einrichten).
3. Die Datei `/config/auth.json` löschen.

## Hinweise
Ohne eingeschaltete Anmeldung kann jeder im Netzwerk p5assets bedienen – betreib es dann nur im Heimnetz oder hinter einem Reverse Proxy mit Login.
Greifst du über das Internet zu, nutz zusätzlich `https://` (Reverse Proxy), damit Passwort und Sitzung verschlüsselt übertragen werden.
Tipp: p5assets gehört nicht direkt ins offene Internet (keine Portfreigabe am Router). Besser erreichst du es per VPN (z. B. WireGuard/Tailscale) oder hinter einem Reverse Proxy mit `https://`.
Plex-Token, API-Keys und Zugangsdaten für Benachrichtigungen liegen in `/config/config.json` und werden nie ins Log geschrieben.
Der Webhook für Sonarr/Radarr funktioniert ohne Anmeldung (sie können sich nicht anmelden); sein geheimer Schlüssel steckt in der Adresse, gib sie also nicht weiter. Ausschalten oder neuen Schlüssel erzeugen kannst du unter Einstellungen → Bibliotheken.
Verbindungen zu Plex, Sonarr und Radarr im Heimnetz akzeptieren selbstsignierte Zertifikate (üblich bei `https://` im LAN); die Online-Suche und Benachrichtigungen ins Internet nutzen die normale Zertifikatsprüfung.

Die Tests (`pytest`) laufen in der GitHub Action vor jedem Image-Build.

## Lizenz
p5assets steht unter der [GNU General Public License v3.0](LICENSE) (GPL-3.0): Du darfst den Code nutzen, ändern und weitergeben.
Abgeleitete Werke, die du verbreitest, müssen ebenfalls unter der GPL-3.0 stehen und ihren Quellcode offenlegen.
Das Projekt ist unabhängig von Plex, Sonarr, Radarr, Kometa, TMDb, TVDB, fanart.tv und ThePosterDB und nicht mit ihnen verbunden.
