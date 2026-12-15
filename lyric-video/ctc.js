/* CTC forced alignment (ES5, no dependencies, testable without a browser).
 *
 * Given frame-by-frame letter probabilities from a speech model and the KNOWN text, find the
 * most likely frame for every letter, in order. Unlike matching against what a model
 * transcribed, this cannot skip a stanza or lock onto the wrong repeat of a chorus: every
 * letter of your lyrics gets a place, in order, wherever the sound fits best.
 */
(function () {
  var C = window.LVCtc = {};
  var NEG = -1e30;

  // lp: Float32Array, T rows x V columns of log-probabilities. ids: target token ids (letters
  // and word separators). Returns { first: [frame of each token's first frame], last: [...],
  // peak: [log-prob of the token at its best frame] } or null if the audio is too short.
  C.align = function (lp, T, V, ids, blank) {
    var L = ids.length, S = 2 * L + 1, t, s, a, b, c, best, bp, k;
    if (!L || T < L) return null;
    var z = new Int32Array(S);
    for (s = 0; s < S; s++) z[s] = (s % 2 === 0) ? blank : ids[(s - 1) >> 1];
    var prev = new Float32Array(S), cur = new Float32Array(S), back = new Uint8Array(T * S);
    for (s = 0; s < S; s++) prev[s] = NEG;
    prev[0] = lp[blank]; if (S > 1) prev[1] = lp[z[1]];
    for (t = 1; t < T; t++) {
      var row = t * V, o = t * S;
      for (s = 0; s < S; s++) {
        a = prev[s]; bp = 0;
        if (s >= 1) { b = prev[s - 1]; if (b > a) { a = b; bp = 1; } }
        if (s >= 2 && z[s] !== blank && z[s] !== z[s - 2]) { c = prev[s - 2]; if (c > a) { a = c; bp = 2; } }
        cur[s] = a + lp[row + z[s]]; back[o + s] = bp;
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    // best end state: last token or the blank after it
    s = (S > 1 && prev[S - 2] > prev[S - 1]) ? S - 2 : S - 1;
    var path = new Int32Array(T);
    for (t = T - 1; t >= 0; t--) {
      path[t] = s;
      if (t > 0) s -= back[t * S + s];
    }
    var first = [], last = [], peak = [];
    for (k = 0; k < L; k++) { first.push(-1); last.push(-1); peak.push(NEG); }
    for (t = 0; t < T; t++) {
      s = path[t];
      if (s % 2 === 1) {
        k = (s - 1) >> 1;
        if (first[k] < 0) first[k] = t;
        last[k] = t;
        best = lp[t * V + ids[k]]; if (best > peak[k]) peak[k] = best;
      }
    }
    return { first: first, last: last, peak: peak };
  };

  // words: array of strings (the lyrics in order). vocab: { char: id }. Returns the target
  // ids plus, for each word, the index range of its letters inside the target.
  C.target = function (words, vocab, sep) {
    var ids = [], spans = [], i, j, ch, w, a;
    for (i = 0; i < words.length; i++) {
      w = String(words[i]).toUpperCase().replace(/[\u2019\u2018]/g, "'").replace(/[^A-Z']/g, '');
      a = ids.length;
      for (j = 0; j < w.length; j++) { ch = w.charAt(j); if (vocab[ch] != null) ids.push(vocab[ch]); }
      spans.push(ids.length > a ? [a, ids.length - 1] : null);
      if (ids.length > a && i < words.length - 1 && sep != null) ids.push(sep);
    }
    return { ids: ids, spans: spans };
  };

  // Turn token frames into a time for every word. Words with no letters (numbers, symbols)
  // are placed between their neighbours. frameSec is 0.02 for wav2vec2.
  C.wordTimes = function (res, spans, frameSec) {
    var n = spans.length, t = [], e = [], sc = [], i, sp, k, s0, sum, cnt, j, lo, hi;
    for (i = 0; i < n; i++) {
      sp = spans[i];
      if (!sp) { t.push(null); e.push(null); sc.push(null); continue; }
      t.push(res.first[sp[0]] * frameSec); e.push((res.last[sp[1]] + 1) * frameSec);
      sum = 0; cnt = 0;
      for (k = sp[0]; k <= sp[1]; k++) { sum += res.peak[k]; cnt++; }
      sc.push(sum / cnt);
    }
    // fill words that had no letters
    for (i = 0; i < n; i++) {
      if (t[i] != null) continue;
      j = i; while (j < n && t[j] == null) j++;
      lo = i > 0 ? e[i - 1] : 0; hi = j < n ? t[j] : lo + 0.3 * (j - i);
      for (k = i; k < j; k++) { t[k] = lo + (hi - lo) * (k - i) / (j - i); e[k] = t[k]; sc[k] = null; }
      i = j - 1;
    }
    return { t: t, e: e, score: sc };
  };
})();
