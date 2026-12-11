/* Scroll feel, shared by both pages.
   1. The bar at the top of the header fills as you scroll down and empties as you scroll back.
   2. Mouse-wheel and trackpad scrolling ease to a stop instead of halting: each frame the page
      covers 10% of the distance left (the same easing as Lenis with lerp 0.1, which ogsmedia.com
      uses). Touch, keyboard, scrollbar and links keep the browser's own scrolling, and so does
      anyone who has asked their system for reduced motion. A list that scrolls on its own (the
      theme quotes, the brand leaders) scrolls first; the page takes over at its end. */
(() => {
  const root = document.documentElement;
  const maxScroll = () => Math.max(0, root.scrollHeight - innerHeight);

  let painting = false;
  const paint = () => {
    painting = false;
    const max = maxScroll();
    root.style.setProperty('--scroll', max ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : '0');
  };
  const queuePaint = () => { if (!painting) { painting = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', queuePaint, { passive: true });
  addEventListener('resize', queuePaint, { passive: true });
  addEventListener('load', queuePaint);
  paint();

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let target = scrollY, current = scrollY, written = scrollY, last = 0, raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const frame = t => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    current += (target - current) * (1 - Math.exp(-6 * dt)); // 10% a frame at 60 fps
    if (Math.abs(target - current) < 0.5) current = target;
    written = current;
    scrollTo({ top: current, behavior: 'instant' });
    if (current === target) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
  };
  const innerCanScroll = (el, dy) => {
    for (; el instanceof Element && el !== document.body && el !== root; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      }
    }
    return false;
  };

  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // pinch-zoom, sideways
    if (innerCanScroll(e.target, e.deltaY)) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 100 / 6 : e.deltaMode === 2 ? innerHeight : 1;
    if (!raf) { target = current = written = scrollY; last = 0; }
    target = Math.max(0, Math.min(maxScroll(), target + e.deltaY * unit));
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: false });

  // Anything else that moves the page (a link, a key, the scrollbar) takes over from the glide.
  addEventListener('scroll', () => { if (raf && Math.abs(scrollY - written) > 2) stop(); }, { passive: true });
  addEventListener('keydown', () => { if (raf) stop(); });
  addEventListener('pointerdown', () => { if (raf) stop(); }, { passive: true });
})();
