// PLAY. The big pup of an empty place (Catch, the scene s-watch in pup/scenes.html) watches the pointer and answers a
// press: it tosses its ball and catches it. It also answers what the person does elsewhere: a to-do marked done (a
// wag), the last of the day's (a cheer), a new ball arriving (it lands in its mouth).
//   playPup() → { react(which), schedule() }
//     react('play' | 'land' | 'tick' | 'clear')  on the big pup in view; false when none is in view
//     schedule()                                 draw again after the page drew (main.js, render)
// It moves only the scene's own parts, by custom properties on the button that holds it (.play): the scene's rules
// (scenes.html, Catch) read them through the <use>. Other poses (asleep, waiting, on a trail) hop on a press. Reduced
// motion keeps the expressions (eyes, smile, the cheer) and drops tracking and travel.
export function playPup() {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x) => Math.min(1, Math.max(-1, x));
  const sin = (x) => Math.sin(x * Math.PI);
  const LENGTH = { play: 850, land: 640, tick: 380, clear: 1050 };
  let pointer = null, frame = 0, current = null, action = null, x = 0, y = 0, previous = 0;

  /** The big pup in view: search's, while search is open; else the view's. */
  function visible() {
    const search = document.getElementById('cmdk')?.open;
    const node = document.querySelector(search ? '#cmdk .play' : '#view .play');
    return node?.getClientRects().length ? node : null;
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
  function react(which, node = visible()) {
    if (!node) return false;
    const box = node.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return false;
    if (which === 'play' && action?.which === 'play' && action.node === node) {
      // Reverse along the same arc. Each press starts from the frame on screen.
      action.reverse = !action.reverse;
      schedule(); return true;
    }
    if (node.dataset.pose !== 'watch') {
      if (which !== 'play' || quiet.matches) return true;
      const scene = node.querySelector('.scene'), hop = scene?.getAnimations()[0];
      if (hop) hop.reverse();
      else scene?.animate([{ transform: 'none' }, { transform: 'translateY(-5%)', offset: 0.4 }, { transform: 'none' }], { duration: 280, easing: 'ease-in-out' });
      return true;
    }
    // A pointer crossing the nose after the throw must not turn the ball round in mid-air.
    action = { node, which, at: performance.now(), elapsed: 0, length: LENGTH[which], side: pointer && pointer.x < box.left + box.width / 2 ? -1 : 1 };
    schedule();
    return true;
  }
  function draw(now) {
    frame = 0;
    const node = visible();
    if (action && action.node !== node) {
      if (node && !action.node.isConnected && node.dataset.pose === 'watch' && node.dataset.state === action.node.dataset.state) action.node = node;
      else action = null;
    }
    if (action) {
      action.elapsed += Math.max(0, now - action.at) * (action.reverse ? -1 : 1);
      action.at = now;
      if (action.elapsed >= action.length || (action.reverse && action.elapsed <= 0)) action = null;
    }
    if (!node || node.dataset.pose !== 'watch') { current = null; return; }
    if (!current) x = y = 0;
    current = node;
    const box = node.getBoundingClientRect(), cx = box.left + box.width * 0.5, cy = box.top + box.height * 0.35;
    const dx = pointer && !quiet.matches ? clamp((pointer.x - cx) / box.width) : 0, dy = pointer && !quiet.matches ? clamp((pointer.y - cy) / box.height) : 0;
    const ease = 1 - Math.exp(-Math.min(now - previous, 32) / 65);
    previous = now; x += (dx - x) * ease; y += (dy - y) * ease;
    const which = action?.which, t = action ? action.elapsed / action.length : 0, moving = !!action && !quiet.matches;
    const held = node.hasAttribute('data-ball'), glad = node.dataset.state === 'done';
    const grin = action ? (quiet.matches && which !== 'land') || which === 'tick' || which === 'clear' || (which === 'play' && t > 0.68) : glad;
    // the throw: out to the side the pointer is not on and back into the mouth; a new ball drops in from the side
    let tx = 0, ty = 0, spin = 0;
    if (moving && which === 'play') { const u = Math.min(1, t / 0.8); tx = action.side * 18 * sin(u); ty = -4 * 19 * u * (1 - u); spin = 360 * u; }
    else if (moving && which === 'land') { const u = Math.min(1, t * 1.3); tx = -18 * (1 - u); ty = -13 * sin(u); spin = 360 * u; }
    const follow = moving && which === 'play' ? Math.min(1, Math.max(0, (0.84 - t) * 7), t * 10) : 0;
    const gx = quiet.matches ? 0 : follow * clamp(tx / 12) + (1 - follow) * x, gy = quiet.matches ? 0 : follow * clamp(ty / 15) + (1 - follow) * y;
    const lift = moving ? (which === 'tick' ? 2 * sin(2 * t) : -3 * sin(t) + 1.6 * sin(t * 4)) : 0;
    const wag = moving ? sin(t * (which === 'tick' ? 4 : 9)) * sin(t) : 0;
    const ball = held || (which === 'play' && !quiet.matches && t < 0.8) || (which === 'land' && !quiet.matches);
    // The shoulders move with the base of the neck; the front paws never leave the ground.
    const height = lift + gy * 1.4;
    const vars = {
      lean: `${1.6 * gx}px`, lift: `${height}px`, stretch: 1 - height / 24, slant: `${-4 * gx}deg`, turn: `${10 * gx + 6 * wag}deg`,
      'face-x': `${0.5 * gx}px`, 'face-y': `${0.48 * gy}px`, 'eye-x': `${0.5 * gx}px`, 'eye-y': `${0.5 * gy}px`,
      left: `${Math.max(0, -gx * 14 - 20 * wag)}deg`, right: `${-Math.max(0, gx * 14 - 20 * wag)}deg`, wag: `${24 * wag}deg`,
      joy: (held ? 0.4 : 0) + (moving ? (held ? 0.15 : 0.55) * sin(t) : 0), smile: +!!grin, awake: +!grin, toy: +ball,
      mouth: +(!ball || Math.abs(tx) + Math.abs(ty) > 4), tx: `${tx}px`, ty: `${ty}px`, spin: `${spin}deg`,
    };
    for (const [k, v] of Object.entries(vars)) {
      if (node.style.getPropertyValue(`--${k}`) !== String(v)) node.style.setProperty(`--${k}`, v);
    }
    node.toggleAttribute('data-cheer', which === 'clear');
    if (action || Math.abs(dx - x) + Math.abs(dy - y) > 0.003) schedule();
  }

  document.addEventListener('pointermove', (e) => { if (quiet.matches || e.pointerType === 'touch') return; pointer = { x: e.clientX, y: e.clientY }; schedule(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; schedule(); });
  document.addEventListener('click', (e) => { const node = e.target.closest?.('.play'); if (node) react('play', node); }, true);
  // Escape skips a throw before it closes anything else.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && action?.which === 'play' && !action.reverse) { action.reverse = true; schedule(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  quiet.addEventListener('change', () => {
    if (quiet.matches) {
      pointer = action = null; x = y = 0;
      for (const scene of document.querySelectorAll('.play .scene')) for (const a of scene.getAnimations()) a.cancel();
    }
    schedule();
  });
  return { react, schedule };
}
