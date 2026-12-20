// Admin menu (hamburger, top right) on every public page, only for the signed-in tools user.
// The tools login also sets a harmless marker cookie, sanc_in=1 (no secret in it). When it is there this draws a menu
// button in the upper right corner: Back to the website, Dashboard, Tip jar, Guest artists, Traffic, Studio, Lyric video, Site editor, Log out.
// Without the marker it does nothing. The linked pages stay behind the tools login either way. ES5, ASCII only.
(function () {
  if (document.cookie.indexOf('sanc_in=1') < 0) return;
  var css = '' +
    '#sanc-admin{font-family:"Special Elite","Courier New",monospace;list-style:none}' +
    '#sanc-admin.sa-float{position:fixed;top:.55rem;right:.7rem;z-index:2000}' +
    '#sanc-admin.sa-float.sa-bottom{top:auto;bottom:.7rem}' +
    '#sanc-admin.sa-bottom .sa-panel{top:auto;bottom:calc(100% + 6px)}' +
    '#sanc-admin.sa-below{position:absolute;right:.7rem;z-index:2000}' +
    '#sanc-admin.sa-in{position:relative;display:flex;align-items:center}' +
    '#sanc-admin .sa-btn{display:flex;align-items:center;justify-content:center;width:42px;height:42px;padding:0;cursor:pointer;background:#0d0d0b;color:#e8b84b;border:1px solid rgba(232,184,75,.7)}' +
    '#sanc-admin .sa-btn:hover,#sanc-admin .sa-btn:focus-visible,#sanc-admin .sa-btn[aria-expanded="true"]{background:#e8b84b;color:#0d0d0b}' +
    '#sanc-admin .sa-icon{display:block;width:20px;height:2px;background:currentColor;box-shadow:0 -6px 0 currentColor,0 6px 0 currentColor}' +
    '#sanc-admin .sa-panel{position:absolute;right:0;top:calc(100% + 6px);width:15rem;max-width:calc(100vw - 1.4rem);padding:.4rem 0;background:#0d0d0b;border:1px solid rgba(232,184,75,.7)}' +
    '#sanc-admin .sa-panel[hidden]{display:none}' +
    '#sanc-admin .sa-panel a,#sanc-admin .sa-panel button{display:block;width:100%;padding:.75rem 1rem;text-align:left;text-decoration:none;cursor:pointer;font:.72rem "Special Elite","Courier New",monospace;letter-spacing:.16em;text-transform:uppercase;color:#e8e0cc;background:none;border:0}' +
    '#sanc-admin .sa-panel a:hover,#sanc-admin .sa-panel a:focus-visible,#sanc-admin .sa-panel button:hover,#sanc-admin .sa-panel button:focus-visible{background:#e8b84b;color:#0d0d0b}' +
    '#sanc-admin .sa-n{display:none;position:absolute;top:-7px;right:-7px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#e8b84b;color:#0d0d0b;font:700 11px/18px Arial,sans-serif;text-align:center;letter-spacing:0;pointer-events:none}' +
    '#sanc-admin .sa-panel form{margin:0;border-top:1px solid rgba(232,184,75,.3)}';
  var st = document.createElement('style');
  st.appendChild(document.createTextNode(css));
  document.head.appendChild(st);
  // Sit as the last item of the page's own top nav (so it is in the upper right and never covers a link); a page
  // with no nav list gets the button floating in the corner.
  var list = document.querySelector('nav:not(.album-more):not(.crumbs) ul');
  var box = document.createElement(list ? 'li' : 'div');
  box.id = 'sanc-admin';
  var cs = document.currentScript;
  box.className = list ? 'sa-in' : 'sa-float' + (cs && cs.getAttribute('data-corner') === 'bottom' ? ' sa-bottom' : '');
  box.innerHTML = '<button type="button" class="sa-btn" aria-label="Admin menu" aria-expanded="false" aria-controls="sa-panel"><span class="sa-icon" aria-hidden="true"></span></button>' +
    '<div class="sa-panel" id="sa-panel" hidden>' +
    '<a href="/">Back to the website</a><a href="/portal/">Dashboard</a><a href="/portal/tip-jar/">Tip jar</a><a href="/portal/guests/">Guest artists</a><a href="/portal/traffic/">Traffic</a>' +
    '<a href="/studio/">Studio</a><a href="/lyric-video/">Lyric video</a><a href="/admin/">Site editor</a>' +
    '<form method="post" action="/api/tools-logout"><button type="submit">Log out</button></form></div>';
  (list || document.body).appendChild(box);
  // A small count on the button when something waits for Abe (names never leave the Guest artists page); stays hidden on any error.
  try {
    var xr = new XMLHttpRequest();
    xr.open('GET', '/api/tools-guests?waiting=1');
    xr.onload = function () {
      var j = null;
      try { j = JSON.parse(xr.responseText); } catch (e) { j = null; }
      if (xr.status !== 200 || !j || !(j.count > 0)) return;
      var b = box.querySelector('.sa-btn'), lk = box.querySelector('a[href="/portal/guests/"]');
      var dot = document.createElement('span');
      dot.className = 'sa-n';
      dot.textContent = String(j.count);
      dot.style.display = 'block';
      b.style.position = 'relative';
      b.appendChild(dot);
      b.setAttribute('aria-label', 'Admin menu, ' + j.count + ' waiting for you');
      if (lk) lk.textContent = 'Guest artists (' + j.count + ' waiting)';
    };
    xr.send(null);
  } catch (e) { /* the menu works without the count */ }
  if (list) {
    // On a narrow page whose nav runs off the screen the in-line button would be out of sight: put it in the upper
    // right just under the nav bar instead.
    var r = box.getBoundingClientRect();
    if (r.right > document.documentElement.clientWidth - 2 || r.left < 0) {
      var nv = list.parentNode;
      while (nv && nv.nodeName !== 'NAV') nv = nv.parentNode;
      var nb = nv ? nv.getBoundingClientRect() : { bottom: 0 };
      document.body.appendChild(box);
      box.className = 'sa-below';
      box.style.top = Math.round(nb.bottom + (window.pageYOffset || 0) + 6) + 'px';
      list = null;
    }
  }
  var login = document.querySelector('.nav-login');
  if (login && login.parentNode) login.parentNode.style.display = 'none';
  var btn = box.querySelector('.sa-btn'), panel = box.querySelector('.sa-panel');
  function setOpen(o) { panel.hidden = !o; btn.setAttribute('aria-expanded', o ? 'true' : 'false'); }
  btn.addEventListener('click', function () { setOpen(panel.hidden); });
  document.addEventListener('click', function (e) { if (!box.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.keyCode === 27) { setOpen(false); btn.focus(); } });
})();
