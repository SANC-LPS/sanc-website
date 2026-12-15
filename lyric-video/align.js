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
  LV.align = function (lyric, heard) {
    var n = lyric.length, m = heard.length, i, j, s, up, left, diag, GAP = -1, H = [], T = [], res = [];
    var a = lyric.map(norm), b = heard.map(function (h) { return norm(h.w); });
    for (i = 0; i <= n; i++) { H[i] = []; T[i] = []; for (j = 0; j <= m; j++) { H[i][j] = 0; T[i][j] = 0; } }
    for (i = 1; i <= n; i++) { H[i][0] = i * GAP; T[i][0] = 1; }
    for (j = 1; j <= m; j++) { H[0][j] = 0; T[0][j] = 2; } // hearing extra words before the lyrics is free
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        s = sim(a[i - 1], b[j - 1]);
        diag = H[i - 1][j - 1] + s; up = H[i - 1][j] + GAP; left = H[i][j - 1] + (i === n ? 0 : GAP);
        if (diag >= up && diag >= left) { H[i][j] = diag; T[i][j] = 0; } else if (up >= left) { H[i][j] = up; T[i][j] = 1; } else { H[i][j] = left; T[i][j] = 2; }
      }
    }
    for (i = 0; i < n; i++) res.push(-1);
    i = n; j = m;
    while (i > 0 && j > 0) {
      if (T[i][j] === 0) { if (sim(a[i - 1], b[j - 1]) > 0) res[i - 1] = j - 1; i--; j--; }
      else if (T[i][j] === 1) i--; else j--;
    }
    return res;
  };

  function weight(w) { return norm(w).length + 2; }
  // lyric: array of words (in song order). heard: [{w,s,e}]. Returns
  // { t: [seconds per lyric word], hit: [true when the word was actually heard],
  //   matched: count, near: number of heard words that were close but not exact }.
  LV.place = function (lyric, heard, duration) {
    var map = LV.align(lyric, heard), n = lyric.length, t = [], hit = [], i, j, k, matched = 0;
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
      for (k = i; k < j; k++) { t[k] = a0 + (a1 - a0) * acc / ws; acc += weight(lyric[k]); }
      i = j;
    }
    // times must only go forward
    for (i = 1; i < n; i++) { if (t[i] < t[i - 1]) t[i] = t[i - 1]; }
    for (i = 0; i < n; i++) t[i] = Math.round(Math.max(0, t[i]) * 10) / 10;
    return { t: t, hit: hit, matched: matched };
  };
})();
