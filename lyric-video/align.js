/* Automatic word timing for the lyric video page (ES5, no build step).
 *
 * 1. decode(file)      turns the song into 16 kHz mono samples, on this phone.
 * 2. transcribe(...)   listens with a small speech model (Whisper, run in the browser;
 *                      the audio never leaves the phone) and returns every word it heard
 *                      with start and end times.
 * 3. place(...)        matches what it heard to the KNOWN lyrics, in order, and gives every
 *                      lyric word a time. Words it could not hear are spread between the
 *                      words it could, so a mishearing never loses your place.
 *
 * The matching in place() is plain code with no model, so it can be tested alone.
 */
(function () {
  var LV = window.LVAlign = {};
  var base = (function () {
    var s = document.currentScript; var u = s && s.src ? s.src : location.href;
    return u.replace(/[^\/]*$/, '');
  })();
  var MODELS = { fast: 'Xenova/whisper-tiny.en', better: 'Xenova/whisper-base.en' };
  var pipes = {};

  // ---------------------------------------------------------------- decode
  LV.decode = function (file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('Could not read the song file.')); };
      fr.onload = function () {
        var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
        var finished = false;
        var done = function (buf) {
          if (finished) return; finished = true;
          try { ac.close(); } catch (e) { }
          // Resample to 16 kHz mono with an offline context.
          var n = Math.ceil(buf.duration * 16000), OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          var oc = new OC(1, n, 16000), src = oc.createBufferSource();
          src.buffer = buf; src.connect(oc.destination); src.start(0);
          var p = oc.startRendering();
          var fin = function (r) { resolve(r.getChannelData(0)); };
          if (p && p.then) p.then(fin, reject); else oc.oncomplete = function (e) { fin(e.renderedBuffer); };
        };
        var p2 = ac.decodeAudioData(fr.result, done, function () { reject(new Error('This phone could not read that audio file.')); });
        if (p2 && p2.then) p2.then(done, function () { reject(new Error('This phone could not read that audio file.')); });
      };
      fr.readAsArrayBuffer(file);
    });
  };

  // ---------------------------------------------------------------- listen
  function loadPipe(kind, onStatus) {
    if (pipes[kind]) return pipes[kind];
    var model = MODELS[kind] || MODELS.fast;
    pipes[kind] = import(base + 'vendor/transformers.min.js').then(function (T) {
      T.env.allowLocalModels = false;
      T.env.useBrowserCache = true;
      T.env.backends.onnx.wasm.proxy = true; // run the listening in a worker so this page stays responsive
      T.env.backends.onnx.wasm.wasmPaths = { mjs: base + 'vendor/ort-wasm-simd-threaded.mjs', wasm: base + 'vendor/ort-wasm-simd-threaded.wasm' };
      var seen = {};
      return T.pipeline('automatic-speech-recognition', model, {
        device: 'wasm', dtype: 'q8',
        progress_callback: function (p) {
          if (!p || !onStatus) return;
          if (p.status === 'progress' && p.file) { seen[p.file] = p; var tot = 0, got = 0, k; for (k in seen) { tot += seen[k].total || 0; got += seen[k].loaded || 0; } if (tot) onStatus('Downloading the listening model (first time only): ' + Math.round(got / tot * 100) + '%'); }
        }
      });
    });
    pipes[kind].catch(function () { delete pipes[kind]; });
    return pipes[kind];
  }
  // samples: Float32Array at 16 kHz. Returns [{w, s, e}] words heard.
  // The song is listened to in pieces of about a minute (with a little overlap), and what
  // was heard is saved on the phone after every piece. If the phone reloads the page part
  // way (it can run out of memory), the next run carries on from the last saved piece. The
  // saved result is also reused if you place the same song again.
  var SEG = 60, OVER = 5;
  function cacheGet(key) { try { var c = JSON.parse(localStorage.getItem(key) || 'null'); return c && c.v === 1 ? c : null; } catch (e) { return null; } }
  function cachePut(key, c) { try { localStorage.setItem(key, JSON.stringify(c)); } catch (e) { } }
  LV.transcribe = function (samples, kind, onStatus, cacheKey) {
    var total = Math.max(1, Math.ceil((samples.length / 16000 - OVER) / SEG)), key = cacheKey ? 'lvh:' + cacheKey + ':' + kind + ':' + samples.length : null;
    var c = (key && cacheGet(key)) || { v: 1, done: 0, words: [] };
    if (c.done >= total) { if (onStatus) onStatus('Using the listening saved on this phone from earlier'); return Promise.resolve(c.words); }
    return loadPipe(kind, onStatus).then(function (asr) {
      var k = c.done;
      function next() {
        if (k >= total) return Promise.resolve();
        var a = k * SEG, b = Math.min(samples.length / 16000, a + SEG + OVER);
        if (onStatus) onStatus('Listening to the song: part ' + (k + 1) + ' of ' + total + (c.done ? ' (carrying on from a saved part)' : ''));
        return asr(samples.subarray(Math.floor(a * 16000), Math.ceil(b * 16000)), { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 }).then(function (out) {
          var ch = (out && out.chunks) || [], i, ts, lo = k === 0 ? 0 : a + OVER / 2, hi = k === total - 1 ? 1e9 : a + SEG + OVER / 2, st;
          for (i = 0; i < ch.length; i++) {
            ts = ch[i].timestamp || [null, null]; if (ts[0] == null) continue;
            st = ts[0] + a;
            if (st < lo || st >= hi) continue; // the overlap belongs to the neighbouring part
            c.words.push({ w: String(ch[i].text || ''), s: st, e: (ts[1] != null ? ts[1] : ts[0] + 0.3) + a });
          }
          k++; c.done = k; if (key) cachePut(key, c);
          return next();
        });
      }
      return next();
    }).then(function () { return c.words; });
  };

  // ---------------------------------------------------------------- exact fit
  // Second method: "forced alignment". A speech model (wav2vec2) gives letter probabilities for
  // every 20 ms of the song, and LVCtc fits YOUR lyrics through them in order. Nothing is
  // transcribed, so it cannot skip a stanza or latch onto the wrong repeat of a chorus. It is
  // very exact when the voice is clear and can drift when the music drowns the voice, so each
  // word gets a confidence and the weak ones are marked.
  var CTC_MODEL = 'Xenova/wav2vec2-base-960h', ctcPipe = null;
  function loadCtc(onStatus) {
    if (ctcPipe) return ctcPipe;
    ctcPipe = import(base + 'vendor/transformers.min.js').then(function (T) {
      T.env.allowLocalModels = false; T.env.useBrowserCache = true;
      T.env.backends.onnx.wasm.proxy = true;
      T.env.backends.onnx.wasm.wasmPaths = { mjs: base + 'vendor/ort-wasm-simd-threaded.mjs', wasm: base + 'vendor/ort-wasm-simd-threaded.wasm' };
      var seen = {};
      return Promise.all([
        fetch('https://huggingface.co/' + CTC_MODEL + '/resolve/main/vocab.json').then(function (r) { if (!r.ok) throw new Error('Could not download the letter list (' + r.status + ').'); return r.json(); }),
        T.AutoModelForCTC.from_pretrained(CTC_MODEL, {
          device: 'wasm', dtype: 'q8',
          progress_callback: function (p) {
            if (!p || !onStatus) return;
            if (p.status === 'progress' && p.file) { seen[p.file] = p; var tot = 0, got = 0, k; for (k in seen) { tot += seen[k].total || 0; got += seen[k].loaded || 0; } if (tot) onStatus('Downloading the listening model (first time only): ' + Math.round(got / tot * 100) + '%'); }
          }
        })
      ]).then(function (r) { return { T: T, vocab: r[0], model: r[1] }; });
    });
    ctcPipe.catch(function () { ctcPipe = null; });
    return ctcPipe;
  }
  function hashWords(words) { var h = 5381, i, t = words.join(' '); for (i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
  // samples: 16 kHz mono. words: lyric words in song order. Returns { t: [seconds], score: [log-prob or null] }.
  LV.alignCtc = function (samples, words, onStatus, cacheKey) {
    var key = cacheKey ? 'lvc:' + cacheKey + ':' + hashWords(words) + ':' + samples.length : null, c;
    if (key) { try { c = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { c = null; } if (c && c.v === 1 && c.t && c.t.length === words.length) { if (onStatus) onStatus('Using the result saved on this phone from earlier'); return Promise.resolve(c); } }
    return loadCtc(onStatus).then(function (M) {
      var WIN = 16 * 16000, PAD = 2 * 16000, FR = 320, V = 32, TT = Math.floor(samples.length / FR), lp = new Float32Array(TT * V), a = 0, n = Math.max(1, Math.ceil(samples.length / WIN)), k = 0, i;
      for (i = 0; i < lp.length; i++) lp[i] = -30;
      function next() {
        if (a >= samples.length) return Promise.resolve();
        var s0 = Math.max(0, a - PAD), s1 = Math.min(samples.length, a + WIN + PAD), seg = samples.subarray(s0, s1), m = 0, v = 0, j, d, inp = new Float32Array(seg.length), base0 = a;
        k++; if (onStatus) onStatus('Listening to the song: part ' + k + ' of ' + n);
        for (j = 0; j < seg.length; j++) m += seg[j]; m /= seg.length;
        for (j = 0; j < seg.length; j++) { d = seg[j] - m; v += d * d; }
        v = Math.sqrt(v / seg.length + 1e-7);
        for (j = 0; j < seg.length; j++) inp[j] = (seg[j] - m) / v;
        return M.model({ input_values: new M.T.Tensor('float32', inp, [1, inp.length]) }).then(function (o) {
          var lg = o.logits.data, Tf = o.logits.dims[1], f0 = Math.round(s0 / FR), t, gf, tm, mx, se, q;
          for (t = 0; t < Tf; t++) {
            gf = f0 + t; if (gf >= TT) break;
            tm = gf * FR; if (tm < base0 || tm >= base0 + WIN) continue; // keep the middle of each window
            mx = -1e9; for (q = 0; q < V; q++) { if (lg[t * V + q] > mx) mx = lg[t * V + q]; }
            se = 0; for (q = 0; q < V; q++) se += Math.exp(lg[t * V + q] - mx);
            se = Math.log(se) + mx;
            for (q = 0; q < V; q++) lp[gf * V + q] = lg[t * V + q] - se;
          }
          a += WIN; return next();
        });
      }
      return next().then(function () {
        if (onStatus) onStatus('Fitting your lyrics to the song...');
        var tg = window.LVCtc.target(words, M.vocab, M.vocab['|']);
        var res = window.LVCtc.align(lp, TT, V, tg.ids, M.vocab['<pad>']);
        if (!res) throw new Error('The song is too short for these lyrics.');
        var wt = window.LVCtc.wordTimes(res, tg.spans, 0.02), out = { v: 1, t: wt.t.map(function (x) { return Math.round(x * 100) / 100; }), score: wt.score.map(function (x) { return x == null ? null : Math.round(x * 100) / 100; }) };
        if (key) { try { localStorage.setItem(key, JSON.stringify(out)); } catch (e) { } }
        return out;
      });
    });
  };

  // ---------------------------------------------------------------- match
  function norm(w) { return String(w).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  // How alike two words are, -1 (nothing) to 3 (the same). Singing is mis-heard a lot,
  // so near misses still count a little.
  function sim(a, b) {
    if (!a || !b) return -1;
    if (a === b) return 3;
    var n = Math.max(a.length, b.length), d = lev(a, b);
    if (n >= 4 && d <= 1) return 2;
    if (n >= 5 && d <= 2) return 1;
    if (a.length >= 3 && b.length >= 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return 1;
    return -1;
  }
  function lev(a, b) {
    var i, j, p = [], c, t;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      c = [i];
      for (j = 1; j <= b.length; j++) { t = p[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1); c[j] = Math.min(t, p[j] + 1, c[j - 1] + 1); }
      p = c;
    }
    return p[b.length];
  }
  // Align two word lists in order (Needleman-Wunsch). Returns, for every lyric word,
  // the index of the heard word it matches, or -1.
  // starts (optional): starts[i] is true when lyric word i begins a lyric line. With it the
  // matching knows about lines, which matters when a song repeats the same line again and again
  // (the words alone cannot tell which repeat was sung): a written line with nothing heard in
  // it costs extra (K), skipping over a new heard phrase in the middle of a written line costs extra (Q), and a new phrase in what was heard (a pause, or a full stop) lining up
  // with a new written line earns a small bonus. So each sung line stays with its own written
  // line instead of everything shifting by one line.
  LV.align = function (lyric, heard, starts) {
    var n = lyric.length, m = heard.length, W = m + 1, i, j, f, nf, s, sc, v, k, GAP = -1, K = starts ? 2.5 : 0, Q = 1.5, ps = [], res = [];
    for (j = 0; j < m; j++) { ps.push(j === 0 || heard[j].s - heard[j - 1].s > 1.5 || /[.!?]\s*$/.test(heard[j - 1].w)); }
    var a = lyric.map(norm), b = heard.map(function (h) { return norm(h.w); });
    var H = [new Float32Array((n + 1) * W), new Float32Array((n + 1) * W)], T = [new Uint8Array((n + 1) * W), new Uint8Array((n + 1) * W)];
    // T: bits 0-1 the move (0 diagonal, 1 up, 2 left), bit 2 the flag it came from
    for (f = 0; f < 2; f++) for (k = 0; k < H[f].length; k++) H[f][k] = -1e9;
    for (j = 0; j <= m; j++) { H[1][j] = 0; T[1][j] = 2; } // hearing extra words before the lyrics is free
    for (i = 1; i <= n; i++) {
      var ls = starts ? !!starts[i - 1] : false;
      for (j = 0; j <= m; j++) {
        k = i * W + j;
        for (f = 0; f < 2; f++) {
          // from the row above: the flag f belongs to the line of word i-2; a new line closes it
          var pen = (ls && i > 1 && !f) ? K : 0;
          v = H[f][k - W];
          if (v > -1e8) {
            nf = ls ? 0 : f; // up: word i unmatched
            v = v + GAP - pen;
            if (v > H[nf][k]) { H[nf][k] = v; T[nf][k] = 1 | (f << 2); }
            if (j > 0) {
              s = sim(a[i - 1], b[j - 1]);
              sc = s;
              if (starts) { if (s > 0) sc += (ls && ps[j - 1]) ? 1 : (ls !== ps[j - 1] ? -0.5 : 0); else if (ps[j - 1] && !ls && i > 1) sc -= Q; }
              nf = s > 0 ? 1 : (ls ? 0 : f);
              v = H[f][k - W - 1] - pen + sc;
              if (H[f][k - W - 1] > -1e8 && v > H[nf][k]) { H[nf][k] = v; T[nf][k] = 0 | (f << 2); }
            }
          }
        }
        if (j > 0) for (f = 0; f < 2; f++) {
          v = H[f][k - 1];
          if (v > -1e8) { v += (i === n ? 0 : GAP) - (starts && i > 0 && i < n && !starts[i] && ps[j - 1] ? Q : 0); if (v > H[f][k]) { H[f][k] = v; T[f][k] = 2 | (f << 2); } }
        }
      }
    }
    for (i = 0; i < n; i++) res.push(-1);
    f = (H[1][n * W + m] >= H[0][n * W + m] - K) ? 1 : 0; i = n; j = m;
    while (i > 0 && j > 0) {
      k = i * W + j; v = T[f][k];
      var mv = v & 3, pf = v >> 2;
      if (mv === 0) { if (sim(a[i - 1], b[j - 1]) > 0) res[i - 1] = j - 1; i--; j--; }
      else if (mv === 1) i--; else j--;
      f = pf;
    }
    return res;
  };

  function weight(w) { return norm(w).length + 2; }
  // lyric: array of words (in song order). heard: [{w,s,e}]. Returns
  // { t: [seconds per lyric word], hit: [true when the word was actually heard],
  //   matched: count, near: number of heard words that were close but not exact }.
  LV.place = function (lyric, heard, duration, starts) {
    var map = LV.align(lyric, heard, starts), n = lyric.length, t = [], hit = [], i, j, k, matched = 0;
    for (i = 0; i < n; i++) { t.push(null); hit.push(false); }
    for (i = 0; i < n; i++) { if (map[i] >= 0) { t[i] = heard[map[i]].s; hit[i] = true; matched++; } }
    if (!matched) return { t: t, hit: hit, matched: 0 };
    // spread the words that were not heard between the ones that were
    i = 0;
    while (i < n) {
      if (hit[i]) { i++; continue; }
      j = i; while (j < n && !hit[j]) j++;
      var lo = i > 0 ? heard[map[i - 1]].e : null, hi = j < n ? t[j] : null, ws = 0, acc = 0, a0, a1;
      for (k = i; k < j; k++) ws += weight(lyric[k]);
      if (lo == null) { a1 = hi; a0 = Math.max(0, hi - 0.35 * (j - i)); }
      else if (hi == null) { a0 = lo; a1 = lo + 0.35 * (j - i); }
      else { a0 = Math.min(lo, hi); a1 = hi; }
      if (a1 < a0) a1 = a0;
      // A long silence around unheard words: the ones that finish the line just heard stay close
      // after it and the rest sit close before the next heard word, instead of being smeared
      // across the whole gap.
      var cut = j, per = 0.5, lead;
      if (starts && lo != null && hi != null && (a1 - a0) > 0.9 * (j - i)) {
        cut = i; while (cut < j && !starts[cut]) cut++;
        for (k = i; k < cut; k++) t[k] = a0 + per * (k - i);
        lead = (cut > i && cut < j) ? a1 - per * (j - cut) : a1;
        for (k = cut; k < j; k++) t[k] = Math.max(a0 + per * (cut - i), lead + per * (k - cut));
        if (cut === j) { for (k = i; k < j; k++) t[k] = a0 + per * (k - i); }
        else if (cut === i) { for (k = i; k < j; k++) t[k] = Math.max(a0, a1 - per * (j - k)); }
      } else {
        for (k = i; k < j; k++) { t[k] = a0 + (a1 - a0) * acc / ws; acc += weight(lyric[k]); }
      }
      i = j;
    }
    // times must only go forward
    for (i = 1; i < n; i++) { if (t[i] < t[i - 1]) t[i] = t[i - 1]; }
    for (i = 0; i < n; i++) t[i] = Math.round(Math.max(0, t[i]) * 10) / 10;
    return { t: t, hit: hit, matched: matched };
  };
})();
