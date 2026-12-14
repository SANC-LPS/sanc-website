"""Optional auto-timing for tools/lyric-video.js (the "align" command).

Lines up the words in a lyrics file with a song using stable-ts (Whisper) and
writes the time each stanza starts. It never changes the words: the lyrics file
is the text that is aligned.

  python3 align.py <audio> <lyrics.txt> <out.json> [model]

Install once:  pip install stable-ts
Sung vocals with a full band are hard for speech models, so treat the result as
a first pass and correct it in the editor (the "edit" command).
"""
import json
import re
import sys


def main():
    if len(sys.argv) < 4:
        sys.stderr.write("usage: align.py <audio> <lyrics.txt> <out.json> [model]\n")
        return 1
    audio, lyrics_path, out = sys.argv[1:4]
    model_name = sys.argv[4] if len(sys.argv) > 4 else "base"
    try:
        import stable_whisper
    except ImportError:
        sys.stderr.write("stable-ts is not installed. Run:  pip install stable-ts\n")
        return 2

    text = open(lyrics_path, encoding="utf-8").read().replace("\r", "")
    stanzas = [s.strip() for s in re.split(r"\n\s*\n", text) if s.strip()]
    counts = [len(s.split()) for s in stanzas]
    total_words = sum(counts)

    model = stable_whisper.load_model(model_name)
    result = model.align(audio, "\n".join(stanzas), language="en")
    words = list(result.all_words())

    match = len(words) == total_words
    starts = []
    idx = 0
    for c in counts:
        if match:
            starts.append(float(words[idx].start))
        else:
            # Word counts differ: place each stanza proportionally among the aligned words.
            j = min(len(words) - 1, int(round(idx * len(words) / max(total_words, 1))))
            starts.append(float(words[j].start))
        idx += c
    end = float(words[-1].end) if words else None

    with open(out, "w", encoding="utf-8") as f:
        json.dump({"stanza_starts": starts, "end": end, "word_count_match": match}, f)
    return 0


if __name__ == "__main__":
    sys.exit(main())
