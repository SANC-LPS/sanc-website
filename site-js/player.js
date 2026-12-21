/* The BIR Open Mic player on every public page. The home page and /open-mic/ carry the full jar and its own player.
   Every other page loads this script, which fetches the same jar block (open-mic/player.html, written by
   build-merch.js), parks it with only the small floating player showing, and runs its script. Needs a jar with at
   least one session; without one the fetch is empty and nothing is added. ES5, ASCII only. */
(function () {
  if (document.getElementById('tip-jar') || !window.fetch) { return; }
  function park(html) {
    var box = document.createElement('div'), sec, old, s, st;
    if (!html || html.indexOf('id="tip-jar"') < 0) { return; }
    box.innerHTML = html;
    sec = box.querySelector('#tip-jar');
    if (!sec) { return; }
    old = sec.querySelector('script:not([type])');
    s = old ? old.textContent : '';
    if (old) { old.parentNode.removeChild(old); }
    sec.className = 'tj-parked';
    st = document.createElement('style');
    st.textContent = '#tip-jar.tj-parked{display:block;margin:0;padding:0}#tip-jar.tj-parked>*:not(.tip-jar-mini){display:none}';
    document.head.appendChild(st);
    document.body.appendChild(sec);
    if (s) {
      old = document.createElement('script');
      old.textContent = s;
      document.body.appendChild(old);
    }
  }
  function go() {
    fetch('/open-mic/player.html', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(park)
      .catch(function () {});
  }
  if (document.readyState === 'complete') { setTimeout(go, 200); }
  else { window.addEventListener('load', function () { setTimeout(go, 200); }); }
})();
