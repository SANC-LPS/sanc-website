# CLAUDE.md

Rules for Claude Code sessions in this repo, local and cloud alike. Read this
before changing anything.

**Work queue:** see [`ROADMAP.md`](ROADMAP.md). When Abe says "work the roadmap",
follow the rules at the top of that file.

## What this repo is

`secondadamnewcreations.com` — the static site for **Second Adam & the New
Creations** (SANC), the biblical indie rock solo project of Abram Germano
("Abe"), from Poughkeepsie, New York.

Netlify builds and deploys it **on merge to `main`**. There is no staging
environment: what lands on `main` is what the public sees.

## The build

`netlify.toml` sets `publish = "."` — the repo root *is* the document root, so
every file here is public unless a redirect hides it. Its build command, which
is also `npm run build`:

```
node build-merch.js && node build-music.js && node build-lyricvideo.js && node build-studio.js && node build-sitemap.js && npx @11ty/eleventy
```

Order matters. Each step depends on the one before it:

| Step | Reads | Writes |
|---|---|---|
| `build-merch.js` | `merch.json`, `site.json`, `music.json` | `merch/index.html`, and stamps the `MERCH-STRIP`, `WATCH`, `FREE-SONG` and `TIP` blocks into `index.html` |
| `build-music.js` | `music.json` + `merch.json` + `site.json` (tip link) | `music/<album-id>/index.html`, one page per album |
| `build-lyricvideo.js` | `tools/content/lyrics/`, `merch.json`, `music.json`, `tools/content/config.json` | `lyric-video/lyrics.json` (read by the unlisted `/lyric-video/` phone page) |
| `build-studio.js` | `merch.json`, `music.json`, `tools/content/config.json` | `studio/data.json` (read by the unlisted `/studio/` content page) |
| `build-sitemap.js` | `music.json`, `blog-src/posts/`, files on disk | `sitemap.xml` |
| Eleventy | `blog-src/` | `blog/` (gitignored — it is build output) |

Generated regions are fenced with `<!-- NAME:START … NAME:END -->` markers.
**Never hand-edit inside those markers** — edit the data and rebuild.

`index.html` is both a source file and a build target: it is checked in and
edited directly, but the three marked blocks inside it are stamped by
`build-merch.js`.

## Data: the sources of truth

Never duplicate a fact between files. If two pages show the same thing, it is
because they read the same record.

- **`merch.json`** — products (name, **price**, description, images, **Etsy
  URL**, status, sort order, type) and albums (title, year, cover art, the
  `smartUrl` Stream/Buy link, and the per-service `stream` links). This owns
  every merch fact *and* every album link, including the ones the album pages
  show. Product `status` is `live`, `coming-soon` or `retired`; only `live` and
  `coming-soon` render.
  An album may carry `bandcampEmbed` (`albumId`, digits from Bandcamp's own embed code, and the album `url`): `build-music.js` draws a Bandcamp player on that album's page, under the Stream button and above the track list (dark colours chosen by us); no `bandcampEmbed`, no player. Do not put the Bandcamp link in `stream.bandcamp` just to show a player: any `stream` link replaces the "Spotify, Apple Music, Bandcamp..." note with a row of only the links that are filled.
- **`music.json`** — editorial copy only: track lists, blurbs, meta
  descriptions, release dates and types, art credits, pull-quotes. It joins to
  `merch.json` on the album `id`. Titles, years and covers are **not** repeated
  here.
- **`site.json`** — site settings for the home page: `video` (the Watch
  section's `youtubeId`, `title`, `published`, `source` feed, `fetched` date)
  and `freeSong` (`url`, `note`). An empty `freeSong.url` omits the whole call
  to action rather than shipping a dead button.
- **`lib/tip.js`** — validates `site.json` `tip` and returns the link (or null),
  shared by `build-merch.js`, `build-music.js` and `blog-src/_data/tip.js`.
- **`lib/tipjar.js`** — validates `site.json` `tipJar` (heading, line, `sessions` of title/date plus `id` (a protected song in private Blobs, see Protected audio) or the older `file` in `site-audio/`) and returns the busker tip jar, or null (the drawn street scene is `lib/tipjar-scene.js`; the coffee shop and church rooms are `lib/tipjar-coffee.js` and `lib/tipjar-church.js`, sharing performers, patrons, banner and kids from `lib/tipjar-parts.js`, picked by `lib/tipjar-scenes.js`). `tipJar.scene` (street/coffee/church) and `tipJar.performer` (punk/emo/skater/metal, every room) pick the room; any other value stops the build. `tipJar.palette` (`accent`, `paper`, `tint`, each `#rrggbb` or empty) recolours a room: accent replaces the gold, paper is the banner colour (must have 7:1 contrast with the black lettering), tint washes the picture; applied in `lib/tipjar-scenes.js`; bad values stop the build. `tipJar.guests` (name, `agreed` = date the artist agreed (for a sign-up, the date they accepted the terms), `tipUrl`, scene/performer/palette, optional `logo` in `site-img/guests/`, sessions; `hidden: true` skips an entry) adds the artist switcher: SANC plays first, each guest has their own banner, room, tip link and sessions, scenes sit in inert `<template>`s. In the coffee shop and church the performer stands, bows and walks off, the next one walks in and sits (`CHANGE_CSS` in `lib/tipjar-parts.js`, timed 2.6 s out and 1.7 s in by the script in `build-merch.js`); the street corner, or reduced motion, uses a short fade. An entry with no `agreed` date or no session stops the build. `build-merch.js` stamps it into the `TIPJAR` block of `index.html`. It renders only with `tip.url` set and at least one session; a broken session stops the build.
- **`collective.json`** + **`lib/collective.js`** — the collective: Biblical indie rock artists who have signed up (`members[]` of `id`, `name`, `joined`). Abe keeps the list alone. A `tipJar.guests[]` entry must carry a `collectiveId` that is on this list or the build stops. Names only: the repo is public, so no emails or phone numbers. Edited in `/admin/` under Home page settings, "Collective members".
- **BIR Open Mic page** (named by Abe, 2026-12-19; `/open-mic/`, written by `build-merch.js` into `open-mic/index.html`, gitignored build output) — the same tip jar block as the home page on a page of its own, with the home page's head styles, nav and footer cut from `index.html` at build time. Always written (the home nav links to it); without a jar it says sessions are coming and carries `noindex`; `build-sitemap.js` lists it only when it carries the jar.
- **Tools login** (`netlify/edge-functions/tools-gate.js`, `tools-login.js`, shared `netlify/edge-lib/session.js`; pages `login/` and `portal/`) — ROADMAP item 13. `/admin/`, `/studio/`, `/lyric-video/` and `/portal/` (and every file under them) need a session cookie, else the visitor goes to `/login/`. One password for Abe only. The password and the cookie-signing secret are Netlify environment variables `TOOLS_PASSWORD` (12+ characters) and `TOOLS_SESSION_SECRET` (32+ characters), set by Abe in Netlify, never in the repo; if either is missing or too short the gate serves nothing (503), by design. Sessions last 14 days. Login and logout are `<form method="post">` (not links) so `check:links` stays happy.
- **Protected audio** (`netlify/edge-lib/audio.js`, functions `audio-token.mjs` route `/api/audio-token` and `audio.mjs` route `/api/audio/*`; ROADMAP item 24, built 2026-12-19) — a tip jar session is `{ title, date, id }` (a song in the private Netlify Blobs store `audio`, never in the repo) or the older `{ title, date, file }` (a public file in `site-audio/`; these still play and are still checked on disk by `lib/tipjar.js`). A song is stored in 2 MiB pieces `a/<id>/<n>` plus a manifest `a/<id>/m`. The page script (`build-merch.js`) sees `data-src="private:<id>"`, asks `/api/audio-token?ids=` for links (3 hours, signed with `TOOLS_SESSION_SECRET`; only a request from this site, which includes the embed because the embed page is served from here), then plays `/api/audio/<id>.<expiry>.<sig>`, which answers Range requests one piece at a time (206, at most 2 MiB, so it stays under the ~6 MB function limit; Safari needs this). No download button, no file name, no listing. **No limit on how long anyone listens** (Abe's decision); playback keeps going when the page is hidden (another tab, the tip link) and stops after 2 hours hidden (Abe, 2026-12-21; `BG` in the tip jar script in `build-merch.js`; coming back to the page cancels the timer; a Spotify tab on the small player is closed at the same time). Uploads: the dashboards and the artist publish flow write to the audio store and commit only the id to `site.json`; removing a song deletes its audio. Honest limit: a song that can be played can be recorded; the links are issued on a header check that a script can fake, so this stops casual downloading, hotlinking and bulk scraping of the repo, not a determined person; and the old public files stay in git history. The player gets a new link before a song if fewer than 90 minutes are left, on a playback error gets a new link and resumes (tested only with a simulated error), and takes the previous song's audio off the player when it has no link for the new one. `/admin/` lists the `id` field so a CMS save keeps it. Cost lands on Netlify credits (estimate in ROADMAP item 24). **Library and set list (ROADMAP item 25, part 2):** `tipJar.sessions` / a guest's `sessions` are the library; optional `setList` (ids, ordered) is what plays (none = every session, newest first; empty or unknown id stops the build; `lib/tipjar.js` `applySetList`; `sessions.newest` is the date shown as "Set list last updated"). Dashboard and artist page actions `setlist` change it live on their own; a new song joins the end when published; `setListDrop` refuses removing the last set-list song while others sit in the library. Abe approves only new songs. **Long songs (ROADMAP item 25, part 1):** an upload is cut into pieces of exactly 2 MiB (`MAX_CHUNK_BYTES`; the last may be shorter and is flagged `last`) that `putPiece` writes straight to `a/<id>/<n>`, so finishing only checks the pieces and writes the manifest (`finishPieces`); the manifest `live: false` keeps an artist's song out of `/api/audio-token` and `/api/audio` until Abe publishes it (`setLive`), and Abe previews it through `/api/tools-guests?audio=` in range slices. A piece is refused for an id that already has a manifest. Unfinished uploads leave unused pieces behind (not tidied). Not tested on a real deploy: streaming through Netlify, Safari on a phone.
- **Street scene skater** (`lib/tipjar-scene.js` `skaterSvg`/`skaterCss`, trigger in the tip jar script in `build-merch.js`) — Abe's idea (2026-12-19): once per page visit, at a random moment 5 to 20 seconds after the music starts playing (cancelled by pause, never when reduced motion is on, only in the street room), a skater rolls along the sidewalk, lands a 360 flip (crouch, tail pop, front-foot flick, knees tucked while the board flips and spins a full turn, catch, bent-knee landing; drawn at 0.82 scale in a lane at y 316 so he matches the watchers), throws a pile of cash into the guitar case, and four onlookers get cloud bubbles with a heart. The script puts class `tj-skating` on the `<svg>` for 6.5 s; everything is CSS keyframes over `SK_D` = 6 s. Hearts and cash are drawn shapes (no emoji; client JS stays ASCII).
- **Player on every page, and page switching** (`site-js/player.js`, loaded with `<script src="/site-js/player.js" defer>` by the home, BIR Open Mic, merch, album, blog, signal and 404 pages; Abe, 2026-12-21) — the home page and `/open-mic/` carry the full jar; every other page loads this script, which fetches `/open-mic/player.html` (the same jar block, written by `build-merch.js`, gitignored), parks it in `#sanc-player-host` with class `tj-parked` (only the floating player shows) and runs its script. No jar, no player. **Page switching:** a click on a link to another public page fetches it, swaps the head styles/meta and the body, and moves the one `#tip-jar` node (so the `<audio>` is never torn down) into the new page's `#tip-jar` place (home, `/open-mic/`) or back into the holder; page scripts are re-created so they run again (they must stay self-contained IIFEs with no `DOMContentLoaded` or top-level `const`/`let`); any failure, a non-HTML answer or a path in `NOT` (`/join/`, `/artist/`, `/embed*`, `/portal/`, `/admin/`, `/studio/`, `/lyric-video/`, `/login/`, `/api/`), files with an extension, `target`, `download`, `data-nopjax`, other hosts and modifier-clicks fall back to a normal load. Back/forward work through `popstate`. A Spotify tab open in the small player restarts when the jar moves between a jar page and another page. A new public page template needs the script tag. Not the embed, tools, join or artist pages. Tested in Chromium only (a generated tone, not real audio; no phone, no Safari).
- **After a set (Abe, 2026-12-21)** — when more than one artist is on the open mic, a quiet button ("After a set: ..." in the jar under the set list and in the small player) cycles what happens when a set list ends (the `adv` hook in the tip jar script in `build-merch.js`): **next artist** (default; the Next button on the last song does the same, with in-set Shuffle on a set ends when every song has played), **shuffle everyone** (a random artist, then a random song of theirs), or **repeat this artist** (the old behaviour). The pick is kept in `localStorage` key `sanc-end`. With only SANC on the open mic there is no button and it repeats. Tested in Chromium with a generated tone and sample guests (not real audio, not a phone).
- **Admin menu** (`site-js/admin-menu.js`, loaded with `<script src="/site-js/admin-menu.js" defer>` by the home, BIR Open Mic, merch, album, blog, signal and 404 pages; not the embed) — when the tools login set the marker cookie `sanc_in=1` (no secret; `netlify/edge-lib/session.js` `hintCookie`, set on login, cleared on logout) the script draws a hamburger in the upper right (last item of the page's nav; just under the nav when the nav runs off a narrow screen) with Back to the website, Dashboard, Tip jar, Guest artists, Studio, Lyric video, Site editor and Log out (a POST form to `/api/tools-logout`), and hides the Log in link. The marker only chooses what is drawn; every linked page stays behind the login. A new public page template needs the script tag. Every tools page also carries it (dashboard, Tip jar, Guest artists, Traffic, Studio, Lyric video, and `/admin/` with `data-corner="bottom"` so it sits clear of Decap's own header); the first menu item is Back to the website.
- **Tip jar dashboard** (`portal/tip-jar/index.html`, `netlify/functions/tools-tipjar.mjs`, route `/api/tools-tipjar`) — the branded page for adding and removing tip jar sessions, behind the tools login (it sits under `/portal/`; the function checks the same `sanc_tools` cookie itself). Each Publish or Remove is one commit straight to `main`, made with the Netlify environment variable `TOOLS_GITHUB_TOKEN` (a fine-grained GitHub token for this repo only, Contents: read and write, set by Abe in Netlify, never in the repo or chat); without it the page says saving is not set up. The audio goes into the private `audio` Blobs store and only its `id` is committed to `site.json` `tipJar.sessions`. Songs go up in 2 MiB pieces (`song-chunk`, then `song-finish`), up to 150 MB, so an hour-long live set fits; the older single-request `add` (4 MB) still works. It also holds the "How the jar looks and reads" form (room, performer, heading, line, button text, three colours; action `look`, same rules as `lib/tipjar.js` including the 7:1 banner contrast), with a preview drawn from `portal/tip-jar/previews/<scene>-<performer>.json` (build output of `build-merch.js`, gitignored; the banner colour is a stand-in `#fe00fe` the page swaps). Guest artists are still edited in `/admin/`.
- **Guest artists dashboard** (`portal/guests/index.html`, `netlify/functions/tools-guests.mjs`, route `/api/tools-guests`; behind the tools login, same cookie check, same commit-to-`main` method and `TOOLS_GITHUB_TOKEN` as the tip jar page, sharing `commitChange` from `tools-tipjar.mjs`) — one card per artist (the collective list `collective.json` joined to their `tipJar.guests` entry: Website, room/songs, Delete this song, Hide from the open mic, Take songs off the open mic, and one **Remove from the BIR Open Mic app** that drops guest and member in one commit, action `artist-remove`; artists join the collective when Abe approves their sign-up, there is no hand-add form (removed 2026-12-19; the `member-add` action is still in `tools-guests.mjs`); names only) and `tipJar.guests` (banner name, `agreed` date, tip link, button text, room, performer, line, hide; hide). Abe cannot add songs for anyone (decided 2026-12-19: each artist uploads their own music; `song-add` is refused; Abe can still hide or remove). Rules match `lib/tipjar.js`, so a dashboard save cannot stop the build: a guest with no song is always saved hidden and shown again when the first song arrives; a member who is a guest cannot be removed. Logo and palette are not on this page yet (still `/admin/`); an existing guest's logo and palette are kept when it is edited here.
- **Artist sign-up** (`join/index.html`, `netlify/functions/artist-signup.mjs`, route `/api/artist-signup`, shared `netlify/edge-lib/artists.js`; ROADMAP item 21, step 1) — a public, `noindex`, unlinked wizard at `/join/` (welcome, terms to accept, name/email/password, thanks). **Closed until Abe opens it** with the toggle on the Guest artists dashboard page. A sign-up is a request only: status `pending` until Abe approves it on the dashboard, which adds the artist's name and sign-up date to `collective.json` (never the email). Accounts live in **Netlify Blobs** (private store `artists`, package `@netlify/blobs`), not in the repo, because the repo is public: name, email, a salted PBKDF2 hash of the password, and the terms acceptance (version, hash of the exact text, time). The terms text is `TERMS` in `artists.js`; changing a word means bumping `TERMS_VERSION`. No email is sent. **Step 2 (artist sign-in, built):** `artist/index.html` (public, `noindex`) and `netlify/functions/artist.mjs` (route `/api/artist`): sign in with email and password (cookie `sanc_artist`, 7 days, signed with `TOOLS_SESSION_SECRET`; 5 wrong tries lock the account 15 minutes), then a wizard for an **approved** artist: banner profile (name, https tip link, button text, room, performer, line) and several songs chosen at once (up to 20, a repo safety ceiling; mp3/m4a/ogg/wav, 150 MB each (a one-hour set is about 58 MB), cut by the page into pieces of exactly 2 MiB that are written straight into private storage as they arrive, because functions take about 6 MB; the file type is checked by its first bytes). The page counts the set in minutes (the browser measures each song; `SET_MINUTES` = 60, a coffee-shop set) and only tells the artist to ask Abe past an hour; nothing is blocked. Before Publish the artist presses **Send to Abe for review** (`submit-review`, sets `readyAt`); Abe's card shows Ready for review / Still setting up. Everything an artist saves stays **private in Blobs**. On the Guest artists dashboard Abe sees each approved artist's profile, plays each song, then **Publish to the site** (`signup-publish`, needs the date the artist agreed; it is filled in with the date they accepted the terms): the audio is copied into the private `audio` store (only what that request created is deleted if the commit fails) and one commit adds the `tipJar.guests` entry with song ids. **Step 3 (built, then changed by Abe 2026-12-19):** Abe approves an artist and publishes the first set (the dashboard asks him to confirm he sent the artist a small test payment through their tip link and checked privately that it is theirs; `signup-publish` needs `tipVerified: true`). After that, only the room and performer, and removing one of their own songs, go live on their own (each one commit to `main`, `liveEdit` in `artist.mjs`, using `TOOLS_GITHUB_TOKEN`, touching only their own `tipJar.guests` entry and `site-audio/` files; at least one song must stay; Abe's hide is never undone). **Links (Abe, 2026-12-20):** an artist may add up to three links (`profile.links`, each a label of 1 to 30 characters and an https address) shown under their tip button while they are on stage (`tipJar.guests[].links`, validated in `lib/tipjar.js` `parseLinks` and `edge-lib/artists.js` `validateLinks`). They can also be entered on `/join/` (kept on the account as `signupLinks`, shown on the pending sign-up card for Abe to check before he approves, and used to pre-fill the artist's banner form). Before publish they travel with the profile; once live a change is part of `acct.request` and Abe sees each address on the Guest artists page and approves it with the rest (`signup-request` applies `links`; a request from before this change has none and leaves the live links alone). **Terms v10:** a live version of a song the artist has the rights to is also fine (Abe, 2026-12-20). Everything else waits for Abe: a new song stays private in Blobs (`pending: true`) until he listens and presses Publish this song (`signup-song`), and a change to the banner name, line, button text or tip link is kept as `acct.request` while the live values stay as approved; he approves or rejects it (`signup-request`), and an approved tip link change needs the test payment again. Abe moderates from the Guest artists page: Hide/Show (`guest-hide`), remove a song (deletes the file), remove a guest. He cannot edit or add songs for an artist who runs their own page (`guest-save` and `song-add` are refused for everyone: guests come only from sign-up and Publish, and the hand-add form is gone, Abe 2026-12-19). Not built: email, artist password reset, the embed tool. Abe decided (2026-12-19) to run on a handshake among Biblical indie rock artists and skip a legal review for now; revisit it if the project grows beyond that footprint.
- **Waiting for you** (ROADMAP item 23, part C; `waitingList` in `netlify/edge-lib/artists.js`, `GET /api/tools-guests?waiting=1`) — a card at the top of the Guest artists page and a gold count on the admin menu button list what is in Abe's court: a new sign-up, a first set sent for review, new songs to hear, a banner/tip-link change request, a website request. Artist name and kind of action only (no email, password or tip link). Behind the tools login; works without `TOOLS_GITHUB_TOKEN`. The two hand-sent emails are not counted. **Part A (built, the daily ping):** `GET /api/waiting` (`netlify/functions/waiting.mjs`) returns the same list (`{checked, count, items}`) to a bearer token only; Abe makes the token with **Make a new token** in the "Daily ping in Claude" card on the Guest artists page (action `ping-token`; shown once, only its SHA-256 hash is kept in Blobs store `artists` key `pingToken`; a new token cancels the old). Abe saves the token for the host `secondadamnewcreations.com` through the secure credential form, never in chat, and a Claude scheduled task reads `/api/waiting` and pings his phone. **Hourly, new items only (Abe, 2026-12-21):** every item carries `at` (the ISO time it appeared: sign-up `createdAt`, `readyAt`, `request.at`, `siteRequest.at`, a song's `addedAt`, set when the artist uploads; a pending song from before that field has no time and is never counted as new), and `GET /api/waiting?since=<minutes>` (1 to 1440) adds `newCount` and `newItems`, the items from that window; the task runs hourly with `since=75` and pings only for `newItems`.
- **Traffic counting** (`netlify/edge-lib/traffic.js`, `netlify/functions/traffic-event.mjs` route `/api/traffic-event`, `netlify/functions/tools-traffic.mjs` route `/api/tools-traffic`, page `portal/traffic/index.html`; Abe's plan, 2026-12-19) — the tip jar script (`build-merch.js`) posts `{t: play|tip, host, artist}` once per artist per page view for a play and on every tip-button tap. `host` is `sanc` on this site, the `?host=` member id in the embed, or `embed` when the embed names no host (`window.TJ_HOST`). Counts only, in Netlify Blobs store `traffic` (one key per UTC day, `day/YYYY-MM-DD`, conditional writes with retry; 400 distinct host/artist pairs a day at most): no IP, cookie or visitor id is kept. A tip click is a tap, not a confirmed tip. Visits with the admin marker cookie `sanc_in=1` are not counted. The Traffic page (behind the tools login, linked from the dashboard and the admin menu) shows totals by site and by artist for 7/30/90/366 days and a **Copy report** button; names come from the public `collective.json`.
- **Wording: collective members are not added to the collective** (Abe, 2026-12-19) — everyone invited into the open mic app is already a member of the Biblical indie rock collective. Signing up and approval only add them to the BIR Open Mic app. Say "signed up for the BIR Open Mic" or "on the open mic app", never "added to the collective" or "join the collective", in anything an artist or Abe reads. The data file stays `collective.json` and the code keeps its names (`member-*`, `collectiveId`); only the words people see change.
- **Host and guest on the BIR Open Mic** (Abe's wording, 2026-12-19) — the distinction is only where the player lands. The collective member whose website runs the open mic (the `?host=<member id>` in the embed, SANC on this site) is the **host** and plays first; every other published artist is a **guest** in that host's set. Hosting follows where the app is put (the member's login and their site), nothing more. Moderation is not shared: only Abe, as moderator of the tools, has authority to hide or remove anyone, based on adherence to the confession. Being a collective member is a yes or no; being a guest or host only describes who is playing on which site.
- **BIR Open Mic embed** (`/embed/`, written by `build-merch.js` into `embed/index.html`, gitignored build output, `noindex`, not in the sitemap; ROADMAP-style step 1 of the embed tool) — the tip jar on a bare page that collective members put on their own sites in an iframe: `<iframe src="https://secondadamnewcreations.com/embed/?host=<member id>">`. `?host=` puts that member first (SANC otherwise); every published artist is in the picker. Only sites listed in `collective.json` `members[].site` (a plain host name, validated in `lib/collective.js`) may frame it: the page carries them in `<meta name="embed-hosts">` and `netlify/edge-functions/embed-frame.js` turns that into `Content-Security-Policy: frame-ancestors` and drops the site-wide `X-Frame-Options`. The embed page tells the framing page its height (`postMessage` `{type:'bir-open-mic', height}`), and the snippet on `/artist/` (card "Put it on your own site", with the artist's own `?host=` id) resizes the iframe from it, so there is no scrollbar. An artist asks for their own site with `site-request` (kept as `acct.siteRequest`, nothing goes live); Abe allows it on the Guest artists page (`signup-site`, which sets `members[].site`; `acct.site` mirrors it). The sign-up, artist and embed-guide pages each carry a row of links back to the site (Home, Music, Merch, Blog, BIR Open Mic) under the SANC brand. The public, `noindex` guide for artists is `/embed-guide/` (`embed-guide/index.html`). The Guest artists dashboard sets each member's `site` (a Website button on the member's row, and an optional field when adding; `member-site` action; a pasted `https://` and trailing slash are trimmed, anything else not a plain host name is refused; empty clears it).
- **`lib/newsletter.js`** — validates `site.json` `newsletter` (`url`, `label`) and returns the email signup link (or null), used by `blog-src/_data/newsletter.js`. An empty `url` renders no signup box on the blog.
- **`lib/stream-services.js`** — the streaming service list and its render
  order, shared by `build-merch.js` and `build-music.js` so the two pages can
  never disagree.
- **`blog-src/`** — blog post Markdown and templates. `blog/` is output.

Swapping the featured video is a one-line edit to `site.json` →
`video.youtubeId` (plus `title`/`published`) and a rebuild. No template changes.

## Working rules

**Never push to `main`, never merge, never deploy.** A merge to `main` is a
production deploy, and that call is Abe's alone.

- **Cloud sessions:** work on a branch and open a pull request for Abe to
  review and merge. Never push to `main` even when asked to "commit" — commit
  to the branch.
- **Local sessions:** commit when asked; do not push unless Abe says to.
- **Never invent a fact.** URLs, prices, track names, release dates, video IDs,
  Etsy listing links — use only what is already in the repo or what Abe gives
  you in the conversation. If you need one and do not have it, ask. A plausible
  guess is worse than a blank, because a blank is visibly missing and a wrong
  price is not.
- **Prices must match the Etsy listings exactly.** `merch.json` is the only
  place a price is written; if it disagrees with Etsy, Etsy wins and Abe
  decides the correction.
- **Lean testing.** While working, run only the checks that touch what you
  changed. Run the full build plus the validators **once, at the end**.
- Keep changes scoped to what was asked. Do not reformat, "tidy" or upgrade
  things along the way.

## Reporting

Put the specifics **in the final summary**, not only in command output Abe
would have to scroll back through. A summary should carry the actual tables,
figures, URLs, prices, file names, validation results, and the branch/PR or
commit hash. "Validated and all green" is not a report; the numbers are.

If something was skipped, blocked or only partly done, say so plainly and say
why. If a count or an assumption in the request turned out to be wrong, correct
it explicitly rather than quietly working around it.

## Checks to run before finishing

```
npm run build        # the full build, exactly what Netlify runs
npm run check        # JSON-LD validator + sitemap/link 200 check
```

- `npm run check:jsonld` — every JSON-LD block parses, `@context` is
  schema.org, every node has an `@type`, every `@id` reference resolves on its
  page, dates are ISO 8601, and `url`/`sameAs`/`image` values are absolute
  https.
- `npm run check:links` — serves the repo root the way Netlify does and
  confirms every `sitemap.xml` and `blog/sitemap.xml` URL, and every local
  asset referenced by a built page, returns 200.
- **Render checks** — desktop 1440 and mobile 375 — whenever a change is
  visible. These need a Chrome/Chromium binary and are the one check that is
  not guaranteed in a cloud session; see below.

Both `check:*` scripts are dependency-free Node and need no network.

## Running on a fresh machine (cloud)

Verified from a clean tree with an empty environment:

- **Node 18+** (Eleventy 3 requires `>=18`; developed on Node 22). npm 10.
- `npm ci` — installs 136 packages (~25 MB) from `package-lock.json`. Two
  direct dev dependencies, `@11ty/eleventy` and `markdown-it`, plus `@netlify/blobs` (used only by the
  sign-up functions). The site itself ships no JavaScript from `node_modules`.
- **No environment variables and no secrets are required**, for the build or
  the checks. Nothing in the build reads `process.env` or touches the network.
- The build is deterministic: a fresh machine produces byte-identical output.

What will **not** work in a bare cloud container is the **render check** —
there is no browser installed by default, and this repo does not depend on
Puppeteer or Playwright. Either install a Chromium and say so, or skip the
render check and state plainly in the summary that it was skipped. Everything
else — build, JSON-LD validator, link/sitemap check — runs with nothing but
Node.

## Notes

- **Not in git:** `merch-concepts/` and the original source art in Abe's
  Downloads folder. Merch design work happens on Abe's laptop, so a cloud
  session cannot see or regenerate those. `source-art/` *is* in git (and is
  404'd by `netlify.toml`), but the full-resolution originals are not.
- **Credits:**
  - Album art for *Great Peace* and *Pilgrim's Progress* — **Jenny C. Sweeney**
  - Album art for *Able to Enable* — **Jennifer Giammatteo**
  - All music and writing — **Abram Germano**
- **No artist credit text goes on printed merch.** Credits belong on the site,
  not on a tee, poster or sticker.
- **Brand:** ink `#0d0d0b`, gold `#e8b84b`, cream/parchment `#e8e0cc`.
  Display faces **Bebas Neue** and **Special Elite**; *Playfair Display* and
  *IM Fell English* also appear in the existing pages.
- **Instagram content generator:** `npm run content -- list` (local tool in
  `tools/content.js`; see `tools/content/README.md`). It only uses facts from the
  JSON data files; lyrics must be supplied by Abe, never invented.
- **Lyric videos:** `node tools/lyric-video.js list` (local tool in
  `tools/lyric-video.js`; see `tools/lyric-video/README.md`). Needs the song audio,
  which lives only on Abe's laptop under `tools/lyric-video/work/` (gitignored).
- **Phone lyric video page:** `/lyric-video/` (`lyric-video/index.html`). Unlisted: `noindex`,
  `X-Robots-Tag`, not in the sitemap, linked from nowhere. Abe picks a song file on his
  phone, taps the big button as each word (default) or line starts while the song plays (step 2), then goes back through the taps and picks the right lyric for any that are wrong (step 3; later taps follow along; words light up across the line and single words can be retimed on the timeline), and the page records an MP4 in the browser (step 5 sets text size, font, colour, shaky screen that follows the song's loudness, intro/outro fades and an ending card with the website, merch page, album stream link and Instagram name; step 7 writes the YouTube title, description, tags and a short caption to copy); audio never
  leaves the phone. It publishes the lyrics (`lyric-video/lyrics.json`, generated).
  **Automatic timing:** `lyric-video/align.js` (our code) decodes the song, runs Whisper in the
  browser, and matches what it heard to the known lyrics. It loads the vendored library in
  `lyric-video/vendor/` (`transformers.min.js` and the ONNX Runtime WebAssembly files, copied
  unmodified from npm `@huggingface/transformers` 4.3.2 and `onnxruntime-web`
  1.31.0-dev.20260914-8d85527a0; see `lyric-video/vendor/README.md`). The speech model itself is
  fetched from huggingface.co by the phone at run time (not stored in this repo). A second method,
  "Exact fit" (`lyric-video/ctc.js` + `LVAlign.alignCtc`), fits the known lyrics through wav2vec2
  letter probabilities (`Xenova/wav2vec2-base-960h`) instead of transcribing.
- **Studio page:** `/studio/` (`studio/index.html`). Unlisted like the lyric video page. A hub
  linking to the lyric video maker, plus a browser card maker (same cards and captions as
  `tools/content.js`). The "Announcement" card kind reads editable drafts from `studio/announce.json` (currently four BIR / BIRtual drafts from the press release; headline, sub line and link are editable on the page). The "BIR Open Mic: who has content" kind (Abe, 2026-12-19) makes a card for the whole set list or for one artist (name, song count, date of the newest song), read from `studio/data.json` `openMic`, which `build-studio.js` takes from the same validated tip jar record the site uses; its link carries `utm_source=instagram`. The "Blog post card" kind makes a card for any post, read from `blog-src/posts/*.md` front matter by `build-studio.js` into `studio/data.json` (`posts`); its link carries `utm_source=instagram`. It also lists two LinkedIn boxes: a post with bracketed spots for Abe's own opening line and question, and the link (`utm_source=linkedin`) to paste in the first comment. A Facebook box has the same bracketed spots, with the link (`utm_source=facebook`) in the post body. The "Lyric card" kind works for every song in `lyric-video/lyrics.json`: pick album, song and stanza, then optionally narrow to any run of lines (From line / To line); the album cover shows as a clear tile above the lyric on a blurred cover background. Every card kind lists separate copy boxes: Title, Description, Hashtags, Link for your bio, Alt text, then each full caption. Reads `studio/data.json` (generated) and `lyric-video/lyrics.json`.
  Behind the tools login (see above).
- `admin/config.yml` also has a **Home page settings** collection that edits `site.json` (tip link, tip jar sessions with audio upload to `site-audio/`, free song, newsletter, video). It lists every `site.json` key so a CMS save never drops one. Sign-in for the CMS is GitHub (`backend: github`); a save commits straight to `main` unless `publish_mode: editorial_workflow` is added (ROADMAP item 13).
- `admin/` is Decap CMS and is deliberately *not* blocked by `netlify.toml` —
  the browser fetches `/admin/config.yml`. It carries `noindex`.
