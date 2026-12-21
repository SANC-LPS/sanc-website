/* The BIR Open Mic player on every public page, and page switching that keeps it playing.
   1. The home page and /open-mic/ carry the full jar. Every other page loads this script, which fetches the same jar
      block (open-mic/player.html, written by build-merch.js), parks it with only the small floating player showing,
      and runs its script. No jar, no player.
   2. Clicks on links to other public pages swap the page in place (fetch, then replace the head styles and the body)
      instead of loading a new document, so the audio element is never torn down and the song keeps playing. The jar
      (#tip-jar) is moved, in the same step, into the new page where it belongs (the home page and /open-mic/ have a
      place for it) or into a holder that survives the swap. Anything that goes wrong falls back to a normal page load.
   ES5, ASCII only. */
(function () {
  var HOLD = 'sanc-player-host', PARK_CSS = '#tip-jar.tj-parked{display:block;margin:0;padding:0}#tip-jar.tj-parked>*:not(.tip-jar-mini){display:none}';
  var busy = false, here = location.pathname + location.search;
  var NOT = /^\/(join|artist|embed|embed-guide|portal|admin|studio|lyric-video|login|api|\.netlify)(\/|$)/;

  function slice(l) { return Array.prototype.slice.call(l); }
  function jar() { return document.getElementById('tip-jar'); }
  function holder() {
    var h = document.getElementById(HOLD);
    if (!h) { h = document.createElement('div'); h.id = HOLD; document.body.appendChild(h); }
    return h;
  }
  function parkStyle(sec) {
    if (sec.querySelector('style.tj-park-css')) { return; }
    var st = document.createElement('style');
    st.className = 'tj-park-css';
    st.textContent = PARK_CSS;
    sec.insertBefore(st, sec.firstChild);
  }

  /* 1. park the jar on a page that has none */
  function park(html) {
    var box = document.createElement('div'), sec, old, s;
    if (!html || html.indexOf('id="tip-jar"') < 0 || jar()) { return; }
    box.innerHTML = html;
    sec = box.querySelector('#tip-jar');
    if (!sec) { return; }
    old = sec.querySelector('script:not([type])');
    s = old ? old.textContent : '';
    if (old) { old.parentNode.removeChild(old); }
    parkStyle(sec);
    sec.className = 'tj-parked';
    holder().appendChild(sec);
    if (s) {
      old = document.createElement('script');
      old.textContent = s;
      document.body.appendChild(old);
    }
    wire();
  }
  function load() {
    if (jar()) { wire(); return; }
    fetch('/open-mic/player.html', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(park)
      .catch(function () {});
  }

  /* 2. page switching */
  var wired = false;
  function wire() {
    if (wired || !window.history || !history.pushState || !window.DOMParser || !window.Promise || !jar()) { return; }
    wired = true;
    document.addEventListener('click', click);
    window.addEventListener('popstate', function () {
      if (location.pathname + location.search !== here) { go(location.href, false); }
    });
  }
  function click(e) {
    var a = e.target, u;
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || busy) { return; }
    while (a && a.nodeName !== 'A') { a = a.parentNode; }
    if (!a || !a.href || a.target || a.hasAttribute('download') || a.hasAttribute('data-nopjax') || a.getAttribute('rel') === 'external') { return; }
    u = document.createElement('a');
    u.href = a.href;
    if (u.protocol !== location.protocol || u.host !== location.host) { return; }
    if (NOT.test(u.pathname) || /\.[a-z0-9]+$/i.test(u.pathname.replace(/\.html$/i, ''))) { return; }
    if (u.pathname + u.search === here && u.hash) { return; }
    if (u.pathname + u.search === here) { e.preventDefault(); window.scrollTo(0, 0); return; }
    e.preventDefault();
    go(u.href, true);
  }
  function go(url, push) {
    busy = true;
    fetch(url, { credentials: 'same-origin' }).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (!r.ok || ct.indexOf('text/html') < 0) { throw new Error('not a page'); }
      return r.text().then(function (t) { return [r.url, t]; });
    }).then(function (x) {
      var doc = new DOMParser().parseFromString(x[1], 'text/html');
      if (!doc.body || !doc.head) { throw new Error('no body'); }
      return styles(doc).then(function () { swap(x[0], doc, push); });
    }).then(function () { busy = false; }, function () { busy = false; location.href = url; });
  }
  /* new stylesheet links first (waited for, so the page does not flash unstyled); same ones already there stay */
  function styles(doc) {
    var have = {}, waits = [];
    slice(document.head.querySelectorAll('link[rel="stylesheet"]')).forEach(function (l) { have[l.href] = l; });
    slice(doc.head.querySelectorAll('link[rel="stylesheet"]')).forEach(function (l) {
      var n;
      if (have[l.href]) { have[l.href].setAttribute('data-keep', '1'); return; }
      n = document.createElement('link');
      n.rel = 'stylesheet'; n.href = l.href; n.setAttribute('data-keep', '1');
      waits.push(new Promise(function (ok) { n.onload = n.onerror = ok; setTimeout(ok, 2500); }));
      document.head.appendChild(n);
    });
    return Promise.all(waits);
  }
  var HEADS = 'title,style,meta[name="description"],meta[name="robots"],meta[property^="og:"],meta[name^="twitter:"],link[rel="canonical"],script[type="application/ld+json"]';
  function swap(url, doc, push) {
    var root = jar(), h = holder(), nsec = doc.getElementById('tip-jar'), slot = null, kids, run = [], i, u = document.createElement('a'), hash;
    u.href = url; hash = u.hash;
    /* head: drop what belonged to the old page, add the new page's */
    slice(document.head.querySelectorAll(HEADS)).forEach(function (n) { n.parentNode.removeChild(n); });
    slice(document.head.querySelectorAll('link[rel="stylesheet"]')).forEach(function (l) {
      if (l.getAttribute('data-keep') === '1') { l.removeAttribute('data-keep'); } else { l.parentNode.removeChild(l); }
    });
    slice(doc.head.querySelectorAll(HEADS)).forEach(function (n) { document.head.appendChild(document.importNode(n, true)); });
    if (push) { history.pushState({}, '', url); }
    here = location.pathname + location.search;
    /* park the jar in the holder (same step, so the audio is never out of the document) */
    if (root && root.parentNode !== h) { parkStyle(root); root.className = (root.className ? root.className + ' ' : '') + 'tj-parked'; h.appendChild(root); }
    slice(document.body.childNodes).forEach(function (n) { if (n !== h) { document.body.removeChild(n); } });
    document.body.className = doc.body.className;
    if (nsec) { slot = doc.createElement('div'); slot.id = 'tj-slot'; nsec.parentNode.replaceChild(slot, nsec); }
    kids = slice(doc.body.childNodes);
    for (i = 0; i < kids.length; i++) { document.body.insertBefore(document.importNode(kids[i], true), h); }
    if (slot && root) {
      slot = document.getElementById('tj-slot');
      root.className = root.className.replace(/(^| )tj-parked/g, '').replace(/^ +| +$/g, '');
      var t = nsec.querySelector('#tip-jar-title'), mine = root.querySelector('#tip-jar-title');
      if (t && mine) { mine.textContent = t.textContent; }
      slot.parentNode.replaceChild(root, slot);
    }
    /* scripts the parser left inert run again, in order (not this one) */
    slice(document.body.querySelectorAll('script')).forEach(function (s) {
      var n, k, at;
      if (s.parentNode === null || h.contains(s) || (root && root.contains(s)) || /application\/(ld\+)?json/.test(s.type) || /\/site-js\/player\.js/.test(s.getAttribute('src') || '')) { return; }
      n = document.createElement('script');
      for (k = 0; k < s.attributes.length; k++) { at = s.attributes[k]; n.setAttribute(at.name, at.value); }
      n.async = false;
      n.text = s.text;
      s.parentNode.replaceChild(n, s);
    });
    if (hash && document.getElementById(decodeURIComponent(hash.slice(1)))) { document.getElementById(decodeURIComponent(hash.slice(1))).scrollIntoView(); }
    else { window.scrollTo(0, 0); }
    var f = document.querySelector('h1');
    if (f) { f.setAttribute('tabindex', '-1'); try { f.focus({ preventScroll: true }); } catch (e) {} }
  }

  if (document.readyState === 'complete') { setTimeout(load, 200); }
  else { window.addEventListener('load', function () { setTimeout(load, 200); }); }
})();
