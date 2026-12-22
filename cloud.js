// Cloudová záloha na Google Disk uživatele (skrytá složka aplikace „appDataFolder“).
// Přihlášení přes Google Identity Services. Konfigurace: cloud-config.js → window.KD_GOOGLE = { clientId }.
(function(){
  const cfg = window.KD_GOOGLE;
  const SCOPE = 'https://www.googleapis.com/auth/drive.appdata openid email';
  const MAIN  = 'pichacky.json';
  const EMAIL_KEY = 'kdyDomu.gEmail';             // kdo je přihlášený (přežije restart appky)
  const TOKEN_KEY = 'kdyDomu.gToken';             // { t, exp } – přístup platí cca 1 hodinu
  const API = 'https://www.googleapis.com/drive/v3/files';
  const UP  = 'https://www.googleapis.com/upload/drive/v3/files';

  const listeners = [];
  let client = null, gisReady = false, pending = null;
  let st = { configured: !!(cfg && cfg.clientId), ready: false, signedIn: false, needsAuth: false, email: '' };

  function emit(){ const s = state(); listeners.forEach(fn => { try{ fn(s); }catch(e){} }); }
  function state(){ return Object.assign({}, st); }
  function getToken(){
    try{ const o = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); if(o && o.exp > Date.now() + 60000) return o.t; }catch(e){}
    return null;
  }

  function loadGis(){
    return new Promise((res, rej) => {
      if(window.google && google.accounts && google.accounts.oauth2) return res();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('gis-load'));
      document.head.appendChild(s);
    });
  }
  function initClient(){
    client = google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope: SCOPE,
      callback: async resp => {
        const p = pending; pending = null;
        if(!resp || resp.error || !resp.access_token){ p && p.rej(new Error(resp && resp.error || 'auth')); return; }
        localStorage.setItem(TOKEN_KEY, JSON.stringify({ t: resp.access_token, exp: Date.now() + (Number(resp.expires_in) || 3600) * 1000 }));
        try{
          if(!localStorage.getItem(EMAIL_KEY)){
            const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers:{ Authorization:'Bearer ' + resp.access_token } });
            const u = await r.json(); localStorage.setItem(EMAIL_KEY, u.email || 'účet Google');
          }
        }catch(e){ localStorage.setItem(EMAIL_KEY, 'účet Google'); }
        st.signedIn = true; st.needsAuth = false; st.email = localStorage.getItem(EMAIL_KEY) || '';
        p && p.res(); emit();
      },
      error_callback: err => { const p = pending; pending = null; p && p.rej(Object.assign(new Error('popup'), { code: err && err.type })); }
    });
    gisReady = true;
  }
  // musí se volat z ťuknutí (jinak prohlížeč okno Googlu zablokuje)
  function requestToken(silent){
    return new Promise((res, rej) => {
      if(!gisReady) return rej(new Error('gis-not-ready'));
      pending = { res, rej };
      const email = localStorage.getItem(EMAIL_KEY);
      const o = { prompt: (silent || email) ? '' : 'select_account' };
      if(email && email.includes('@')) o.login_hint = email;
      client.requestAccessToken(o);
    });
  }

  function needAuth(){
    if(!st.needsAuth){ st.needsAuth = true; emit(); }
    return Object.assign(new Error('need-auth'), { code:'need-auth' });
  }
  async function api(url, opts){
    const t = getToken();
    if(!t) throw needAuth();
    opts = opts || {}; opts.headers = Object.assign({ Authorization:'Bearer ' + t }, opts.headers || {});
    const r = await fetch(url, opts);
    if(r.status === 401){ localStorage.removeItem(TOKEN_KEY); throw needAuth(); }
    if(!r.ok) throw new Error('drive-' + r.status);
    return r;
  }
  async function findFile(name){
    const q = encodeURIComponent("name='" + name + "' and trashed=false");
    const r = await api(API + '?spaces=appDataFolder&fields=files(id,modifiedTime)&q=' + q);
    const j = await r.json();
    return (j.files && j.files[0]) || null;
  }
  async function writeFile(name, text, onlyIfMissing){
    const f = await findFile(name);
    if(f){
      if(onlyIfMissing) return false;
      await api(UP + '/' + f.id + '?uploadType=media', { method:'PATCH', headers:{ 'Content-Type':'application/json' }, body:text });
      return true;
    }
    const b = 'kdy' + Math.random().toString(36).slice(2);
    const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify({ name, parents:['appDataFolder'] }) + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' +
      text + '\r\n--' + b + '--';
    await api(UP + '?uploadType=multipart', { method:'POST', headers:{ 'Content-Type':'multipart/related; boundary=' + b }, body });
    return true;
  }

  window.KDCloud = {
    state,
    onChange(fn){ listeners.push(fn); fn(state()); },
    async signIn(){ await requestToken(false); },
    async signOut(){
      const t = getToken();
      try{ if(t && window.google) google.accounts.oauth2.revoke(t, () => {}); }catch(e){}
      localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(EMAIL_KEY);
      st.signedIn = false; st.needsAuth = false; st.email = ''; emit();
    },
    async pull(){
      const f = await findFile(MAIN);
      if(!f) return null;
      const r = await api(API + '/' + f.id + '?alt=media');
      return { json: await r.text(), updated: f.modifiedTime || null };
    },
    async push(json){ await writeFile(MAIN, json, false); return new Date().toISOString(); },
    async pushMonthly(json){
      const d = new Date();
      return writeFile('pichacky-' + d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '.json', json, true);
    }
  };

  if(st.configured){
    const email = localStorage.getItem(EMAIL_KEY);
    if(email){ st.signedIn = true; st.email = email; st.needsAuth = !getToken(); }
    // Google knihovna se stahuje z internetu; bez signálu to zkusíme znovu po připojení
    let gisLoading = null;
    const ensureGis = () => {
      if(gisReady) return Promise.resolve();
      if(!gisLoading) gisLoading = loadGis().then(initClient).catch(() => { gisLoading = null; });
      return gisLoading;
    };
    ensureGis().finally(() => { st.ready = true; emit(); });
    window.addEventListener('online', () => { ensureGis().then(() => emit()); });
    // přístup vypršel → obnov ho při prvním ťuknutí kamkoliv (Google na chvilku ukáže okno)
    document.addEventListener('click', () => {   // click = ťuknutí, které prohlížeč bere jako „uživatel chtěl“
      if(!st.signedIn || getToken() || pending || !navigator.onLine) return;
      if(gisReady) requestToken(true).catch(() => {}); else ensureGis();
    }, true);
  }
  window.dispatchEvent(new Event('kdcloud-ready'));
})();
