// Run while the HTML is still downloading. Never block rendering on IndexedDB.
window.catalogStart = (() => {
  const manifest = () => request('data/version.json', 8000).then(r => r.json());
  async function request(url, timeout) {
    const response = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout?.(timeout) });
    if (!response.ok) throw Object.assign(new Error(url), { status: response.status });
    return response;
  }

  function cache(value) {
    return new Promise(resolve => {
      const timer = setTimeout(() => resolve(null), value ? 3000 : 350);
      function finish(result) {
        clearTimeout(timer);
        resolve(result);
      }
      try {
        const open = indexedDB.open('jasna_catalog', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('data');
        open.onerror = () => finish(null);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('data', value ? 'readwrite' : 'readonly');
          const store = tx.objectStore('data');
          const op = value ? store.put(value, 'current') : store.get('current');
          tx.oncomplete = () => finish(op.result);
          tx.onabort = () => finish(null);
          db.close();
        };
      } catch { finish(null); }
    });
  }

  function thumbnail(url) {
    return typeof url === 'string' && url.startsWith('/api/img?') ? url.replace(/([?&]w=)800\b/, (_, prefix) => prefix + '360') : url;
  }

  let complete = false;
  async function preview() {
    const items = await (await request('data/first-page.json', 6000)).json();
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once:true}));
    }
    const grid = document.querySelector('#app .sk-grid');
    if (complete || !grid) return;
    const cards = items.map(item => {
      const card = document.createElement('div');
      card.className = 'sk-card';
      const img = new Image();
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      img.style.cssText = 'width:100%;aspect-ratio:0.72;object-fit:cover';
      if (item.cover) img.src = thumbnail(item.cover);
      const label = document.createElement('div');
      label.className = 'sk-body';
      label.textContent = item.code + ' · ' + (item.title_zh || item.title || '');
      card.append(img, label);
      return card;
    });
    grid.replaceChildren(...cards);
    document.querySelector('#app .sk-note').textContent = '最新入库预览 · 正在加载完整列表和搜索…';
  }

  async function download() {
    const response = await request('data/movies.json', 45000);
    const bytes = await response.arrayBuffer();
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data.items?.length) throw new Error('Empty catalogue');
    if (crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const version = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      return { version, data };
    }
    return { data };
  }

  let current, checking = false;
  async function check() {
    if (!current || checking || document.hidden) return;
    checking = true;
    try {
      const info = await manifest();
      if (!info.version || info.version === current) return;
      const fresh = await download();
      if (fresh.version !== info.version) return;
      if (await cache(fresh)) {
        current = fresh.version;
        window.dispatchEvent(new Event('catalog-updated'));
      }
    } catch { /* Retain the working copy until the next check. */ }
    finally { checking = false; }
  }

  async function load() {
    const saved = await cache();
    if (saved?.version && saved.data?.items?.length) {
      current = saved.version;
      setTimeout(check, 1200);
      return saved.data;
    }
    preview().catch(() => {});
    const fresh = await download();
    if (fresh.version) {
      current = fresh.version;
      cache(fresh);
    }
    return fresh.data;
  }
  let initial = load();
  initial.catch(() => {}); // The module can mount after a fast network failure.
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', check);
  return async () => {
    const pending = initial;
    initial = null;
    const data = await (pending || load());
    complete = true;
    for (const item of data.items) item.cover = thumbnail(item.cover);
    return data;
  };
})();
