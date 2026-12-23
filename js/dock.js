// The small pill in the corner: where you are, a way to go anywhere, and the sound switch.
export function createDock({ wake, sound }) {
  const $ = s => document.querySelector(s), btn = $('#index'), list = $('#index-list'), links = [...list.querySelectorAll('a')], where = $('#where'), snd = $('#sound');
  const spots = links.map(a => ({ a, el: $(a.hash), name: a.textContent })), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Stop where the heading is near the top, with room above for whatever sits on it.
  const target = el => { if (el.id === 'top') return 0; const h = el.querySelector('.solid,h3') ?? el, r = h.getBoundingClientRect(); return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, r.top + scrollY - innerHeight * (el.id === 'comehome' ? .46 : el.id === 'hi' ? .4 : .17))); };
  let go = 0, now = null;
  const stop = () => { cancelAnimationFrame(go); go = 0; };
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stop, { passive: true });
  function glide(to) {
    stop(); const from = scrollY, d = to - from; if (still || Math.abs(d) < 4) return scrollTo({ top: to, behavior: 'instant' });
    const T = Math.min(1700, 650 + Math.abs(d) * .22), t0 = performance.now(), ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const step = now => { const t = Math.min(1, Math.max(0, (now - t0) / T)); scrollTo({ top: from + d * ease(t), behavior: 'instant' }); wake(); if (t < 1) go = requestAnimationFrame(step); else go = 0; };
    go = requestAnimationFrame(step);
  }
  const phone = matchMedia('(max-width:820px)'), bar = $('.dock'), behind = [$('main'), $('#ball'), $('.skip')].filter(Boolean);
  const open = v => { list.hidden = !v; btn.setAttribute('aria-expanded', v); bar.classList.toggle('open', v); label(); cover(); };
  // On a phone the open menu is the whole page, so nothing behind it can be reached.
  const cover = () => { for (const e of behind) e.inert = phone.matches && !list.hidden; };
  const label = () => { where.textContent = phone.matches ? (list.hidden ? 'Menu' : 'Close') : !now || now === spots[0] ? 'Index' : now.name; };
  btn.onclick = () => { open(list.hidden); if (!list.hidden && !matchMedia('(pointer:coarse)').matches) (list.querySelector('[aria-current]') ?? links[0]).focus({ preventScroll: true }); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.dock')) open(false); });
  document.addEventListener('keydown', e => {
    if (!list.hidden && phone.matches && /^(PageUp|PageDown|Home|End)$/.test(e.key)) e.preventDefault();
    if (e.key === 'Escape' && !list.hidden) { open(false); btn.focus(); }
    if (!list.hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const i = links.indexOf(document.activeElement); links[(Math.max(i, e.key === 'ArrowDown' ? -1 : 0) + (e.key === 'ArrowDown' ? 1 : links.length - 1)) % links.length].focus({ preventScroll: true }); }
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || a.classList.contains('skip') || e.metaKey || e.ctrlKey) return;
    const el = $(a.hash); if (!el) return; e.preventDefault(); open(false); try { history.replaceState(null, '', a.hash === '#top' ? '#' : a.hash); } catch {} glide(target(el));
    const h = el.querySelector('.solid,h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  });
  snd.onclick = () => { const on = sound.toggle(); snd.dataset.on = on; const t = on ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-label', t); $('#sound b').textContent = t; };
  const mark = () => { const y = scrollY + innerHeight * .5; let cur = spots[0]; for (const s of spots) if (s.el.getBoundingClientRect().top + scrollY < y) cur = s; if (scrollY + innerHeight > document.documentElement.scrollHeight - 40) cur = spots.at(-1); if (cur === now) return; now = cur; label(); for (const s of spots) s === cur ? s.a.setAttribute('aria-current', 'true') : s.a.removeAttribute('aria-current'); };
  // On a phone, step aside while someone reads down the page and come back when they scroll up.
  let y0 = scrollY; const rest = () => bar.classList.toggle('rest', scrollY < 40); rest(); phone.addEventListener('change', () => { label(); cover(); });
  bar.addEventListener('wheel', e => { if (phone.matches && !list.hidden) e.preventDefault(); }, { passive: false });
  list.addEventListener('click', e => { if (phone.matches && !e.target.closest('a')) open(false); });
  addEventListener('scroll', () => { mark(); rest(); const y = scrollY, d = y - y0; if (Math.abs(d) < 12) return; y0 = y; if (go) return bar.classList.remove('away'); bar.classList.toggle('away', d > 0 && y > 60 && list.hidden && y + innerHeight < document.documentElement.scrollHeight - 60); }, { passive: true }); mark();
  if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(() => scrollTo({ top: target(el), behavior: 'instant' }), 60); }
  const sheet = () => `Sheet ${spots.indexOf(now ?? spots[0]) + 1} of ${spots.length}, ${(now ?? spots[0]).name}`;
  return { glide, sheet, next() { const y = scrollY + 8, n = spots.find(s => target(s.el) > y); if (!n) try { history.replaceState(null, '', '#'); } catch {} glide(n ? target(n.el) : 0); } };
}
