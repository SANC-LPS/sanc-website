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

- **Status:** DROPPED for now (Abe, 2026-12-21): few people download music anymore. He may replace it with a different free gift in exchange for an email address; nothing is decided. With `freeSong.url` empty the site shows no free-song button, so nothing is visible either way.
- **Was waiting on:** the Bandcamp free-track URL.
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

- **Status:** DONE (checked 2026-12-20: `site.json` `tip.url` is set and the live home page shows the "Support SANC" link; the tip jar also needs it). Abe gave the service and URL.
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

- **Status:** DONE (Abe, 2026-12-21). Songs play in-page two ways: a Bandcamp player on each album page (Great Peace,
  Able to Enable, Pilgrim's Progress; `merch.json` `bandcampEmbed`, drawn by `build-music.js`) and the floating BIR Open Mic
  player on every public page, with Spotify playlist tabs (`site.json` `miniPlayer`). Not tested with real audio or on a phone
  by the agent (Abe tried it on his own phone, 2026-12-21: it worked). The original text below is kept for the record.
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

- **Status:** DONE for Abe's own tools (checked 2026-12-20: `netlify/edge-functions/tools-gate.js` and `tools-login.js` exist and CLAUDE.md describes the login: one password, 14-day cookie). Artists do not use this login: they sign in at `/artist/` (item 21). The "invite list or anyone" question below was answered by the sign-up Abe approves.
  The text below is the original plan and is kept for the record.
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
- **Progress (2026-12-18):** the existing Decap CMS at `/admin/` (GitHub sign-in)
  now has a "Home page settings" collection for `site.json`: tip link, tip jar
  sessions with audio upload to `site-audio/`, free song, newsletter and video.
  Not yet checked in a browser against GitHub sign-in. Open decisions before
  other artists get access: a GitHub login gives repo access, so non-Abe users
  need `publish_mode: editorial_workflow` (changes arrive as pull requests Abe
  merges) or a different sign-in; and the hamburger "Tools" menu for signed-in
  users (links to `/admin/`, `/studio/`, `/lyric-video/`) is still to build.
- **Decisions (Abe, 2026-12-19):** only Abe signs in for now; `/admin/`,
  `/studio/`, `/lyric-video/` and a new Tools home page (`/portal/`) go behind
  the login; Netlify plan is Personal (credit-based). Built: a one-password
  login in Netlify Edge Functions (`netlify/edge-functions/`), a `/login/` page
  and a `/portal/` home with buttons to each tool and Sign out. The password and
  signing secret are Netlify environment variables that **Abe must set before
  merging**, or the tools show a 503 notice (fails closed). Tested with Node
  (14 logic checks: no cookie, wrong/right password, tampered/expired/forged
  cookies, open-redirect, cross-origin POST). **Not tested in the real Netlify
  edge runtime** (it could not be downloaded here). Still to do: other artists'
  sign-in (needs a per-person login), `publish_mode: editorial_workflow` before
  anyone else edits, a Tools link in the site menu, and a rate limit beyond the
  1-second delay on a wrong password.
- **Agent work:** Set up the chosen sign-in and put `/studio/*` and
  `/lyric-video/*` behind it. Never store a password or key in the repo.
- **Done when:** the pages ask for a login before showing anything, a signed-out
  visit gets no studio files, and the build and `npm run check` pass.

## 14. Studio: other artists' own music

- **Status:** DROPPED for now (Abe, 2026-12-20). Other artists now have their own page and keep their songs in private storage (items 21, 24, 25); the Studio tools (lyric video maker, card maker) stay Abe's alone. The device-storage design below was not built and can be reopened if he asks.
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
- **API finding (2026-12-18):** Printful confirms the Etsy shop is connected
  (store `SANCMERCH`, type Etsy). Its `/store/products` endpoint answers "applies
  only to Manual Order / API platform" stores, so creating draft products
  through the API is unlikely to work for this store; the fallback is that
  Claude prepares mockups, copy and the `merch.json` record and Abe creates the
  listing in Printful. Abe saved a Printful token on the environment.
- **Needs from Abe:** (a) (Etsy connection: confirmed); (b) a Printful API token entered through the environment's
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
- **Printful costs (read through the Printful API with Abe's token, 2026-12-18;
  only two past orders exist, both 2XL):** the store is `SANCMERCH`, type
  Etsy. Great Peace gold halftone tee (Comfort Colors 1717, 2XL, printed front
  and back): Printful item price $23.55, buyer paid $28.50. Able to Enable tee
  (Bella+Canvas 3001, 2XL): $19.64, buyer paid $26.00, shipping $4.75. Dad hat
  (Propper F6027): $11.99. Printful's catalog lists the 1717 at $15.60 for S to
  XL and $17.60 for 2XL, so printing is about $6 and a standard-size gold
  halftone tee costs about $21.55 (estimate). Both orders show $0.00 retail
  shipping, so Abe appeared to absorb shipping. The first order had a 20%
  Printful discount ($7.11); not known whether it still applies. Costs for
  posters, stickers and the tote are not known: Printful's product endpoints
  are closed to Etsy-type stores, so they must come from Abe's dashboard.
- **Proposed $22.50 tee: DROPPED.** It would lose money (cost about $21.55 plus
  Etsy fees). The earlier proposed poster and sticker prices are also
  unchecked against costs.
- **Direction (Abe, 2026-12-18):** price each product at Printful cost plus 10%
  profit, and have buyers pay shipping instead of Abe. Etsy's usual fees
  (about 9.5% plus $0.45, not checked today) are larger than a 10% profit, so
  the price needed is roughly (cost x 1.10 + $0.45) / 0.905: about $26.70 for
  the Comfort Colors tee, $15.10 for the dad hat, $24.40 for the Bella+Canvas
  2XL tee. Current prices already cover these once buyers pay shipping. Only
  Abe can change Etsy's shipping profiles (Shop Manager, Settings, Shipping
  settings).
- **Needs from Abe:** (a) confirmation of the pricing rule above; (b) the Printful cost of each
  poster, sticker sheet and the tote (from his Printful dashboard; Claude
  cannot see them and must not guess), and the shipping profile change on Etsy, so a price is checked against what he keeps per sale; (c)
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

## 19. Busker's guitar-case tip jar with live acoustic sessions

- **Status:** DONE (checked 2026-12-20: the BIR Open Mic with the tip jar is live at `/open-mic/` and on the home page, with sessions and a tip link). Original note: site side built to render nothing until Abe supplied the tip URL and a session; see "Built" below.
- **Dashboard (2026-12-19):** Abe asked for a branded dashboard instead of the
  `/admin/` form editor. `/portal/tip-jar/` adds and removes sessions (title, date,
  audio file, one Publish tap) straight to the live site; see CLAUDE.md "Tip jar
  dashboard". It needs `TOOLS_GITHUB_TOKEN` in Netlify. Room, performer,
  wording and colours are now on the same page (with a picture preview).
  `/portal/guests/` (guest artists and the collective list) is built. Later
  screens: site settings, blog posts; guest sign-up (accounts, terms, wizard).
- **Idea (Abe, 2026-12-18):** a custom tip jar for the site: a picture of an
  acoustic guitar with its case open on the street. In that area, a live
  acoustic session plays, with a call to action that jokes about tipping the
  artist, plus a "last uploaded" date so visitors have a reason to press play
  on a fresh take of a song they may not have heard. Sessions are uploaded by
  Abe over time.
- **Needs from Abe:** (a) the tip link and service (this is item 4; the jar is
  a front for that link, and nothing renders without it); (b) the picture: an
  image of the guitar and open case, or a go-ahead for a mockup to approve
  (illustration style to match the brand: ink `#0d0d0b`, gold `#e8b84b`, cream
  `#e8e0cc`); (c) the acoustic session audio files or video URLs and their
  titles (never invent a title or date); (d) the call-to-action wording he
  wants. Possible line to react to, not final: "Fresh from the street corner,
  toss a coin for the next one."
- **Agent work:** Decide with Abe whether sessions are embedded (YouTube or
  Bandcamp, which needs URLs) or self-hosted audio (size decision, as in item
  10). Keep the session list in a data file (for example `sessions` in
  `site.json`, with title, URL or file, and an ISO date), never in a template.
  Render the jar only when `tip.url` is set and there is at least one session;
  otherwise nothing renders. Browsers block audio with sound that starts on
  its own, so a session plays only when the visitor taps the case or a play
  button, and pauses when it scrolls out of view or the page is left. Show the
  "last uploaded" date from the newest session's date. Keyboard-accessible,
  ASCII-only ES5 for client JS, alt text on the picture, and a reduced-motion
  fallback. Link it from the footer tip link or place it on the home page, as
  Abe chooses.
- **Done when:** with a tip URL and one session, tapping the case plays the
  session, the newest date shows, and the tip link is reachable; with either
  missing, nothing renders; render checks at 1440 and 375, and the build,
  `npm run check` and JSON-LD pass.
- **Built (2026-12-18):** `lib/tipjar.js` validates `site.json` `tipJar`
  (`heading`, `line`, `button`, `sessions: [ { title, file, date } ]`);
  `build-merch.js` stamps a `TIPJAR` block into `index.html` above Connect. The
  scene is drawn in `lib/tipjar-scene.js` and was designed with Abe: a gritty
  night storefront with a swaying banner (the winged-cross mark in
  `site-img/sanc-mark-on-light.svg` beside "Second Adam & the New Creations"),
  the busker seated by the wall with his open guitar case beside him (lid
  propped up, sized to him), one man seated on a chair and one leaning on the
  wall, and five trench-coated passers-by walking both ways in front. The scene
  is the play button; below it are the session title, "Last uploaded <newest
  date>", a list when there is more than one session, a native audio control and
  the tip button. When a session plays, the busker strums and taps his foot and
  three passers-by stop-toss gold coins into the case (about 2.5 s, 7 s and
  11.5 s in, each walker on its own loop). Playback loops: with several sessions
  it plays them in turn and starts over, with one it repeats, and it keeps going
  until the visitor pauses it or leaves the page (it does not pause on scroll
  or tab change). It freezes on pause, stays still with
  `prefers-reduced-motion`, and the passers-by are hidden until the first play.
  While it plays and the jar is scrolled out of view, a small floating
  "Now playing / Pause" bar stays at the bottom of the screen. Nothing plays
  on its own. Film grain is a CSS overlay
  (`site-img/tipjar-grain.png`), not an SVG filter. The old `sign` setting is
  gone (the new scene has no sign). Audio files go in `site-audio/`.
  Defaults (in `lib/tipjar.js`, editable in `site.json`): heading "Fresh from
  the street corner", line "Tap the scene to listen. Live and acoustic. Tips are optional." (shortened
  by Abe's choice, 2026-12-19; the first sentence shows in gold), button "Tip if you like
  it". The line lists what Abe described (album songs, covers, new songs, hymns, possibly spoken dialogue); he should confirm the wording. The earlier "help fund the next one" claim was dropped. Not tested on a
  real phone or with real audio.
- **Still needed from Abe to switch it on:** the tip URL (`tip.url`), the
  session audio files with titles and dates, and approval or changes to the
  wording and the drawing.

## 20. Offer the tip jar to other Biblical indie rock artists

- **Status:** DONE in practice (2026-12-20): other artists are offered the open mic by sign-up (`/join/`, open) and the embed (`/embed/`, guide at `/embed-guide/`), still free and with no payments through the site. The "Why wait" and settings notes below were written before that and are kept for the record. Follow-ups that remain: the artists' own sites and any BIRtual integration are Abe's to start.
- **Decision (Abe, 2026-12-18):** he wants this to be easy to offer to the other
  artists in the Biblical indie rock network, so they can have their own street
  corner on their own sites. Free, in the spirit of the network; no fees and no
  payments through this site (same stance as item 13). It sits with the Studio
  work: artists who want the tools sign in there (item 13), and each artist's
  music, tip link and branding stay theirs (item 14).
- **Why wait:** the tip jar is not live yet. Learn from SANC's own run first
  (does it play on real phones, do people tap it, does the wording work).
- **What is SANC-specific today (would need to become settings):** the banner
  (artist name and logo mark), the poster and brand colours, the guitar-case
  and trench-coat scene itself (drawn for SANC), the heading and line wording,
  and the audio and tip link in `site.json`. The scene code is in
  `lib/tipjar-scene.js`; the page block, playback script and floating bar are
  in `build-merch.js` (`tipJarBlock`); settings are in `site.json` `tipJar`
  and the `/admin/` "Home page settings" collection.
- **Options to put to Abe (none chosen):** (a) a copy-and-paste embed: one
  small script and snippet an artist adds to any site, pointing at their own
  audio and tip link; (b) a template repository an artist copies, with the
  tip jar already wired in; (c) a hosted version on the SANC site with a login
  (needs item 13 and storage, so it costs money and upkeep). I will list what
  each costs and needs once he asks, and will not guess.
- **Needs from Abe:** which option; whether other artists get the same scene
  or can change the look (name, colours, logo); permission to share the
  artwork, since the drawings are his and the banner uses his logo; and how an
  artist's audio is hosted (their own site, or uploaded here).
- **Artist guide (Abe, 2026-12-18):** whichever option he picks, he wants to
  give artists clear guidance so they can set it up easily, especially for the
  embed. The guide should be plain steps, no coding knowledge assumed, and
  cover: (1) get the audio ready (format, a sensible file size, a title and
  date for each session); (2) where the audio lives. With an embed each artist
  hosts their own files, on their own site or on a storage service (Amazon S3
  and Cloudflare R2 were mentioned as examples), and the embed points at those
  files; hosting everyone's audio on the SANC site would put the storage and
  bandwidth costs on Abe, so it is not the default. Costs and limits of any
  storage service must be checked at the time of writing, never assumed;
  (3) their own tip link (PayPal, Venmo or another) and that tips are optional;
  (4) pasting the snippet into their page and checking it on a phone; (5) how
  to add the next session. Include a worked example using placeholder names, not
  SANC's, and a short troubleshooting list (file will not play, nothing shows).
- **Agent work:** after the decision, make the scene's banner text, logo and
  colours settings instead of fixed SANC values, package the chosen option, and
  write the artist guide above as a page an artist can follow.
- **Done when:** a second artist's page shows their own name, logo, music and
  tip link with no SANC wording, someone following only the artist guide can get
  it working, SANC's own jar is unchanged, and the build and `npm run check`
  pass.

## 21. Guest artists on the SANC street corner

- **Status:** DONE (2026-12-20): guest artists are built and live through sign-up, approval and Publish (the hand-add form is gone, see CLAUDE.md "Guest artists dashboard" and "Artist sign-up"). The "switched off" note in Progress below is from 2026-12-19 and out of date.
- **Progress (2026-12-19):** the switcher mechanism is built and switched off:
  `site.json` `tipJar.guests` is empty, so nothing shows. Each guest has a name,
  `agreed` date (the artist's written yes; the build refuses a guest without it),
  tip link, scene, performer, palette, optional logo and sessions, with a
  "Guest artists" list in `/admin/`. SANC plays first; a listener taps another
  artist's button and the room, banner, sessions and tip button change (short
  fade, skipped with reduced motion; playback carries on if it was playing).
  **Change-over animation (2026-12-19):** in the coffee shop and church the old
  track fades out as the performer stands, bows and walks off to the left
  (2.6 s); the next artist's room appears and they walk in from the right and
  sit (1.7 s); the new track starts when they sit, if music was playing. The
  street corner has a different busker drawing, so it, and reduced motion, use
  the short fade. **Not built yet:** a standing street busker; any real guest
  (needs their written yes, tip link, audio).
- **Collective membership (Abe, 2026-12-19):** **Abe alone keeps the list.** An
  artist is eligible once they have **signed up to the collective** (their
  sign-up date is recorded); the standing rule that the collective is Biblical
  indie rock artists stays as stated. Built: `collective.json` (`members[]` of
  `id`, `name`, `joined`; empty today) read by `lib/collective.js`; a guest in
  `site.json` needs a `collectiveId` on that list or the build stops; a
  "Collective members" list in `/admin/` and a member picker on each guest. Not
  decided (not assumed): what the sign-up looks like and where it is recorded
  outside this repo, and what happens if a member leaves (for now Abe removes
  them from the list, and any guest entry then stops the build until it is
  hidden).
- **Idea (Abe, 2026-12-18):** invite Biblical indie rock artists (Sower was the
  example) to play on the SANC site. The scene's banner changes to the guest
  artist, the music is that artist's live acoustic or raw audio, listeners can
  switch between the artists who signed up, and they can tip the artist they
  are hearing, on the SANC site. Abe expects the artists to welcome the extra
  promotion, and floated the idea that an artist who is tipped through the SANC
  site might agree to share a small percentage back, because the tip happened
  on his site. It could work the other way too when SANC is a guest elsewhere
  (item 20).
- **How it would look (not built, not approved):** the tip jar's settings become
  a list of artists. Each has a name, a banner logo, a tip link and its own
  sessions. The scene shows the selected artist on the banner, an artist
  switcher sits under the scene, and the tip button points to the selected
  artist's own link. SANC is the default artist. The `/admin/` "Home page
  settings" collection would gain the artist list.
- **Two controls (Abe, 2026-12-18):** a listener picks which artist to hear
  with the switcher under the scene; SANC is the artist shown and played first
  by default. Behind it, the admin tools let Abe add, remove, reorder and hide
  artists, choose who is the default, and edit each artist's banner, tip link
  and sessions, without touching code. Whether an artist can manage their own
  entry is a later choice that depends on the sign-in work in item 13.
- **Sign-up step 2 (2026-12-19, built, needs Abe's merge and one real test):** artist sign-in at `/artist/`, banner and song wizard for approved artists (private in Blobs), and a review-and-publish card on the Guest artists dashboard (Abe plays the songs, enters the date of the written yes, one commit puts the guest and audio on the site). Step 3 (2026-12-19, built): Abe approves an artist once; after that their banner and song changes go live on their own, and Abe moderates (hide, remove). Not built: password reset, email, the embed tool (design: a player a collective member pastes into their own site; terms wording waits for it). Abe decided (2026-12-19) to skip a legal review for now (handshake agreements among Biblical indie rock artists); revisit if it grows beyond that footprint. Sign-up stays closed until he opens it.
- **Artist change animation (Abe, 2026-12-18):** when a listener switches
  artist, the scene plays a short change-over: the busker stands up from his
  chair, picks up his guitar and takes a bow to say thanks for listening, then
  walks off; the next artist walks in, sits on the chair, opens their guitar
  and starts to play, and the banner and music change with them. Notes for the
  build: keep it to a few seconds so the listener is not kept waiting; fade the
  old track out as he bows and start the new one when the new artist plays;
  with `prefers-reduced-motion` skip the walking and swap straight away; the
  switcher is disabled or queued while a change-over is running; and each guest
  needs a figure (the same busker figure with a different look, or one Abe
  approves per artist), so the look of guest figures is a decision for Abe and
  the artist.
- **Give-back to hosts: DROPPED (Abe, 2026-12-19, typed: "I want to drop all
  language about gifting to others").** There is no 10% suggestion, no thank-you
  gift to hosts and no asking artists to report tips, in the terms, the site or
  the dashboards. Tips go straight to each artist's own link, nothing passes
  through SANC, and listening is free. The sign-up terms are version 6 without
  that sentence. The final terms wording is still to be settled by Abe after the
  embed work.
- **Payment system: not needed.** Tips go straight to each artist's own PayPal, Venmo or other link and nothing
  passes through SANC. No payment platform, account opening or money-transmitter
  question arises. This replaces Abe's earlier plan to set up a payment system.
- **Stripe Connect research: archived, not chosen (2026-12-18, from search
  summaries of Stripe's own pages; I could not open Stripe's site from this
  environment):** kept only in case Abe later wants an automatic split. No
  setup fee; standard US card fee 2.9% + $0.30; Connect fees quoted two ways;
  Stripe's rules on tips, donations on someone else's behalf and
  peer-to-peer transfers are a real risk for an automatic split, so it would
  need Stripe's and a lawyer's written answer first. Details and a worked fee
  table are in the draft terms appendices.
- **Conditions of use (Abe, 2026-12-18):** a light condition of using the
  software is that the site keeps the artist switcher turned on, so listeners
  can pick other Biblical indie rock artists; the host's own music still plays
  first by default. **Open to every Biblical indie rock artist in the collective
  by default: being part of the collective is the condition, and no host
  declines or excludes a member.** Still needed: how membership of the
  collective is defined and checked (not yet stated, so not assumed), and each
  artist's own written yes before their music is hosted (they own it). Software
  that is free "if you accept these terms" is a custom licence, so the wording
  still needs a lawyer or accountant; I cannot give legal or tax advice.
- **The money question (Abe, 2026-12-19):** tips go straight to each artist's own
  link and nothing is settled between artists or hosts. Automatic splits through
  a payment service were not chosen (SANC would be handling other people's
  money).
- **Traffic (Abe, 2026-12-19):** the site counts plays and taps on the tip button
  per host site and artist (never amounts, never visitors), for a Traffic page
  Abe can copy a report from; amounts are not tracked or asked for.
- **Also needed from Abe:** a written yes from each guest artist to host their
  audio, name and logo (they own their music); who may sign up (invite only is
  the safer start); how guest audio gets onto the site (the artist sends files
  to Abe, or uploads through the admin tools once item 13 gives them access);
  and what happens when an artist leaves (their files and tips link come down).
- **Agent work:** after the decision, build the artist list and switcher, make
  the banner and tip link follow the selected artist, extend the `/admin/`
  settings, and keep SANC's own jar unchanged when only SANC is listed.
- **Done when:** with two artists listed, the banner, sessions and tip button
  switch together with the change-over animation, each artist's tip link is only ever shown with that artist,
  a single-artist setup looks and behaves as today, and the build and
  `npm run check` pass.
- **Embed test on CE Tracker (2026-12-19, Abe asked for this record):** Abe's own
  test of the BIR Open Mic embed runs on his CE Tracker site, using a temporary
  page `bir-test.html` (CE Tracker PR #9, `SANC-LPS/ce-tracker`, with a matching
  note in that repo's ROADMAP.md, section 3). CE Tracker is a separate business
  app and is not part of the embed work; nothing in it is touched but that one
  page and one marked line in its publish allowlist. On this side the test
  needs `change-event-tracker.netlify.app` entered on the Guest artists page
  (member "Abe", Website button), which allows that site to frame `/embed/`.
  **After the test:** delete `bir-test.html` and its allowlist line in a
  follow-up PR on CE Tracker, and clear the Website value on member "Abe" here
  (Website button, empty value) unless Abe wants it kept. Coordinate with the
  CE Tracker roadmap before anything else there frames or links to the embed.

## 22. Tip jar scenes and performer characters

- **Idea (Abe, 2026-12-18):** more than one scene to choose from, for Abe and
  for each hosted artist, in the same gritty animated look as the street
  corner (a looping, GIF-style drawn scene, same themes, imagery and feel),
  plus a choice of performer so it is not the same character every time.
- **Scenes (Abe, 2026-12-18):** (1) the existing street corner, the default;
  (2) **a generic gritty coffee shop, built first**; (3) a stage with lighting
  for an open-mic night, with stained-glass windows in the background in a
  traditional Presbyterian-church style (Abe: it does not have to be a church
  stage). The stage scene is second; its look is still to be agreed once the
  coffee shop is done.
- **Performers (Abe, 2026-12-18):** four fixed characters, one per look: punk,
  metalhead, skater and emo. **No customisation:** they are four personalities,
  not detailed or editable (no hair, hat, coat or colour pickers). Each must
  work in every scene, stay gritty and readable at small size, and carry no
  real band names or logos on clothing.
- **Who chooses:** each artist (and Abe for SANC) picks their scene and
  performer in the `/admin/` settings; listeners see that choice. With the
  guest-artist switcher (item 21), the scene and performer follow the selected
  artist, so a change of artist can also change the room.
- **Constraints carried over:** same brand colours, no rain or umbrellas for
  the street scene, `prefers-reduced-motion` turns animation off, ES5
  ASCII-only site script, nothing heavy on page load, and no artist credit
  text on anything printed. Lighting and colour must keep the banner
  readable.
- **Guest logos (Abe, 2026-12-18): yes.** A guest artist may put their own
  logo or banner into each scene, as SANC's winged-cross banner is on the
  street corner. It needs that artist's written yes (item 21) and an upload
  path through `/admin/`; the banner must stay readable in every scene.
- **People and tipping in every scene (Abe, 2026-12-18): yes, all scenes.**
  Every scene shows other people watching and tipping, because the point is to
  encourage listeners to tip the artist. Coffee shop: a few patrons at tables
  and a barista, with tips dropping into a jar or the case (suggested; not yet
  agreed). Stage: an audience, with tips going to a jar or the stage front
  (suggested). Same golden glowing coins as the street corner.
- **Open questions for Abe:** none outstanding on scenes. Still open from
  item 21: how membership of the collective is defined and checked.
- **Agent work:** after the answers, split `lib/tipjar-scene.js` into a scene
  and performer module with a shared interface, draw each scene and character,
  add scene and performer settings to `site.json` and `/admin/`, validate them
  in `lib/tipjar.js`, and preview each combination at 1440 and 375 wide.
- **Progress (2026-12-18):** built a coffee shop and a church (plain Protestant
  sanctuary with a large stained-glass window and pews), each with the four
  performers, a taller non-waving banner, patrons who get up at uneven times and
  toss a coin into a bucket by the stool, and little kids dancing and playing.
  `site.json` `tipJar.scene` and `tipJar.performer` choose them, with selects in
  `/admin/`. Colour palettes are built: `tipJar.palette` (`accent`, `paper`, `tint`)
  recolours any scene, with `/admin/` fields; the palette is one site-wide setting
  for now. Guests have their own palette (item 21), and a scene for the stained-glass open-mic stage if still wanted
  (the church may cover it).
- **Done when:** each listed scene renders with every performer, the choice is
  saved per artist, the default (street corner and today's busker) is
  unchanged when nothing is chosen, and the build and `npm run check` pass.

## 23. Abe's to-do list: tell him in Claude when an artist needs him

- **Status:** DONE (see the end of this item).
- **What Abe asked for:** a to-do list feature that pings him here, in Claude,
  from within this roadmap, whenever an artist engages with the site and
  something is waiting in his court.
- **What counts as "in Abe's court" today** (all already recorded in the
  private Netlify Blobs store `artists`, so a list can be built from it):
  a new sign-up waiting for approval; an approved artist who pressed Send to
  Abe for review (first set); a new song waiting to be heard (`pending`); a
  change request for banner text or the tip link (`request`); a new tip link
  that needs the small test payment first; and the two emails Abe sends by
  hand (approved, live) that he has not sent yet.
- **Questions the research must answer** (do not guess; check each in the
  tools actually available, and say plainly what could not be checked):
  1. Can a Netlify function (or a scheduled task) reach Abe in Claude, and how
     (a push to his phone, a message into a session, a scheduled task that
     reads the waiting list and reports it)? What does each need set up, and
     does it work when no session is open?
  2. Where should the list live so it is always current: a "Waiting for you"
     block at the top of the Guest artists page, a count in the admin menu,
     a daily summary, or all three?
  3. What must never be sent: emails, passwords and tip links stay out of any
     ping. A ping names the artist and the kind of action only.
- **Done when:** a short written comparison of the options, with what each
  needs from Abe, is in the final summary, and Abe has chosen one.
- **Research result (2026-12-19; tools checked from a cloud session, nothing
  below was tried against Abe's phone):**
  - **A. A scheduled task that reads a waiting list and pings Abe.** This
    session has scheduled tasks (`create_trigger`): a task can start a fresh
    Claude session on a schedule (hourly at the shortest, per the tool's own
    description), with the option to push to the owner's phone when a run has
    something noteworthy. It works with no session open. It needs a read-only
    page on the site, for example `/api/waiting`, that returns only the artist's
    name and the kind of action. That page cannot use Abe's password (it is
    never given to a session), so it would take its own token, saved by Abe
    through the secure credential form (`request_credential`) for the host
    `secondadamnewcreations.com`, which the network already allows. Not
    verified: that the phone push reaches Abe's phone (it depends on his Claude
    app), and what each run costs against his Claude usage.
  - **B. The site pokes a live session.** A session can open a one-off inbound
    web address (`watch_url`) that wakes it when something posts to it, so a
    Netlify function could post when an artist sends a request. It stops when
    the session ends, so it is not dependable overnight. Not recommended.
  - **C. A "Waiting for you" block on the Guest artists page, plus a count in
    the admin menu.** Always current, nothing outside the site, no credential,
    free. The data is already there (`listAccounts` returns sign-ups, ready
    for review, `pending` songs, `request`, test-payment needs and the unsent
    emails). It only reaches Abe when he opens the site.
  - **Email** would reach him anywhere, but there is no email service set up
    and it would not be in Claude. Left out.
  - **Recommendation:** C first (cheap, certain), then A as a daily or hourly
    summary on top, using the same waiting list. Whichever is built, a ping
    names the artist and the kind of action only: no emails, passwords or tip
    links.
  - **Needs from Abe:** which of A, C, or both; for A, how often (hourly,
    morning and evening, or daily) and a yes to saving a read-only token for
    the waiting page.
- **Abe's choice (2026-12-19):** both, A and C.
- **C built (2026-12-19):** the Guest artists page has a "Waiting for you" card at
  the top, and the admin menu button shows a gold count with "Guest artists (N
  waiting)". Both read `GET /api/tools-guests?waiting=1` (behind the tools login;
  works even without `TOOLS_GITHUB_TOKEN`), built by `waitingList` in
  `netlify/edge-lib/artists.js`: new sign-up, first set sent for review, new songs
  to hear, banner/tip-link change request, website request. Names and kinds only.
  The two emails Abe sends by hand are not counted (the page only remembers them
  in his browser).
- **A built (2026-12-19):** Abe chose once a day. `GET /api/waiting`
  (`netlify/functions/waiting.mjs`) answers only to a bearer token; Abe makes it
  on the Guest artists page ("Daily ping in Claude", **Make a new token**: shown
  once, only a hash is kept, a new one cancels the old). Then he saves it through
  the secure credential form for `secondadamnewcreations.com`, and a daily
  scheduled Claude task reads the list and pings his phone only when something
  is waiting. Not verified: that the phone push reaches his phone.
- **Set up (2026-12-19):** Abe made the token on the Guest artists page and saved
  it through the secure credential form for `secondadamnewcreations.com`; a live
  read of `/api/waiting` answered 200 with count 0. The scheduled task "SANC daily
  waiting-for-Abe ping" runs daily at 12:42 PM New York time (first run
  2026-12-20), pushes to Abe's phone only when something is waiting, and names
  the artist and the kind of action only. If Abe presses **Make a new token** the
  saved one stops working until the new one is saved the same way. Not verified:
  that the push reaches his phone, and a run with something waiting.
- **Status:** DONE (2026-12-19).

## 24. Protect the artists' audio from public download

- **Status:** BUILT and merged (#108, 2026-12-19) after Abe approved the plan
  (keep it in Netlify, no listening limits). **Abe still has to test it on the
  live site** (upload a short song, play it, skip, swipe away): it has only
  been run against fakes and a local server. Nothing real has been tried on
  Netlify Blobs or Safari. Original ask: "we need
  to be able to protect those audio files, they belong to each guest and myself".
- **Today:** every song is a plain file in `site-audio/` in the public GitHub
  repo and is served from the public site, so anyone who finds a link, or
  browses the repo, can download it. The repo also keeps every old copy in its
  history. Removing a song deletes the file from the site, not from history.
- **Honest limit to tell Abe:** a song a listener can play can always be
  captured by someone determined (it has to reach their browser). The goal is
  to stop casual and bulk downloading, not to make copying impossible.
- **Findings (2026-12-19, from Netlify's own published guidance and a web
  search; nothing here has been tried on a real deploy):**
  - Netlify Blobs holds one object up to 5 GB, is private (there are no public
    blob links), and can be read from functions and edge functions, which can
    return a blob as a stream. Netlify's own example does exactly that.
  - A buffered function response is capped at about 6 MB. Whether a streamed
    response of 20 MB is allowed on Netlify is **not confirmed**. Safe design
    that does not depend on it: answer with small slices (about 2 MB, HTTP
    206) so each reply stays far under 6 MB. Safari needs range support to
    play audio at all, so slices are required either way.
  - The audio files now in `site-audio/` total 8.8 MB (five songs: Abe's test
    song and four SANC sessions). `lib/tipjar.js` fails the build when a file
    is not on disk, so private songs need a flag that skips that check.
- **Plan:** audio lives in a private Blobs store (`audio`). The player asks
  `/api/audio-token` for a short-lived signed link (about 10 minutes, made
  with `TOOLS_SESSION_SECRET`), then plays `/api/audio/<token>`, which streams
  the song in slices. The token endpoint only answers requests from this site
  and approved embed sites (`collective.json` hosts). No limit on how much a
  visitor may listen (Abe, 2026-12-19). No download button, no guessable file names, no listing. The
  artist page and dashboards write songs to Blobs instead of committing
  files; the repo then holds only the song list (title, date, id) in
  `site.json`. Until a song is moved, the old public file keeps playing.
- **What this does not do:** it stops casual downloading, link sharing,
  hotlinking and bulk scraping of the repo. Someone determined can still
  record or script the same requests the player makes. It cannot remove
  copies already in git history or forks.
- **Abe decided (2026-12-19, typed):** everything goes into protected
  storage, SANC's own sessions included. He also wants the terms to say so,
  so artists feel comfortable sharing audio: add a plain line to `TERMS` in
  `artists.js` (songs are kept private and played only through the BIR Open
  Mic and its embeds, with no download button, and what this cannot stop)
  and bump `TERMS_VERSION`, **in the same PR that builds the protection**, so
  the terms never promise something not yet true.
- **Hosting decision (Abe, 2026-12-19, typed):** keep everything in Netlify.
  No site-wide pause: Abe will pay for the streaming and wants a budget
  figure. **No limits on how much anyone listens**, on the site or in an
  embed, and no pause or per-visitor cap. The one safety Abe wants designed:
  playback stops when the visitor leaves the page or the embed (shipped in
  #107). **Changed 2026-12-21 (Abe, typed, after a collective member's report):**
  playback now keeps going in the background (another tab, the tip link) and stops
  after 2 hours hidden instead. Still to decide: whether to keep a usage alarm that only tells Abe.
- **Cost estimate (unverified rates: 20 credits per GB, 58 MB per hour at
  128 kbps; add-on is $5.49 per 500 credits, about $10.98 per 1,000 credits;
  Personal plan, 1,000 credits a month, already topped up two or three
  times a week by Abe's other projects):** quiet (300 ten-minute plays) about
  60 credits, $0.66; active (3,000) about 600 credits, $6.59; busy (3,000
  full-hour plays) about 3,500 credits, $38; viral (20,000 ten-minute plays)
  about 4,000 credits, $44. Add 20 to 50 percent for seeking and replays. A
  full-hour play is about $0.013. Replace with real figures from the Traffic
  page and Netlify's usage breakdown after launch.
- **Decisions for Abe:** (1) ~~move SANC's own sessions too?~~ decided: yes.
  Still open: (2) rewrite git history to drop the five public files? Only Abe can
  do that (force-push to `main`), and forks keep copies, so the honest choice
  is to leave them or accept the rewrite; (3) go ahead with the build, which
  needs real-deploy testing that a cloud session cannot do, so Abe tries it on
  the deploy preview before merge.
- **Done when:** a short written plan with what it costs and what Abe must
  decide is in the final summary, and Abe has chosen.

## 25. Song library and set list builder, long live sessions

- **Status:** BUILT and merged (part 1 #110, part 2 #111, 2026-12-19). Every song stays in a library; the set list is the
  ordered pick (`setList` of song ids in `site.json`, on `tipJar` and on each
  `tipJar.guests[]`; `lib/tipjar.js` `applySetList`; helpers in
  `netlify/edge-lib/audio.js`). Abe: Tip jar dashboard, "Your library and set
  list" (tick On, Up/Down, Save set list; action `setlist`). Artists: same on
  `/artist/` once live (action `setlist`, one commit to `main`, no approval).
  A new upload still waits for Abe and joins the end of the set list when he
  publishes it. Removing a song also removes it from the set list; the last
  song on the set list cannot be removed while other songs sit in the library.
  Not tested on a real deploy. Still open: chapter times for a long recording,
  how Abe reviews an hour-long file. Note: titles of library songs that are
  off the set list are still in the public `site.json` (audio stays private).
- **Abe's design (2026-12-19):** every song an artist uploads stays in their
  library. The set list is the artist's own ordered pick from the library, and
  they change it at will. **Only new uploads need Abe's approval**; reordering
  or switching on and off songs he has already approved goes live on its own.
  Deleting from the library is separate from taking a song off the set list.
  The same applies to Abe's own SANC sessions in the tip jar dashboard.
- **Long sessions:** an artist (Abe included) may upload one long continuous
  recording, such as a live coffee-hour set with talking between songs. It is
  one library item and needs Abe's approval like any new upload; terms point 5
  (original, unreleased, no covers or samples) covers it. Abe plans to record
  one soon, so he can try it as soon as this is built.
- **Open for later:** optional chapter times so listeners can jump between the
  songs inside a long recording; how Abe reviews an hour-long file.
- **Agent work:** after item 24, raise the file size limit and the upload
  pieces for large files, add the library and set list to `/artist/` and the
  tip jar dashboard, store the set list in `site.json`, and test with a long
  file.

## 26. Live open mic room: a scheduled, streamed performance

- **Status:** BLOCKED (idea only, 2026-12-21; needs Abe's decisions below before any build). A big build, so it is for
  special open mic events that Abe schedules, not for every day.
- **The idea:** a collective member suggested (2026-12-21) a live open mic, where artists play their songs on video and
  a live audience watches in real time. The audio-only BIR Open Mic stays as it is; this would be an event room next to it.
- **What it might look like (a sketch for Abe, not a decision):** an event page (for example under `/open-mic/`) that
  shows the date and time and who is on the line-up before the event, the live video while it runs, the artists' tip links
  beside the performer who is on, and a way to see the performance afterwards or not (Abe's call). Abe schedules each
  event; nothing is always on.
- **Open decisions for Abe:**
  - How the video gets to the page. A hosted live-stream service whose player is embedded on our page (the site would
    ship no video of its own) is the likely route; the service, its cost and its rules are for Abe to choose. Nothing
    here has been checked against a real service yet, so no names, prices or limits are written down.
  - Who performs and how they send video (one host streaming, or several artists in turn), and how the changeover works.
  - Chat or reactions for the audience, and who moderates. Moderation stays with Abe as before (see CLAUDE.md, host
    and guest).
  - Whether events are recorded and kept, and how that fits the artists' agreement (terms v10 covers songs the artist has
    the rights to; live video is new and may need its own line, and a check with the artists).
  - How the small floating player and the live room share the page (the music should pause when the stream plays).
- **Agent work (after Abe decides):** research the chosen service and report its real limits and costs to Abe first;
  then an events list in `site.json` (title, start time, line-up as collective ids, stream link), an event page built by
  `build-merch.js`, the schedule shown on the open mic page, and tests. Never invent the stream link or the times.
- **Done when:** Abe schedules a test event and watches it go live and end on a phone.

## 27. Apple Music tab on the small player (maybe)

- **Status:** BLOCKED (a possible idea only, 2026-12-21; Abe is not sure he wants it, and it needs an Apple Music link from him).
- **The idea:** a fourth tab on the small floating player, next to SANC Releases, BIR Open Mic and The BIR Playlist, for
  listeners who use Apple Music. The Spotify tabs play only 30-second previews for people without a Spotify account, and
  an Apple Music tab would probably have the same limit (full songs for subscribers, previews for others). An iTunes
  account that only holds purchased songs is not a streaming subscription, so it probably would not unlock full
  playback. Both points are unverified (Apple's embed cannot be loaded from the cloud session).
- **Needs from Abe:** whether he wants it at all, and the Apple Music link to use (a SANC playlist or his artist page,
  copied from the Apple Music app with Share, then Copy Link). Never guess the link.
- **Agent work (if he says yes):** add the link to `site.json` `miniPlayer` (validated, build stops on a bad value, like
  the Spotify ids), add the field to `admin/config.yml`, draw the fourth tab in the tip jar script in `build-merch.js`
  with the embed loaded only when the tab is chosen, and note it in CLAUDE.md. Check the structure; the embed itself
  cannot be seen from the cloud session, so Abe checks it on his phone.
