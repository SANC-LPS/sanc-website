// Lyric video maker. Local tool, no npm dependencies, no network (fonts load
// from Google Fonts when the frames are rendered). See tools/lyric-video/README.md.
//
//   node tools/lyric-video.js list
//   node tools/lyric-video.js align  <album-id> "<track name>"   (optional auto-timing, needs stable-ts)
//   node tools/lyric-video.js edit   <album-id> "<track name>"   (timing editor in your browser)
//   node tools/lyric-video.js render <album-id> "<track name>"   (writes the MP4)
//   options: --port N (edit)  --model NAME (align)  --out DIR (render)
//
// Words come only from tools/content/lyrics/<album-id>/<track-slug>.txt (stanzas
// separated by a blank line). Audio comes only from files you put in
// tools/lyric-video/work/audio/<album-id>/. Nothing is invented and no audio is
// downloaded from anywhere. Everything under work/ is gitignored.

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const WORK = path.join(__dirname, 'lyric-video', 'work');
const LYRICS = path.join(__dirname, 'content', 'lyrics');
const AUDIO_EXT = ['.wav', '.mp3', '.flac', '.m4a', '.aac', '.ogg'];

const read = function (f) { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); };
const merch = read('merch.json');
const music = read('music.json');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'config.json'), 'utf8'));

const args = process.argv.slice(2);
function opt(name) { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; }
const PORT = parseInt(opt('--port') || '8787', 10);
const MODEL = opt('--model') || 'base';
const OUT_OVERRIDE = opt('--out');

function die(msg) { console.error('[lyric-video] ' + msg); process.exit(1); }
const esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
const slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };

const albums = merch.albums.filter(function (a) { return music.albums.some(function (m) { return m.id === a.id; }); })
  .map(function (a) { return Object.assign({}, a, music.albums.find(function (m) { return m.id === a.id; })); });

// --- finding a track and its files -------------------------------------------
function findTrack(albumId, trackName) {
  const a = albums.find(function (x) { return x.id === albumId; });
  if (!a) die('unknown album "' + albumId + '". Try: ' + albums.map(function (x) { return x.id; }).join(', '));
  const track = a.tracks.find(function (t) { return slug(t) === slug(trackName || ''); });
  if (!track) die('"' + trackName + '" is not a track on ' + a.title + '. Tracks: ' + a.tracks.join(' | '));
  return { a: a, track: track, slug: slug(track) };
}

function lyricsPath(t) { return path.join(LYRICS, t.a.id, t.slug + '.txt'); }
function timingsPath(t) { return path.join(WORK, 'timings', t.a.id, t.slug + '.json'); }
function audioDir(t) { return path.join(WORK, 'audio', t.a.id); }

function audioPath(t) {
  const dir = audioDir(t);
  if (!fs.existsSync(dir)) return null;
  const hit = fs.readdirSync(dir).find(function (f) {
    return path.basename(f, path.extname(f)).toLowerCase() === t.slug && AUDIO_EXT.indexOf(path.extname(f).toLowerCase()) >= 0;
  });
  return hit ? path.join(dir, hit) : null;
}

function readStanzas(t) {
  const f = lyricsPath(t);
  if (!fs.existsSync(f)) die('no lyrics file at ' + path.relative(ROOT, f) + '. Lyrics are never invented.');
  return fs.readFileSync(f, 'utf8').replace(/\r/g, '').split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function requireAudio(t) {
  const f = audioPath(t);
  if (!f) die('no audio file. Put your song at ' + path.relative(ROOT, path.join(audioDir(t), t.slug + '.wav')) +
    ' (.wav, .mp3, .flac, .m4a, .aac or .ogg; the file name must be exactly "' + t.slug + '").');
  return f;
}

function readTimings(t) {
  const f = timingsPath(t);
  if (!fs.existsSync(f)) return null;
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

function writeTimings(t, audio, starts, end) {
  const f = timingsPath(t);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({
    album: t.a.id, track: t.track, audio: path.basename(audio),
    stanzas: starts.map(function (s) { return { start: s }; }), end: end
  }, null, 2) + '\n');
  return f;
}

function run(cmd, a, o) {
  const r = cp.spawnSync(cmd, a, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 28 }, o || {}));
  if (r.error && r.error.code === 'ENOENT') return { missing: true };
  return r;
}

function duration(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  if (r.missing) die('ffprobe/ffmpeg not found. Install ffmpeg first (see tools/lyric-video/README.md).');
  const d = parseFloat(String(r.stdout).trim());
  if (!(d > 0)) die('could not read the length of ' + file);
  return d;
}

// --- list ---------------------------------------------------------------------
function list() {
  const mark = function (b) { return b ? 'yes' : '-  '; };
  console.log('album / track'.padEnd(52) + 'lyrics  audio  timings  video');
  albums.forEach(function (a) {
    a.tracks.forEach(function (tn) {
      const t = { a: a, track: tn, slug: slug(tn) };
      const vid = path.join(WORK, 'out', a.id, t.slug + '.mp4');
      console.log((a.id + ' / ' + tn).padEnd(52) + mark(fs.existsSync(lyricsPath(t))) + '     ' +
        mark(!!audioPath(t)) + '    ' + mark(fs.existsSync(timingsPath(t))) + '      ' + mark(fs.existsSync(vid)));
    });
  });
  console.log('\nAudio goes in ' + path.relative(ROOT, path.join(WORK, 'audio')) + '/<album-id>/<track-slug>.wav');
}

// --- align (optional) ---------------------------------------------------------
function align(t) {
  const audio = requireAudio(t);
  const stanzas = readStanzas(t);
  const outRaw = path.join(WORK, 'timings', t.a.id, t.slug + '.align-raw.json');
  fs.mkdirSync(path.dirname(outRaw), { recursive: true });
  const script = path.join(__dirname, 'lyric-video', 'align.py');
  let r = run('python3', [script, audio, lyricsPath(t), outRaw, MODEL], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.missing) r = run('python', [script, audio, lyricsPath(t), outRaw, MODEL], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.missing) die('Python was not found. Install Python 3, then: pip install stable-ts   (or skip auto-timing and use the edit command).');
  if (r.status !== 0) die('auto-timing did not finish (see the message above). You can still set the times by hand with the edit command.');
  const raw = JSON.parse(fs.readFileSync(outRaw, 'utf8'));
  if (raw.stanza_starts.length !== stanzas.length) die('auto-timing returned ' + raw.stanza_starts.length + ' stanza times for ' + stanzas.length + ' stanzas.');
  const starts = raw.stanza_starts.map(function (s) { return Math.round(s * 10) / 10; });
  const end = raw.end == null ? null : Math.round(raw.end * 10) / 10;
  const f = writeTimings(t, audio, starts, end);
  fs.unlinkSync(outRaw);
  console.log('[align] wrote ' + path.relative(ROOT, f) + (raw.word_count_match ? '' : '\n[align] WARNING: the word count did not match the lyrics exactly, so the times are approximate. Check every stanza in the editor.'));
  console.log('[align] next: node tools/lyric-video.js edit ' + t.a.id + ' "' + t.track + '"   (listen and correct any stanza that is off)');
}

// --- edit (small local server) -------------------------------------------------
function editorHtml(t, stanzas) {
  const data = JSON.stringify({ track: t.track, album: t.a.title, stanzas: stanzas }).replace(/</g, '\\u003c');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Timing editor</title><style>' +
    'body{background:#0d0d0b;color:#e8e0cc;font:15px "Courier New",monospace;margin:0;padding:1.2rem;max-width:1100px;margin:auto}' +
    'h1{color:#e8b84b;font-size:1.3rem}audio{width:100%;margin:.6rem 0}' +
    '#preview{background:#16160f;border:1px solid #e8b84b55;padding:1.4rem;min-height:9rem;text-align:center;font:italic 1.5rem Georgia,serif;white-space:pre-line}' +
    '.row{display:flex;gap:.6rem;align-items:flex-start;padding:.5rem;border:1px solid #e8e0cc22;margin-top:.4rem;cursor:pointer}' +
    '.row.sel{border-color:#e8b84b;background:#1d1d14}.row.now{box-shadow:inset 4px 0 0 #e8b84b}' +
    '.n{width:2rem;color:#e8b84b}.txt{flex:1;white-space:pre-line;font:italic 1rem Georgia,serif}' +
    'input{width:6.5rem;background:#0d0d0b;color:#e8e0cc;border:1px solid #e8b84b88;padding:.3rem;font:inherit}' +
    'button{background:#e8b84b;color:#0d0d0b;border:0;padding:.35rem .6rem;font:inherit;cursor:pointer;margin-left:.2rem}' +
    'button.g{background:#2a2a20;color:#e8e0cc}#msg{margin:.6rem 0;color:#e8b84b;min-height:1.2rem}.help{opacity:.75}' +
    '</style></head><body><h1 id="h"></h1>' +
    '<p class="help">Play the song. Click a stanza to select it, then press <b>N</b> (or the Set button) at the moment it starts. ' +
    'Arrow keys change the selected stanza. <b>Space</b> plays or pauses. Times are minutes:seconds (for example 1:23.4). ' +
    'Press <b>Save</b> when you finish.</p>' +
    '<audio id="a" controls src="/audio"></audio><div id="preview">(preview of the stanza on screen)</div><div id="msg"></div>' +
    '<div><button id="save">Save timings</button> <button class="g" id="nudgeAll">Shift all by +0.1s</button> <button class="g" id="nudgeAllM">Shift all by -0.1s</button></div>' +
    '<div id="rows"></div><script>var D=' + data + ';' +
    'var T=null,starts=D.stanzas.map(function(){return null}),endT=null,sel=0;' +
    'function fmt(s){if(s==null)return"";var m=Math.floor(s/60);var r=(s-m*60).toFixed(1);if(r.length<4)r="0"+r;return m+":"+r}' +
    'function parse(v){v=String(v).trim();if(!v)return null;var p=v.split(":");var n=p.length===2?(+p[0])*60+(+p[1]):+p[0];return isFinite(n)&&n>=0?Math.round(n*10)/10:null}' +
    'var a=document.getElementById("a"),rows=document.getElementById("rows"),msg=document.getElementById("msg");' +
    'document.getElementById("h").textContent=D.track+" \\u2014 "+D.album;' +
    'function build(){rows.innerHTML="";D.stanzas.forEach(function(s,i){var r=document.createElement("div");r.className="row";r.id="r"+i;' +
    'r.innerHTML="<div class=n>"+(i+1)+"</div><div class=txt></div><div><input id=i"+i+"> <button data-i="+i+" class=set>Set to now</button><button class=g data-i="+i+" data-play=1>Play from here</button></div>";' +
    'r.querySelector(".txt").textContent=s;r.onclick=function(){sel=i;paint()};rows.appendChild(r)});' +
    'var e=document.createElement("div");e.className="row";e.id="rend";e.innerHTML="<div class=n>end</div><div class=txt>Where the lyrics stop (the title card returns). Leave empty to keep the last stanza to the end of the song.</div><div><input id=iend> <button id=setend>Set to now</button></div>";rows.appendChild(e);' +
    'rows.onclick=function(ev){var b=ev.target;if(b.dataset&&b.dataset.i!==undefined){var i=+b.dataset.i;if(b.dataset.play){if(starts[i]!=null){a.currentTime=starts[i];a.play()}}else{setStart(i,a.currentTime)}}};' +
    'document.getElementById("setend").onclick=function(){endT=Math.round(a.currentTime*10)/10;paint()};' +
    'D.stanzas.forEach(function(_,i){document.getElementById("i"+i).onchange=function(){starts[i]=parse(this.value);paint()}});' +
    'document.getElementById("iend").onchange=function(){endT=parse(this.value);paint()}}' +
    'function setStart(i,t){starts[i]=Math.round(t*10)/10;sel=i;paint()}' +
    'function paint(){D.stanzas.forEach(function(_,i){document.getElementById("i"+i).value=fmt(starts[i]);document.getElementById("r"+i).className="row"+(i===sel?" sel":"")});' +
    'document.getElementById("iend").value=fmt(endT)}' +
    'function tick(){var c=a.currentTime,cur=-1;starts.forEach(function(s,i){if(s!=null&&s<=c)cur=i});' +
    'var p=document.getElementById("preview");if(endT!=null&&c>=endT){p.textContent="[title card]";cur=-1}else if(cur>=0){p.textContent=D.stanzas[cur]}else{p.textContent="[title card]"}' +
    'D.stanzas.forEach(function(_,i){var r=document.getElementById("r"+i);if(r)r.classList.toggle("now",i===cur)})}' +
    'a.addEventListener("timeupdate",tick);setInterval(tick,150);' +
    'document.addEventListener("keydown",function(e){if(e.target.tagName==="INPUT")return;' +
    'if(e.key==="n"||e.key==="N"){setStart(sel,a.currentTime);sel=Math.min(sel+1,D.stanzas.length-1);paint();e.preventDefault()}' +
    'else if(e.key===" "){a.paused?a.play():a.pause();e.preventDefault()}' +
    'else if(e.key==="ArrowDown"){sel=Math.min(sel+1,D.stanzas.length-1);paint();e.preventDefault()}' +
    'else if(e.key==="ArrowUp"){sel=Math.max(sel-1,0);paint();e.preventDefault()}});' +
    'function shift(d){starts=starts.map(function(s){return s==null?null:Math.max(0,Math.round((s+d)*10)/10)});paint()}' +
    'document.getElementById("nudgeAll").onclick=function(){shift(0.1)};document.getElementById("nudgeAllM").onclick=function(){shift(-0.1)};' +
    'document.getElementById("save").onclick=function(){var miss=starts.map(function(s,i){return s==null?i+1:0}).filter(Boolean);' +
    'if(miss.length){msg.textContent="Not saved: set a time for stanza "+miss.join(", ")+".";return}' +
    'for(var i=1;i<starts.length;i++){if(starts[i]<starts[i-1]){msg.textContent="Not saved: stanza "+(i+1)+" starts before stanza "+i+".";return}}' +
    'fetch("/api/save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({starts:starts,end:endT})}).then(function(r){return r.json()}).then(function(j){msg.textContent=j.ok?"Saved: "+j.file:"Not saved: "+j.error})};' +
    'fetch("/api/timings").then(function(r){return r.json()}).then(function(j){if(j&&j.stanzas){starts=j.stanzas.map(function(s){return s.start});endT=j.end==null?null:j.end}build();paint()});' +
    '</script></body></html>';
}

function edit(t) {
  const audio = requireAudio(t);
  const stanzas = readStanzas(t);
  const mime = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg' }[path.extname(audio).toLowerCase()];
  const server = http.createServer(function (req, res) {
    const url = req.url.split('?')[0];
    if (req.method === 'GET' && url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(editorHtml(t, stanzas));
    } else if (req.method === 'GET' && url === '/api/timings') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(readTimings(t)));
    } else if (req.method === 'GET' && url === '/audio') {
      const size = fs.statSync(audio).size;
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
        res.writeHead(206, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Content-Length': end - start + 1 });
        fs.createReadStream(audio, { start: start, end: end }).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Length': size });
        fs.createReadStream(audio).pipe(res);
      }
    } else if (req.method === 'POST' && url === '/api/save') {
      let body = '';
      req.on('data', function (c) { body += c; if (body.length > 1e6) req.destroy(); });
      req.on('end', function () {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        try {
          const j = JSON.parse(body);
          const ok = Array.isArray(j.starts) && j.starts.length === stanzas.length &&
            j.starts.every(function (s, i) { return typeof s === 'number' && isFinite(s) && s >= 0 && (i === 0 || s >= j.starts[i - 1]); }) &&
            (j.end == null || (typeof j.end === 'number' && j.end >= j.starts[j.starts.length - 1]));
          if (!ok) return res.end(JSON.stringify({ ok: false, error: 'the times are not valid (every stanza needs a time, in order)' }));
          const f = writeTimings(t, audio, j.starts, j.end == null ? null : j.end);
          res.end(JSON.stringify({ ok: true, file: path.relative(ROOT, f) }));
        } catch (e) { res.end(JSON.stringify({ ok: false, error: 'could not read the request' })); }
      });
    } else { res.writeHead(404); res.end('not found'); }
  });
  server.on('error', function (e) { die(e.code === 'EADDRINUSE' ? 'port ' + PORT + ' is busy. Try: --port ' + (PORT + 1) : e.message); });
  server.listen(PORT, '127.0.0.1', function () {
    console.log('[edit] ' + t.track + ' (' + stanzas.length + ' stanzas)');
    console.log('[edit] open this address in your browser: http://localhost:' + PORT + '/');
    console.log('[edit] press Ctrl+C in this window when you have saved and are done.');
  });
}

// --- render --------------------------------------------------------------------
function chromePath() {
  const cands = [process.env.CHROME_PATH, 'google-chrome', 'chromium', 'chromium-browser', 'chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
  for (const c of cands) {
    if (c.indexOf('/') >= 0 || c.indexOf('\\') >= 0) { if (fs.existsSync(c)) return c; continue; }
    const r = cp.spawnSync(process.platform === 'win32' ? 'where' : 'which', [c]);
    if (r.status === 0) return c;
  }
  return null;
}

function dataUri(rel) {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) die('missing image ' + rel);
  const ext = path.extname(f).slice(1).toLowerCase().replace('jpg', 'jpeg');
  return 'data:image/' + ext + ';base64,' + fs.readFileSync(f).toString('base64');
}

const W = 1920, H = 1080;
function frameHtml(inner, bg) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>frame</title>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Special+Elite&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">\n<style>\n' +
    '*{box-sizing:border-box;margin:0;padding:0}html,body{width:' + W + 'px;height:' + H + 'px;overflow:hidden;background:#0d0d0b}\n' +
    '.f{position:relative;width:' + W + 'px;height:' + H + 'px;background:#0d0d0b;color:#e8e0cc;overflow:hidden;text-align:center}\n' +
    '.bg{position:absolute;inset:-60px;background:url(' + bg + ') center/cover;filter:blur(34px) brightness(.32)}\n' +
    '.f>*:not(.bg){position:absolute}\n' +
    '.d{font-family:"Bebas Neue",Impact,sans-serif;letter-spacing:.05em;line-height:.95}\n' +
    '.t{font-family:"Special Elite","Courier New",monospace}.gold{color:#e8b84b}\n' +
    '.lyric{left:160px;right:160px;top:70px;bottom:210px;display:flex;align-items:center;justify-content:center;' +
    'font-family:"IM Fell English",Georgia,serif;font-style:italic;line-height:1.3}\n' +
    '.foot{left:0;right:0;bottom:60px}\n' +
    '</style></head><body><div class="f"><div class="bg"></div>' + inner + '</div></body></html>';
}

function lyricFrame(text, t, bg) {
  const lines = text.split('\n');
  const maxChars = lines.reduce(function (m, l) { return Math.max(m, l.length); }, 1);
  const size = Math.max(34, Math.min(84, Math.floor(700 / (lines.length * 1.4)), Math.floor(1600 / (maxChars * 0.48))));
  return frameHtml('<div class="lyric" style="font-size:' + size + 'px"><div>' + esc(text).replace(/\n/g, '<br>') + '</div></div>' +
    '<div class="foot"><div class="d gold" style="font-size:40px;letter-spacing:.18em">' + esc(t.track.toUpperCase()) + ' \u2014 ' + esc(t.a.title.toUpperCase()) + '</div>' +
    '<div class="t" style="font-size:26px;opacity:.85;margin-top:14px">' + esc(cfg.bandName) + '</div></div>', bg);
}

function titleFrame(t, bg) {
  return frameHtml('<img src="' + bg + '" style="left:160px;top:150px;width:780px;height:780px;object-fit:cover;box-shadow:0 30px 80px rgba(0,0,0,.7);border:2px solid rgba(232,184,75,.35)">' +
    '<div style="left:1000px;right:120px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:34px;text-align:left">' +
    '<div class="d gold" style="font-size:' + (t.track.length > 18 ? 130 : 170) + 'px">' + esc(t.track.toUpperCase()) + '</div>' +
    '<div class="d" style="font-size:52px;letter-spacing:.18em">FROM ' + esc(t.a.title.toUpperCase()) + '</div>' +
    '<div class="t" style="font-size:36px;opacity:.9">' + esc(cfg.bandName) + '</div></div>', bg);
}

function render(t) {
  const audio = requireAudio(t);
  const stanzas = readStanzas(t);
  const tm = readTimings(t);
  if (!tm) die('no timings yet. Run the edit command first (or align).');
  if (tm.stanzas.length !== stanzas.length) die('the saved timings have ' + tm.stanzas.length + ' stanzas but the lyrics file has ' + stanzas.length + '. Run the edit command again.');
  const total = duration(audio);
  const starts = tm.stanzas.map(function (s) { return s.start; });
  if (starts.some(function (s) { return typeof s !== 'number'; })) die('every stanza needs a time. Run the edit command.');
  if (starts[starts.length - 1] >= total) die('a stanza starts after the end of the audio (' + total.toFixed(1) + 's). Run the edit command.');
  const chrome = chromePath();
  if (!chrome) die('no Chrome or Chromium found. Install Google Chrome or set CHROME_PATH.');
  if (run('ffmpeg', ['-version']).missing) die('ffmpeg not found. Install ffmpeg first (see tools/lyric-video/README.md).');
  if (!t.a.cover) die('this album has no cover in merch.json');
  const bg = dataUri(t.a.cover);

  const segs = [];
  if (starts[0] > 0.5) segs.push({ kind: 'title', at: 0 });
  stanzas.forEach(function (s, i) { segs.push({ kind: 'lyric', at: i === 0 && starts[0] <= 0.5 ? 0 : starts[i], text: s }); });
  const end = tm.end;
  if (end != null && total - end > 1.0) segs.push({ kind: 'title', at: end });
  segs.forEach(function (s, i) { s.dur = (i + 1 < segs.length ? segs[i + 1].at : total) - s.at; });
  const minDur = segs.reduce(function (m, s) { return Math.min(m, s.dur); }, Infinity);
  if (minDur < 0.5) die('a stanza is shorter than half a second (' + minDur.toFixed(2) + 's). Check the times in the edit command.');
  const fade = Math.min(0.6, minDur * 0.4);

  const outDir = path.resolve(OUT_OVERRIDE || path.join(WORK, 'out', t.a.id));
  const frames = path.join(outDir, t.slug + '-frames');
  fs.mkdirSync(frames, { recursive: true });
  const pngs = segs.map(function (s, i) {
    const name = 'frame-' + String(i).padStart(2, '0');
    const html = path.join(frames, name + '.html');
    const png = path.join(frames, name + '.png');
    fs.writeFileSync(html, s.kind === 'title' ? titleFrame(t, bg) : lyricFrame(s.text, t, bg));
    const r = cp.spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--virtual-time-budget=5000', '--window-size=' + W + ',' + H, '--screenshot=' + png, 'file://' + html], { timeout: 90000 });
    if (r.status !== 0 || !fs.existsSync(png)) die('could not render ' + name);
    return png;
  });

  const ff = ['-y', '-hide_banner', '-loglevel', 'error'];
  pngs.forEach(function (p, i) { ff.push('-loop', '1', '-framerate', '30', '-t', (segs[i].dur + fade).toFixed(3), '-i', p); });
  ff.push('-i', audio);
  // Each crossfade is centred on the moment the next stanza starts, so the new
  // words are half-visible when the singer begins and fully visible fade/2 later.
  let chain = '', last = '[0:v]';
  for (let i = 1; i < segs.length; i++) {
    const offset = segs[i].at - fade / 2;
    chain += last + '[' + i + ':v]xfade=transition=fade:duration=' + fade.toFixed(3) + ':offset=' + offset.toFixed(3) + '[x' + i + '];';
    last = '[x' + i + ']';
  }
  chain += last + 'format=yuv420p[v]';
  const mp4 = path.join(outDir, t.slug + '.mp4');
  ff.push('-filter_complex', chain, '-map', '[v]', '-map', pngs.length + ':a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-r', '30', '-c:a', 'aac', '-b:a', '256k', '-t', total.toFixed(3), '-movflags', '+faststart', mp4);
  console.log('[render] ' + segs.length + ' scenes, ' + total.toFixed(1) + 's, crossfade ' + fade.toFixed(2) + 's: encoding...');
  const r = cp.spawnSync('ffmpeg', ff, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) die('ffmpeg failed:\n' + r.stderr);
  console.log('[render] wrote ' + mp4 + ' (' + Math.round(fs.statSync(mp4).size / 1024) + ' KB)');
  console.log('[render] upload that file to YouTube.');
}

// --- commands -------------------------------------------------------------------
const cmd = args.shift();
if (cmd === 'list') list();
else if (cmd === 'align') align(findTrack(args[0], args[1]));
else if (cmd === 'edit') edit(findTrack(args[0], args[1]));
else if (cmd === 'render') render(findTrack(args[0], args[1]));
else die('usage: list | align <album-id> "<track>" | edit <album-id> "<track>" | render <album-id> "<track>"   [--port N] [--model NAME] [--out DIR]');
