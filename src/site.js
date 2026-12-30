{
  // Clips play while they are on screen, unless the visitor paused them or prefers less motion.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const label = (v) => { v.nextElementSibling.textContent = v.paused ? 'Play' : 'Pause'; };
  const seen = new IntersectionObserver((entries) => {
    for (const { target: v, isIntersecting } of entries) {
      if (isIntersecting && !v.dataset.stopped) v.play().catch(() => {});
      else v.pause();
    }
  }, { threshold: 0.35 });
  for (const v of document.querySelectorAll('.clip video')) {
    if (still) v.dataset.stopped = '1';
    v.addEventListener('play', () => label(v));
    v.addEventListener('pause', () => label(v));
    v.nextElementSibling.addEventListener('click', () => {
      if (v.paused) { delete v.dataset.stopped; v.play().catch(() => {}); } else { v.dataset.stopped = '1'; v.pause(); }
    });
    seen.observe(v);
  }
  for (const b of document.querySelectorAll('.copy')) {
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.nextElementSibling.textContent); b.textContent = 'Copied'; }
      catch { b.textContent = 'Select and copy'; }
      setTimeout(() => { b.textContent = 'Copy'; }, 2000);
    });
  }
}
