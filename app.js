(function () {
  'use strict';
  const C = ArcCore;
  const $ = (id) => document.getElementById(id);
  const LS_DATA = 'arc.data', LS_SYNC = 'arc.sync', LS_TREND = 'arc.trend';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  let data = read(LS_DATA, {});
  const cfg = Object.assign({ token: '', repo: 'tveulemans/arc-data' }, read(LS_SYNC, {}));
  const smooth = Object.assign({ alpha: 0.25, fair: true }, read(LS_TREND, {}));
  let days = 30, showAll = false, syncing = false, again = false;

  const today = () => { const n = new Date(); return new Date(n - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const nice = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const one = (v) => v.toFixed(1);

  function set(d, kg) {
    data[d] = { kg, t: Math.max(Date.now(), data[d] ? data[d].t + 1 : 0) };
    const ok = write(LS_DATA, data);
    render();
    sync();
    return ok;
  }
  function fill() {
    const e = data[$('date').value];
    $('kg').value = e && e.kg !== null ? String(e.kg) : '';
    state();
  }

  /* The button says whether the chosen day is new, already saved, or being changed. */
  function state() {
    const e = data[$('date').value];
    const had = Boolean(e) && e.kg !== null;
    const unchanged = had && C.parseKg($('kg').value) === e.kg;
    $('save').textContent = unchanged ? '✓ Saved' : had ? 'Update' : 'Save';
    $('save').disabled = unchanged;
  }

  function svg(tag, attrs, text) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function chart(all) {
    const el = $('chart');
    el.textContent = '';
    el.onpointerdown = el.onpointermove = null;
    const end = C.dayNum(today());
    const list = days ? all.filter((r) => r.day > end - days) : all;
    if (!list.length) { $('readout').textContent = all.length ? 'No readings in this period.' : 'Add your first reading above.'; return; }
    const W = el.clientWidth || 320, H = 240, L = 34, R = 8, T = 10, B = 22;
    const first = days ? end - days + 1 : list[0].day;
    const last = Math.max(end, list[list.length - 1].day);
    const values = list.flatMap((r) => [r.kg, r.trend]);
    const marks = C.ticks(Math.min(...values), Math.max(...values));
    const lo = marks[0], hi = marks[marks.length - 1];
    const x = (day) => L + (W - L - R) * (last === first ? 0.5 : (day - first) / (last - first));
    const y = (v) => T + (H - T - B) * (hi - v) / (hi - lo);
    el.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    for (const v of marks) {
      el.append(svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg('text', { x: 0, y: y(v) + 4 }, Number.isInteger(v) ? v : one(v)));
    }
    const label = (day) => new Date(day * 86400000).toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC', month: 'short' }, last - first > 200 ? { year: '2-digit' } : { day: 'numeric' }));
    el.append(svg('text', { x: L, y: H - 6 }, label(first)), svg('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, label(last)));
    const radius = list.length > 120 ? 1.5 : 3;
    for (const r of list) el.append(svg('circle', { class: 'dot', cx: x(r.day), cy: y(r.kg), r: radius }));
    el.append(svg('path', { class: 'line', d: list.map((r, i) => (i ? 'L' : 'M') + x(r.day) + ' ' + y(r.trend)).join('') + (list.length === 1 ? 'h0.01' : '') }));
    const mark = svg('circle', { class: 'pick', r: 6 });
    el.append(mark);
    const show = (r) => {
      mark.setAttribute('cx', x(r.day)); mark.setAttribute('cy', y(r.kg));
      $('readout').textContent = nice(r.d) + ': ' + one(r.kg) + ' kg · trend ' + one(r.trend) + ' kg';
    };
    el.onpointerdown = el.onpointermove = (ev) => {
      const px = (ev.clientX - el.getBoundingClientRect().left) * W / el.getBoundingClientRect().width;
      show(list.reduce((a, b) => (Math.abs(x(b.day) - px) < Math.abs(x(a.day) - px) ? b : a)));
    };
    show(list[list.length - 1]);
  }

  function render() {
    state();
    const all = C.trend(C.readings(data), smooth.alpha, smooth.fair);
    chart(all);
    const ul = $('list');
    ul.textContent = '';
    $('more').hidden = all.length <= 7;
    $('more').textContent = showAll ? 'Show fewer' : 'Show all ' + all.length;
    for (const r of (showAll ? all.slice() : all.slice(-7)).reverse()) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = nice(r.d);
      const b = document.createElement('b');
      b.className = 'num';
      b.textContent = one(r.kg) + ' kg';
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'btn quiet'; edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit reading of ' + nice(r.d));
      edit.onclick = () => {
        $('date').value = r.d;
        fill();
        $('msg').textContent = 'Editing ' + nice(r.d) + '. Change the weight and save.';
        $('entry').scrollIntoView();
        $('kg').focus();
        $('kg').select();
      };
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn quiet'; del.textContent = 'Delete';
      del.setAttribute('aria-label', 'Delete reading of ' + nice(r.d));
      del.onclick = () => { if (confirm('Delete the reading of ' + nice(r.d) + '?')) { set(r.d, null); fill(); } };
      li.append(span, b, edit, del);
      ul.append(li);
    }
  }

  async function sync() {
    if (!cfg.token) { $('sync-msg').textContent = 'Sync is off.'; return; }
    if (syncing) { again = true; return; }
    syncing = true;
    $('sync-msg').textContent = 'Syncing…';
    try {
      const remote = ArcSync.remote(cfg);
      for (let tries = 0; ; tries++) {
        const rem = await remote.get();
        const theirs = (rem && rem.data.readings) || {};
        data = C.merge(data, theirs);
        write(LS_DATA, data);
        try {
          if (!rem || !C.same(data, theirs)) await remote.put({ v: 1, readings: data }, rem && rem.sha);
          break;
        } catch (e) { if (!e.conflict || tries > 2) throw e; }
      }
      $('sync-msg').textContent = 'Synced.';
      render();
    } catch (e) {
      $('sync-msg').textContent = navigator.onLine === false ? 'You are offline. Your reading is saved on this device.' : 'Sync failed: ' + e.message;
      $('msg').textContent = $('sync-msg').textContent;
    } finally {
      syncing = false;
      if (again) { again = false; sync(); }
    }
  }

  $('entry').onsubmit = (ev) => {
    ev.preventDefault();
    const d = $('date').value, kg = C.parseKg($('kg').value);
    if (!d || d > today()) { $('msg').textContent = 'Choose today or an earlier date.'; return; }
    if (kg === null) { $('msg').textContent = 'Enter a weight in kg, for example 70,5.'; return; }
    $('msg').textContent = '';
    if (!set(d, kg)) $('msg').textContent = 'This browser could not store the reading.';
    $('kg').blur();
    if (d !== today()) $('msg').textContent = 'Saved ' + nice(d) + '.';
    $('date').value = today();
    fill();
  };
  $('more').onclick = () => { showAll = !showAll; render(); };
  $('kg').oninput = () => { $('msg').textContent = ''; state(); };
  $('date').onchange = () => { $('msg').textContent = ''; fill(); };
  for (const b of $('range').children) b.onclick = () => {
    days = Number(b.dataset.days);
    for (const o of $('range').children) o.setAttribute('aria-pressed', String(o === b));
    render();
  };
  function showSmooth() {
    for (const b of $('alpha').children) b.setAttribute('aria-pressed', String(Number(b.dataset.alpha) === smooth.alpha));
    $('fair').checked = smooth.fair;
  }
  function setSmooth(change) {
    Object.assign(smooth, change);
    write(LS_TREND, smooth);
    showSmooth();
    render();
  }
  for (const b of $('alpha').children) b.onclick = () => setSmooth({ alpha: Number(b.dataset.alpha) });
  $('fair').onchange = () => setSmooth({ fair: $('fair').checked });
  showSmooth();
  $('sync-save').onclick = () => {
    const repo = $('repo').value.trim(), token = $('token').value.trim() || cfg.token;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) { $('sync-msg').textContent = 'Enter the repository as owner/name, and a token.'; return; }
    Object.assign(cfg, { repo, token });
    write(LS_SYNC, cfg);
    $('token').value = '';
    $('token').placeholder = '(saved on this device)';
    sync();
  };
  $('sync-off').onclick = () => { cfg.token = ''; write(LS_SYNC, cfg); $('token').placeholder = ''; $('sync-msg').textContent = 'Sync is off.'; };

  $('date').value = $('date').max = today();
  $('repo').value = cfg.repo;
  if (cfg.token) $('token').placeholder = '(saved on this device)';
  fill();
  render();
  sync();
  window.addEventListener('online', sync);
  window.addEventListener('resize', render);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const t = today();
    if ($('date').max !== t) { $('date').value = $('date').max = t; fill(); }
    sync();
  });
})();
