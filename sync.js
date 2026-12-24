/* Sync for Arc: keeps the readings in data.json in a private GitHub repository, through the contents API.
 * Merging is in core.js. */
(function (root) {
  'use strict';

  const PATH = 'data.json';

  function bytesToB64(u) {
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const textToB64 = (s) => bytesToB64(new TextEncoder().encode(s));
  const b64ToText = (b) => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  function explain(status, where) {
    if (status === 401) return 'GitHub refused the token. Check that it is correct and has not expired.';
    if (status === 403) return 'GitHub says no (403). The token may lack "Contents: read and write", or the rate limit was hit.';
    if (status === 404) return 'The repository was not found, or the token has no access to it.';
    return 'GitHub answered ' + status + (where ? ' (' + where + ')' : '') + '.';
  }

  /* cfg: { token, repo: "owner/name" }. f is fetch (a stub in tests). */
  function remote(cfg, f) {
    f = f || ((...a) => root.fetch(...a));
    const url = 'https://api.github.com/repos/' + cfg.repo + '/contents/' + PATH;
    const H = { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    const fail = (r, where) => Object.assign(new Error(explain(r.status, where)), { status: r.status });
    return {
      async get() {
        const r = await f(url, { headers: H, cache: 'no-store' });
        if (r.status === 404) {
          const p = await f('https://api.github.com/repos/' + cfg.repo, { headers: H, cache: 'no-store' });
          if (!p.ok) throw fail(p, 'repository');
          return null;                                            // the repository exists but has no data file yet
        }
        if (!r.ok) throw fail(r, 'reading');
        const j = await r.json();
        let text;
        if (j.content && j.encoding === 'base64') text = b64ToText(j.content);
        else {                                                    // files over 1 MB come back without content
          const r2 = await f(url, { headers: Object.assign({}, H, { Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' });
          if (!r2.ok) throw fail(r2, 'reading');
          text = await r2.text();
        }
        return { data: JSON.parse(text), sha: j.sha };
      },
      async put(data, sha) {
        const body = { message: 'Sync ' + new Date().toISOString().slice(0, 16).replace('T', ' '), content: textToB64(JSON.stringify(data)) };
        if (sha) body.sha = sha;
        const r = await f(url, { method: 'PUT', headers: Object.assign({}, H, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
        if (r.status === 409 || r.status === 422) throw Object.assign(new Error('The data changed on another device while syncing.'), { conflict: true });
        if (!r.ok) throw fail(r, 'saving');
      },
    };
  }

  const api = { remote };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArcSync = api;
})(typeof self !== 'undefined' ? self : this);
