(() => {
  const root = document.documentElement;
  const motion = document.getElementById('motion-toggle');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let preference;
  try { preference = localStorage.getItem('santa-motion'); } catch {}

  function updateMotion() {
    const stopped = preference === 'paused' || (preference !== 'playing' && reduced.matches);
    root.dataset.motion = stopped ? 'paused' : 'playing';
    motion.setAttribute('aria-pressed', String(stopped));
    motion.textContent = stopped ? 'Play animation' : 'Pause animation';
  }
  motion.addEventListener('click', () => {
    preference = root.dataset.motion === 'paused' ? 'playing' : 'paused';
    try { localStorage.setItem('santa-motion', preference); } catch {}
    updateMotion();
  });
  reduced.addEventListener('change', updateMotion);
  updateMotion();

  const particles = document.getElementById('weather-particles');
  for (let index = 0; index < 30; index++) {
    const flake = document.createElement('i');
    flake.style.setProperty('--x', `${(index * 37) % 100}%`);
    flake.style.setProperty('--still-y', `${(index * 29) % 100}%`);
    flake.style.setProperty('--duration', `${6 + index % 7}s`);
    flake.style.setProperty('--delay', `${-index * 1.3}s`);
    particles.appendChild(flake);
  }

  const illustration = document.querySelector('.illustration');
  const announcement = document.getElementById('hello-announcement');
  let helloTimeout;
  document.getElementById('hello-button').addEventListener('click', () => {
    clearTimeout(helloTimeout);
    illustration.classList.add('is-waving');
    announcement.textContent = 'Ho ho ho! A little holiday cheer from Tolland.';
    helloTimeout = setTimeout(() => {
      illustration.classList.remove('is-waving');
      announcement.textContent = '';
    }, 3200);
  });
})();
