/* Visit counting with Google Analytics. Google's script loads after the page is complete.
   In Europe, the UK and Turkey it loads only after a yes. The choice is kept in localStorage key "stats" (on / off).
   eachword.com/?stats=off leaves a browser out of the count. */
(() => {
  const ID = 'G-MC4X5T2XKR', LIVE = /^(www\.)?eachword\.com$/.test(location.hostname);
  const $ = s => document.querySelector(s);
  const get = () => { try { return localStorage.getItem('stats'); } catch { return 'off'; } };
  const set = v => { try { localStorage.setItem('stats', v); } catch {} };
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
  const ask = !zone || /^(Europe|Arctic)\/|^(UTC|Etc|GMT|Turkey|Asia\/(Istanbul|Nicosia|Famagusta)|Atlantic\/(Canary|Madeira|Azores|Reykjavik|Fa)|Africa\/Ceuta|Indian\/(Reunion|Mayotte)|America\/(Cayenne|Guadeloupe|Martinique))/.test(zone);
  const allowed = () => get() === 'on' || (get() !== 'off' && !ask && !navigator.globalPrivacyControl);
  let on = false;
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }

  function start() {
    window['ga-disable-' + ID] = false;
    if (on) return;
    on = true;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', ID);
    if (!LIVE) return;
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.append(s);
  }
  function stop() {
    window['ga-disable-' + ID] = true;
    document.cookie.split('; ').map(c => c.split('=')[0]).filter(c => c.startsWith('_ga')).forEach(c =>
      ['', '; domain=.eachword.com'].forEach(d => { document.cookie = c + '=; max-age=0; path=/' + d; }));
  }
  function label() { const b = $('#stats'); if (b) b.textContent = allowed() ? 'Turn visit counting off' : 'Turn visit counting on'; }
  function choose(v) { set(v); $('.ask')?.remove(); v === 'on' ? start() : stop(); label(); }

  function question() {
    const d = document.createElement('div');
    d.className = 'ask'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Cookie choice');
    d.innerHTML = '<style>.ask{position:fixed;z-index:50;left:12px;bottom:12px;display:flex;align-items:center;gap:2px;padding:0 4px 0 14px;border-radius:99px;background:#241A3A;color:#D9D0EE;font:500 13px/1.2 var(--sans);box-shadow:0 4px 18px rgba(30,21,51,.3)}.ask a{color:inherit;text-decoration:underline;text-underline-offset:3px}.ask button{min-width:44px;height:40px;padding:0 9px;border:0;background:none;color:#fff;font:700 13px/1 var(--sans);cursor:pointer}</style><span><a href="/privacy.html">Cookies</a> to count visits?</span><button type="button">Yes</button><button type="button">No</button>';
    const [y, n] = d.querySelectorAll('button');
    y.onclick = () => choose('on'); n.onclick = () => choose('off');
    document.body.append(d);
  }

  const wish = new URLSearchParams(location.search).get('stats');
  if (wish === 'on' || wish === 'off') set(wish);
  $('#stats')?.addEventListener('click', () => choose(allowed() ? 'off' : 'on'));
  label();
  const later = () => (window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => {
    if (allowed()) start(); else if (!get() && !navigator.globalPrivacyControl) setTimeout(question, 2500);
  }, { timeout: 3000 });
  document.readyState === 'complete' ? later() : addEventListener('load', later);
})();
