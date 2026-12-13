# Instagram content generator

Local tool. Not part of the site: `tools/*` is 404'd by `netlify.toml`, skipped by
the link checker, and output goes to `tools/content-out/` (gitignored).

It reads `merch.json`, `music.json`, `site.json` and writes captions, a short-video
(reel) outline and image cards. It never invents a fact: every title, track,
date, price and link comes from those files; hashtags and the "Link in bio"
line come from `tools/content/config.json` and are yours to edit.

## Use (run from the repo root, in a terminal)

```
npm run content -- list                       # what it can make
npm run content -- album great-peace          # announce + tracklist + per-track cards, captions, reel outline
npm run content -- product gp-poster          # merch post (feed + story card, caption)
npm run content -- lyric great-peace "Shout Your Amen" --stanza 2
npm run content -- all                        # every album and every live / coming-soon product
```

Options: `--no-png` (HTML cards only), `--out <dir>`.

Open `tools/content-out/index.html` to see everything and copy captions.

## PNG rendering

Cards are written as HTML and rendered to PNG with headless Chrome/Chromium
(no npm dependency). It finds Chrome automatically; set `CHROME_PATH` if it
can't. With no Chrome, you still get the HTML cards: open one and screenshot it.

Sizes: feed 1080x1350 (4:5), story/reel 1080x1920 (9:16).

## Lyrics

Lyrics are not in the repo, so the lyric command only works for songs you add.
Put plain text at `tools/content/lyrics/<album-id>/<track-slug>.txt`, stanzas
separated by a blank line. The slug is the track name lowercased with
non-letters turned into hyphens (`Shout Your Amen` -> `shout-your-amen`).
Note: files here are committed to the repo (private to GitHub access, but not
hidden from anyone who can read it); leave lyrics out of git if that matters.
