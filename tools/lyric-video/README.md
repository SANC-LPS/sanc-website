# Lyric video maker

> **On your phone?** Use the page at `/lyric-video/` on the site instead of this tool
> (see the end of this file). This README is for the laptop version.

Makes a YouTube-ready MP4 (1920x1080) for each song: the album art blurred behind
the lyrics, one stanza at a time, crossfading as the song moves on, with the song's
audio. The look matches the Instagram lyric cards (`tools/content.js`).

It is a **local tool**: run it on a computer that has your song files. Nothing is
uploaded and no audio is downloaded from anywhere. Words come only from
`tools/content/lyrics/`; audio comes only from files you put in the `work/` folder.
`tools/lyric-video/work/` is gitignored, so audio and videos never enter the repo.

## One-time setup (on your laptop)

1. **Node.js 18 or newer** (nodejs.org). In Terminal (Mac) or PowerShell (Windows)
   check with `node --version`.
2. **ffmpeg**. Mac: `brew install ffmpeg`. Windows: `winget install ffmpeg`.
   Check with `ffmpeg -version`.
3. **Google Chrome** (the tool uses it to draw the frames). If it can't find
   Chrome, set `CHROME_PATH` to the Chrome program.
4. This repo on your laptop, up to date (`git pull` on `main`).
5. Optional, only for auto-timing: **Python 3**, then `pip install stable-ts`.
   This is a large download (it brings in PyTorch). Skip it if you would rather
   set the times by hand; the editor works without it.

## Per song (run these in Terminal, from the repo folder)

**1. Put the audio in place.** One file per song at
`tools/lyric-video/work/audio/<album-id>/<track-slug>.wav` (`.mp3`, `.flac`,
`.m4a`, `.aac` or `.ogg` also work). The file name must be exactly the track
slug. `node tools/lyric-video.js list` shows every song and what it still needs.

| Album folder | Track file names (before the extension) |
|---|---|
| `great-peace` | `my-grace-is-sufficient`, `the-power-of-christ`, `a-hope-you-can-share`, `shout-your-amen` |
| `able-to-enable` | `by-the-word-you-spoke`, `my-good-shepherd`, `all-my-days`, `set-apart` |
| `pilgrims-progress` | `let-sinners-fly`, `a-sinner-s-lament`, `sovereign-grace`, `pilgrim-s-progress`, `kiss-the-son`, `a-devil-s-agent`, `deliver-me`, `cool-and-the-flame` |

("A Sinner's Lament (Intro)" is instrumental and has no lyrics, so it gets no video.)

**2. (Optional) Auto-time it.**

```
node tools/lyric-video.js align great-peace "Shout Your Amen"
```

This lines the lyrics up with the audio and writes a first-pass time for each
stanza. Sung vocals over a full band are hard for speech models, so treat it as a
starting point.

**3. Check and correct the times.**

```
node tools/lyric-video.js edit great-peace "Shout Your Amen"
```

Open the address it prints (`http://localhost:8787/`) in your browser. Play the
song. Click a stanza, then press **N** at the moment it starts (or type a time like
`1:23.4`). The preview box shows what will be on screen at the playhead. Set the
**end** row to where the lyrics stop (the title card comes back). Click
**Save timings**, then press Ctrl+C in Terminal. You can come back to it any time;
saved times reload.

**4. Make the video.**

```
node tools/lyric-video.js render great-peace "Shout Your Amen"
```

The MP4 is written to `tools/lyric-video/work/out/great-peace/shout-your-amen.mp4`.
Upload it to YouTube. Roughly a minute per song to encode on a laptop.

## Notes

- If you change a lyric file, the stanza count may change; run `edit` again and
  re-save before rendering. Render stops with a clear message if the counts differ.
- A stanza that is very long is shrunk to fit (the longest, 14 lines, was checked).
- The title card shows before the first stanza and again after the end time.
- Options: `--port N` (edit, if 8787 is busy), `--model NAME` (align, a Whisper
  model size such as `small` for better accuracy), `--out DIR` (render).

## Phone version (no laptop)

Open `https://secondadamnewcreations.com/lyric-video/` on your phone (it is not linked
from the site and search engines are told to skip it).

1. Pick the album and track, then **Song file** and choose the song from your phone,
   Google Drive or iCloud Drive. The file stays on the phone.
2. Press **Play**. Each time a line starts being sung, tap the big button (**Line N of M
   starts NOW**). In the picture above, every word lights up (gold, then cream) as it is
   sung; words you did not tap are spread across the line by length. Tap **Lyrics end NOW**
   where the words stop. To fix a word that is early or late, set **How to tap** to
   **Tap each WORD**, tap that word in the list (tapped words are underlined), seek to it,
   and tap the big button, or nudge the selected word by 0.1s. Tap a line to jump to it.
   Your times are remembered on the phone.
   Pick a **Lyric style** (karaoke sweep, glow, reveal, slide up, pop, typewriter, or one
   line at a time) and tap **Preview this style** to see it on the first stanza. To check
   your timing, set **Playback speed** to half, turn on **Loop the selected line**, and
   watch the outlined word in the list follow the song.
   If the song repeats a verse or chorus that is only written once, tap **Repeat** above
   that section in the list (or pick any stanza under the list and add it after the
   selected section). **Remove** deletes a section. The order is remembered per song.
   **Edit words** changes the words of one section (for example a repeat that only sings
   "for you."). Edited words are saved on the phone only; the lyric files in the repo are
   not changed. Lines whose word count changes need their times set again.
   The page is laid out in the order you use it: **Place the words (automatic)** first, then
   **Play it back and check** (with **Fix the timing by hand** folded away under it), then
   **Lyric style and effects** (folded away), then **Make the video**.
   **Automatic timing (beta)** puts a time on every word for you: tap **Place the
   words automatically** (under **Options** you can pick the listening model, Better about 77 MB
   the first time or Fast about 41 MB), and wait (the song is listened to on the phone; nothing is uploaded).
   It matches what it hears to your lyrics in order, so a misheard word does not lose its
   place; words it could not hear are spread between the ones it could, and lines that were
   mostly guessed are marked **check**. Then play it back and fix only what is off.
   Under **Options** there is a second **Method**, **Exact fit**: instead of transcribing the
   song, it takes your lyrics as given and finds where each letter fits in the sound
   (forced alignment with a wav2vec2 model, about 95 MB the first time). It is very exact when
   the voice is clear and can drift when the music drowns the voice; low-confidence lines are
   marked **check**. Try both on a song and keep the one that lands closer.
   **Tap, then match (step 2 and 3 on the page):** press Play and tap the big button every
   time the next word starts (or the next line: choose under **Each tap marks**; word is the
   default). Each tap becomes a row in step 3 that
   shows its time and the lyric it was given (the next word or line in order, shown highlighted). Tap a row to hear the
   song from there; change the lyric with the Earlier/Later buttons or the list (the later taps
   follow along unless that box is unticked), nudge it 0.1 s, add a tap at the playing spot, or
   delete it. Undo steps back. Taps with no lyric left show in red on the timeline.
   To fix timing by hand, use the **timeline** under the playback controls: it shows the
   waveform with every word at the time it is sung. **Drag a word** left or right to move it
   (the song plays from that spot while you drag, and a word cannot pass its neighbours);
   **drag anywhere else** to scrub through the song and listen; **Zoom in/out** changes how
   much of the song is on screen; **Undo move** steps back. Under "When I drag a word, move"
   choose just that word, the rest of its line, or everything after it (the quick way to fix a
   stanza that drifted). The old tap-along tools are folded under **Tap along instead**.
   **Undo automatic timing** restores your earlier taps; **All words earlier/later 0.1s**
   moves everything at once. The song is listened to in pieces of about a minute and each piece is
   saved on the phone, so if the page reloads part way, the next run carries on from the last
   saved piece (pick the same song file again). The first run downloads the model from huggingface.co and the
   phone keeps it afterwards.
3. Tap **Make video**. The phone plays the song and records the video as it plays, so it
   takes as long as the song. Keep the page open and the screen on. Then **Save video**
   (or **Share**) and upload it from the YouTube app.

The page needs the lyrics, so `lyric-video/lyrics.json` (generated from
`tools/content/lyrics/` by `build-lyricvideo.js`) is public. Recording quality depends on
the phone's browser: iPhone Safari saves MP4, Android Chrome saves MP4 or WebM.

## Look and effects, ending card and post text (phone page)

Step 5 of `/lyric-video/` sets, for every video made on that phone (saved in `localStorage` `lv:fx`):
text size, font and highlight colour; **shaky screen** (Light/Medium/Heavy, either steady or
following the song's loudness, measured from the decoded song on the phone); **intro** and
**outro** (fade, or fade with a slow zoom); and an optional **ending card** that is appended
after the song (the video is that many seconds longer) with the website, the merch page, the
album's stream/buy link and the Instagram name. Changes redraw the preview in step 4
immediately; **Preview from the start** and **Preview the ending** play it.

Every fact on the ending card and in the post text comes from the site's own data through
`lyric-video/lyrics.json` (written by `build-lyricvideo.js`): site URL, album year, `smartUrl`
(`merch.json`), art credit (`music.json`), the Instagram handle, hashtags and `credit` line
(`tools/content/config.json`). A link that is not set is left out. Step 7 turns those into a
YouTube title, description (with the lyrics, optional), tags, and a short caption, each with a
Copy button.

**Holding the last word.** A word lasts until the next word starts, except the last word of a
line, which used to last only about 0.075 s per letter. Step 5 now has **The last word of each
line lasts**: short (as before), about 1 s, about 2 s, or until the next line starts (up to
5 s, and never past the next line); the default is until the next line starts. To set one word
by hand, tap its box on the timeline in step 4 and use **Hold word longer / shorter 0.25s**
(saved with the song's times on that phone; the box on the timeline gets wider or narrower and the
timeline label shows how long it lasts).
