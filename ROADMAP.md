# ROADMAP

Work queue for Claude Code sessions in this repo. Read `CLAUDE.md` first; its
rules apply to every item here.

## Rules

- When Abe says "work the roadmap", take the **first item whose status is
  READY**. Do only that item, **one item per PR**, and set its status in the
  same PR (READY → DONE).
- An item marked **BLOCKED** needs an input from Abe (a URL, price, decision or
  file). Never invent it. If he supplies it in his message, mark the item READY
  and do it.
- Never invent URLs, prices, track names, dates or video IDs.
- Every PR runs the full build (`npm run build`) and `npm run check`, and the
  final summary reports the results.

Statuses: **READY** (can be done now), **BLOCKED** (waiting on Abe),
**LAPTOP ONLY** (cannot be done from a cloud session; skip it), **DONE**.

---

## 1. Free song: site prep

- **Status:** DONE. Audit found the empty-URL handling already in place: the
  only free-song element is the `FREE-SONG` block in `index.html`, stamped by
  `build-merch.js` (`freeSongBlock`), which emits only an HTML comment when
  `freeSong.url` is empty or whitespace. No other page, nav link or CTA refers
  to it, so no code change was needed. Verified with an empty URL, a whitespace
  URL and a test URL (reverted).
- **Needs from Abe:** nothing.
- **Agent work:** Find how `site.json` `freeSong.url` is used. Make sure every
  free-song element hides cleanly when the URL is empty, so there are no dead
  buttons or `#` links.
- **Done when:** the build with an empty URL shows no free-song UI, and setting
  a test URL locally shows it (revert the test value before committing).

## 2. Free song: go live

- **Status:** BLOCKED
- **Needs from Abe:** the Bandcamp free-track URL.
- **Agent work:** Set `freeSong.url`, then verify it returns 200 in
  check-links.
- **Done when:** `freeSong.url` is set, the build shows the free-song block, and
  the URL is confirmed to return 200. Note: `npm run check:links` only requests
  local URLs, so confirm the external URL separately and say how in the summary.

## 3. Tip link: site prep

- **Status:** DONE. `site.json` has `tip: { url: "", label: "" }`. With an empty
  URL nothing renders anywhere. With a URL set, a "Support SANC" link (or the
  `label`) appears in the footer of the home page, the three album pages and the
  blog, and under the shop link on the merch page. A URL that is not an absolute
  https URL stops the build. Not covered: the `signal/` pages and `404.html`,
  which are hand-written and have their own footers.
- **Needs from Abe:** nothing.
- **Agent work:** Add an empty `tip: { url: "", label: "" }` to `site.json`.
  Render a small "Support SANC" link in the footer, and on the merch page if it
  fits the existing design, only when the URL is set. Match the existing styles.
- **Done when:** nothing renders while it is empty, and it renders correctly
  with a local test value (reverted before committing).

## 4. Tip link: go live

- **Status:** BLOCKED
- **Needs from Abe:** which service, and the exact URL.
- **Agent work:** Set `tip.url` and `tip.label` in `site.json`, rebuild.
- **Done when:** the link renders in the footer (and on the merch page if item 3
  put it there) pointing at the URL Abe gave.

## 5. Band-name dad hat

- **Status:** BLOCKED
- **Needs from Abe:** his yes or no on the sample, then the Etsy URL and price.
- **Agent work:** Add the product to `merch.json`, matching the existing hat
  entry's fields, and check that the merch filters and JSON-LD include it.
- **Done when:** the product shows on the merch page under the right filter, its
  JSON-LD validates, and the price matches the Etsy listing exactly.

## 6. SANC square tee: design

- **Status:** LAPTOP ONLY
- **Needs from Abe:** nothing for the agent; this is done on his laptop.
- **Agent work:** none. The design files live in `merch-concepts/`, which is not
  in git, so cloud sessions can't do this. Skip it.
- **Done when:** Abe has the finished design and mockup.

## 7. SANC square tee: site listing

- **Status:** BLOCKED
- **Needs from Abe:** the product mockup image file, the Etsy URL and the price.
- **Agent work:** Add the product to `merch.json` and the image to the repo,
  matching existing product entries.
- **Done when:** the product shows on the merch page, its JSON-LD validates, and
  the price matches the Etsy listing exactly.

## 8. Profile consistency audit: site side

- **Status:** DONE. Audit table is in the PR description. Fixed on the site:
  X / Twitter added to the album-page footers, Etsy added to the blog footer,
  `twitter.com` link on `signal/` changed to `x.com`. Left for Abe: the
  per-service album stream links in `merch.json` and the off-site profile
  checklist, both listed in the PR.
- **Needs from Abe:** nothing.
- **Agent work:** Audit the site for the band name ("Second Adam & the New
  Creations"), the `sameAs` links in the MusicGroup JSON-LD, the footer and
  social links, and the stream links on every album page. List each
  inconsistency or missing platform in a table in the PR description. Fix only
  what is on the site. Off-site profiles (Spotify/Apple for Artists, YouTube,
  Bandcamp tags, Search Console) belong to Abe: list them as his checklist and
  don't touch them.
- **Done when:** the table is in the PR and the site-side fixes are committed.

## 9. Lyric files

- **Status:** DONE (PR #5). Abe pasted every lyric and checked each one in the
  conversation; the separate HTML preview was not built.
- **Needs from Abe:** the lyrics for each song, pasted in the conversation. Never
  take lyrics from the web or write them from memory.
- **Agent work:** Build a downloadable HTML preview of every song's lyrics,
  grouped by album and stanza, for Abe to confirm or correct. After he confirms,
  save them as `tools/content/lyrics/<album-id>/<track-slug>.txt` (stanzas
  separated by a blank line; see `tools/content/README.md`).
- **Done when:** Abe has confirmed the preview, the files are committed, and
  `npm run content -- list` shows them.

## 10. Play songs on the site

- **Status:** BLOCKED
- **Needs from Abe:** the decision on how songs play, and what that needs: (a)
  embed a service player (Bandcamp, Spotify or YouTube), which needs the embed
  or track URLs, or (b) self-host audio files, which needs the audio files (or
  agreed preview clips) and a file-size decision. Also which pages get a player
  (album pages, home page, or both) and whether it plays full songs or previews.
- **Agent work:** Add a player to the chosen pages so a visitor can play songs
  without leaving the site. Store track audio or embed URLs in the data files
  (`merch.json` owns album links; `music.json` owns track copy), not in
  templates. Build it from those records in `build-music.js` / `build-merch.js`.
  Match the existing styles; the player must be keyboard-accessible and render
  nothing for a track with no source (no dead players).
- **Done when:** a track plays in-page on desktop 1440 and mobile 375 (render
  check), nothing renders for tracks without a source, and build, `npm run
  check` and JSON-LD all pass. If audio is self-hosted, the PR notes its size.

## 11. Promote "Biblical indie rock" and invite others to follow it

- **Status:** BLOCKED
- **Needs from Abe:** what "follow it" points to (for example the
  #biblicalindierock network: which account, hashtag page or URL), and the
  wording he wants. His note said "Sowers Biblical indie rock to emphasized and
  encourage others to follow it"; "Sowers" is unclear, so confirm what was
  meant.
- **Agent work:** Make "Biblical indie rock" more prominent on the home page
  and a clear call to action inviting visitors to follow it, using only the URL
  Abe supplies. Match the existing styles. Check titles, meta descriptions and
  JSON-LD stay consistent with item 8 when that is done.
- **Done when:** the emphasis and the call to action show on the home page at
  1440 and 375, the link goes where Abe said, and build and `npm run check`
  pass.

## 12. Studio: one content page for the artist

- **Status:** DONE (card maker). `/studio/` (`studio/index.html`) is an unlisted
  hub: it links to the phone lyric video maker and has a card maker that draws
  the same Instagram cards as `tools/content.js` in the browser (album
  announcement, track list, track card, merch post, lyric card; feed 4:5 and
  story 9:16), with the matching captions and Copy buttons. Facts come from
  `studio/data.json` (generated by `build-studio.js` from `merch.json`,
  `music.json` and `tools/content/config.json`) and lyrics from
  `lyric-video/lyrics.json`. Not done: the reel outline text, and moving the
  lyric video maker onto this page (it stays at `/lyric-video/`).
- **Needs from Abe:** nothing.
- **Agent work:** none left for this item. Follow-ups are items 13 and 14.
- **Done when:** the page is live, unlisted (noindex, not in the sitemap), and
  the cards match what `npm run content` renders.

## 13. Studio: login

- **Status:** BLOCKED
- **Decision (Abe):** the tools stay on his site, and artists in the Biblical
  indie rock network who want to use them sign in there. Free, not a profit
  product; donations, if any, use the tip link (item 4). No subscriptions or
  payments.
- **Needs from Abe:** (1) the sign-in service to use. The site is static, so
  sign-in needs a service the site calls, and some cost money or need an account
  of his; Netlify's own options depend on his plan. I will list the real options
  with what each costs and needs once he asks, and will not guess. (2) How
  artists get in: an invite list he controls, or anyone can sign up. (3) Whether
  `/studio/` and `/lyric-video/` and their data files (`studio/data.json`,
  `lyric-video/lyrics.json`) go behind the login. A login drawn in the page alone
  would not hide those files; the host or a function must check it before
  serving them.
- **Agent work:** Set up the chosen sign-in and put `/studio/*` and
  `/lyric-video/*` behind it. Never store a password or key in the repo.
- **Done when:** the pages ask for a login before showing anything, a signed-out
  visit gets no studio files, and the build and `npm run check` pass.

## 14. Studio: other artists' own music

- **Status:** BLOCKED (depends on item 13)
- **Proposed design (not yet approved by Abe):** the tools run in the browser, so
  a signed-in artist enters their own albums, tracks and lyrics and the data
  stays on their own device; nothing of theirs is stored on the SANC site. That
  keeps other artists' unreleased lyrics off the repo and the server. The audio
  already stays on the phone. SANC's own data is the default profile.
- **Decision (Abe):** artists get the option. Each artist chooses to keep their
  music and lyrics on their own device, or to store them on the site so they can
  sign in from any device. Build device storage first (no database, nothing of
  theirs on the server). The on-site option comes second and needs a database,
  a privacy statement, and a way for an artist to export and delete their data.
- **Needs from Abe:** for the on-site option, the database or storage service
  (it may cost money or need an account of his), and what an artist can
  customise (name, cover art, colours, hashtags).
- **Agent work:** Make the card maker and lyric video maker read an artist
  profile (artist name, albums, tracks, lyrics, cover images, brand colours,
  fonts, hashtags, call to action) that the artist enters and saves in their
  browser, instead of fixed SANC files, with SANC as the default.
- **Done when:** a profile entered by a second artist produces their cards and
  lyric videos with no SANC wording, and SANC's output is unchanged.

## 15. Blog reach: site side

- **Status:** DONE. Audit results: (1) feed: added `category` terms and an
  image enclosure per post; kept summary-only (full post text in the feed is a
  decision for Abe, see item 16); links already absolute https. (2) Post
  metadata already passed: unique title and description per post, Open Graph and
  Twitter large-card image (branded 1200x630 fallback verified), BlogPosting
  JSON-LD with author, date and image. (3) Fallback image present. (4) Added a
  call-to-action box (Listen, Merch, Instagram, YouTube, tip link when set) and
  three related-post links to every post. (5) Share links (X, email, copy,
  native share) carry `utm_source` / `utm_medium=share` / `utm_campaign=blog`;
  the canonical URL stays clean. (6) `robots.txt` allows `/blog/` and the sitemap
  lists every post. Also added the missing feed autodiscovery link to the home
  page.
- **Goal (Abe):** maximize the blogging footprint. When a post goes live it
  should also reach other feeds and drive traffic back to
  secondadamnewcreations.com.
- **Needs from Abe:** nothing.
- **Agent work:** Audit and fix what the site itself controls, so every outside
  channel in item 16 has something good to pick up. Known to exist already:
  the Atom feed (`blog/feed.xml`), a canonical link and Open Graph tags on posts,
  and blog URLs in `sitemap.xml`. Check each of these against the built output
  and fix gaps: (1) the feed carries full post text or a good excerpt, a
  per-post image, and absolute https links; (2) each post has a unique title,
  meta description, Open Graph and Twitter card image at 1200x630, and valid
  `Article` / `BlogPosting` JSON-LD with author, dates and image; (3) posts
  without a hero image fall back to a branded default, not a blank card; (4) every
  post ends with a call to action back to the site (music, merch, mailing or
  follow link, using only URLs already in the repo) and related-post links;
  (5) share links built with `utm_source` / `utm_medium` / `utm_campaign` so
  traffic from each channel is countable (a build-time helper, no JavaScript
  trackers); (6) `robots.txt` and sitemap allow indexing of `/blog/`.
- **Done when:** the build and `npm run check` pass, the feed and one sample
  post validate against the list above, and the summary reports each of the six
  points as passed, fixed or not applicable, with the post URLs checked.

## 16. Blog reach: other channels

- **Status:** BLOCKED
- **Needs from Abe:** which channels he wants and which accounts he owns, since
  each needs his login and some cost money or need an account of his. Options,
  to confirm before any are set up: (a) search engines: DONE by Abe on 2026-12-15. Google Search
  Console was already set up (verification file `google75ba94551bb489a7.html`
  in the repo) and showed `sitemap.xml` as submitted with status Success; the
  site was then imported into Bing Webmaster Tools from Google. Not confirmed:
  that the sitemap came across to Bing, and `blog/sitemap.xml` was not checked
  in either;
  (b) automatic posting from the Atom feed to social accounts (Facebook page,
  X, LinkedIn, Threads, Bluesky) through a feed-to-social service; (c) Instagram
  and Facebook: DONE (card side): `/studio/` has a Blog post card kind with
  copy-ready fields and a tagged link; posting stays by hand, because Instagram posting by feed needs a business
  account and a paid tool; (d) republishing on Medium, Substack or similar with
  the canonical link pointing back to the site, so search credit stays here;
  (e) an email list fed from the Atom feed (needs a mailing service account); SITE SIDE DONE: `site.json` `newsletter.url` (empty now) shows a "Get new posts by email" box on the blog front page and every post once Abe pastes the hosted signup page URL from the service; still needed from Abe: the account, the signup URL, and (optional) the feed-to-email automation inside the service;
  (f) a YouTube pinned comment or description link per lyric video; (g) the
  Biblical Indie Rock collective site: ask the collective to link or feature
  each post. Never invent an account name or URL.
- **Agent work:** For each channel Abe picks: set up what lives in this repo
  (feed tweaks, card kind, UTM links, a "how to post" checklist in
  `tools/content/README.md`) and give Abe click-by-click steps for the parts only
  he can do (sign-ins, verifying the site). Do not store any password or key in
  the repo.
- **Done when:** a new post can be published and then appears on each chosen
  channel with a link back to the site, with UTM tags, and Abe has confirmed it
  once for each channel.

## 17. Merch pipeline: design to Etsy, automated

- **Status:** BLOCKED
- **Current setup (read from this repo, 2026-12-18):** `merch.json` holds 24
  products: 18 live (7 tees, 5 stickers, 3 posters, 1 tote, 1 CD, 1 dad hat) and
  6 retired (5 tees, 1 hat). Every live product has an `etsyUrl` and a display `price`; there is
  no ID tying a product to a Printful or Etsy record. The merch page footer says
  apparel is fulfilled through **Printful** print-on-demand, and the product
  images are Printful mockups (`*-printful.webp`). So the store is Printful +
  Etsy, **not Printify**; an earlier voice-call answer assumed Printify and was
  wrong. Listings are made by hand in Printful/Etsy, then copied into
  `merch.json` by hand. Not confirmed from the repo: whether the Etsy shop is
  connected to Printful as a store integration, or listings were made another
  way.
- **Decision (Abe, 2026-12-18):** keep the current Printful + Etsy store. No
  Shopify and no Spotify merch shelf (Spotify's merch tool appears to need a
  Shopify store, which costs money; Abe will not pay for it). Wanted
  automation: Claude pushes new products into **Printful as drafts**, Abe
  approves them in Printful and pushes them to Etsy himself. Nothing is
  published without him.
- **Research so far (web search only, not verified against Printful's docs):**
  Printful's v1 API lists `POST /store/products` (sync products). Sources
  disagree on whether it can create products for an Etsy-connected store:
  one says new sync products must start in the dashboard; another says the
  create calls apply to a "Manual orders / API" platform store; v2 may lack
  product management. Whether an API-created product reaches Etsy as a draft
  is unconfirmed. First task is to settle this against developers.printful.com
  and a test.
- **Needs from Abe:** (a) confirm in the Printful dashboard (Stores) that Etsy
  is connected; (b) a Printful API token entered through the environment's
  secure credential form, never in chat or the repo; (c) approve adding
  `api.printful.com` and `developers.printful.com` to the cloud allowlist
  when asked; (d) design files for new products (full-resolution art lives on
  his laptop).
- **Agent work:** Research current Printful API and Etsy integration docs
  (nothing here has been checked yet; do not assume endpoints or limits). Write
  `tools/merch/README.md` describing the chosen flow. Add optional
  `printfulProductId` style fields to `merch.json` only if the research shows
  they are needed, and update `build-merch.js` to ignore them. A `merch:draft`
  tool that, from a design file Abe supplies, produces the mockup, a copy
  draft and a `merch.json` entry with `status: "coming-soon"`, an empty price
  and an empty `etsyUrl`. No invented prices or URLs; no artist credit text on
  printed merch; full-resolution art lives on Abe's laptop, so cloud sessions
  work from mockups until he supplies files.
- **Done when:** Abe has picked the level of automation, one new product has
  gone from design to a live Etsy listing through the documented flow with
  Abe's approval at each publish, its price in `merch.json` matches Etsy
  exactly, and the build and `npm run check` pass.

## 18. Merch pricing: one consistent, affordable scheme

- **Status:** BLOCKED
- **Goal (Abe, 2026-12-18):** unify all merch pricing into one system so no
  product is expensive for people who enjoy the music. Affordable for fans is
  the priority.
- **Current live prices (read from `merch.json`, 2026-12-18):**

  | id | type | price |
  |---|---|---|
  | sanc-dad-hat | hats | $16.00 |
  | ate-cd | music | $5.00 |
  | ate-poster | posters | $17.50 |
  | gp-poster | posters | $17.50 |
  | pp-poster | posters | $19.00 |
  | ate-sticker-sheet | stickers | $7.00 |
  | pp-sticker-sheet | stickers | $7.00 |
  | bir-badge-sticker | stickers | $7.50 |
  | bir-bumper-sticker | stickers | $7.50 |
  | gp-sticker-sheet | stickers | $8.00 |
  | ate-charcoal-tee | tees | $27.00 |
  | gp-front-only-tee | tees | $27.00 |
  | pp-lantern-tee | tees | $27.00 |
  | ate-xerox-tee | tees | $28.50 |
  | gp-halftone-tee | tees | $28.50 |
  | pp-lantern-light-tee | tees | $28.50 |
  | gp-cream-tee | tees | $29.00 |
  | gp-black-tote | totes | $26.00 |

  Same product types are priced differently with no pattern: live tees run
  $27.00, $28.50 and $29.00; posters $17.50 and $19.00; sticker sheets $7.00
  and $8.00. Retired products are not listed.
- **Market comparison (read from the artists' own sites, 2026-12-18; before
  shipping):** Sower: tees $15.00 (two), $20.00; trucker cap $15.00; CDs $10.00
  and $6.99; vinyl $20.00 and $30.00. Descriptor (one product found): tee
  $25.00. Neither sells posters, stickers or totes. SANC tees are $27.00 to
  $29.00, above both.
- **Direction (Abe, 2026-12-18):** price "middle of the road" against them.
- **Proposed scheme (a proposal, not applied; `merch.json` stays unchanged
  until Abe approves and the Etsy listings are edited, since prices must match
  Etsy):** tees one price of **$22.50** (between Sower's $20 and Descriptor's
  $25); dad hat stays $16.00 and CD stays $5.00 (already in their range);
  posters one price of **$17.50** (the current lowest); sticker sheets and
  stickers one price of **$7.00** (the current lowest); tote left at $26.00
  until a comparison exists. Every price must still be checked against
  Printful base cost, shipping and Etsy fees, which Claude does not have, so a
  tee at $22.50 may leave too little per sale. Abe decides.
- **Needs from Abe:** (a) the price he wants for each product type (tee,
  tote, poster, sticker sheet, hat, CD), or a rule such as "tees $X, everything
  else follows"; (b) the Printful base cost, shipping and Etsy fee for each
  product (from his Printful and Etsy dashboards; Claude cannot see them and
  must not guess), so a price is checked against what he keeps per sale; (c)
  whether album-specific differences should stay or go.
- **Agent work:** Build a one-page table in the summary of each product, its
  current price, the proposed price and what Abe would keep after costs, once
  (a) and (b) are supplied. Add a `pricing` section to `merch.json`'s README
  comment describing the scheme. Update `price` in `merch.json` only for
  products Abe approves. Prices must match the Etsy listings exactly, so list
  every Etsy listing that needs editing by hand, with its URL; Claude cannot
  change Etsy prices itself. Connect with item 17: new products drafted there
  should take their price from this scheme (price left blank until set).
- **Done when:** every live product's price follows the agreed scheme, each
  matches its Etsy listing (Abe confirms), the build and `npm run check` pass,
  and the summary lists every changed price old to new.
