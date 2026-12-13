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

- **Status:** READY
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

- **Status:** READY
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

- **Status:** READY
- **Needs from Abe:** nothing.
- **Agent work:** Audit the site for the band name ("Second Adam & the New
  Creations"), the `sameAs` links in the MusicGroup JSON-LD, the footer and
  social links, and the stream links on every album page. List each
  inconsistency or missing platform in a table in the PR description. Fix only
  what is on the site. Off-site profiles (Spotify/Apple for Artists, YouTube,
  Bandcamp tags, Search Console) belong to Abe: list them as his checklist and
  don't touch them.
- **Done when:** the table is in the PR and the site-side fixes are committed.
