// Trace. Round and round until somebody writes it down.
export function loop(C) {
  const b = C.box('[data-machine=loop]'), { R, mobile } = C, r = Math.min(b.h * .31, b.w * (mobile ? .37 : .3)), cx = b.x + b.w * .5, cy = b.y + r + R * 3;
  const said = [...document.querySelectorAll('.said li')], hub = document.querySelector('.hub');
  hub.style.left = `${cx - b.x}px`; hub.style.top = `${cy - b.y}px`;
  return {
    b, cx, cy, r,
    update(i) { const u = C.still ? 3 : C.run.part('loop', 'loopEnd', i) * 3; said.forEach((l, k) => l.classList.toggle('on', u > k + .45)); hub.classList.toggle('done', u >= 2.62); return false; },
  };
}
