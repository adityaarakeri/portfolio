(() => {
  const toggle = document.querySelector('#mode');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function syncButton() {
    toggle.setAttribute('aria-pressed', root.dataset.theme === 'dark');
  }

  function switchTheme() {
    choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    syncButton();
    try { localStorage.setItem('theme', choice) } catch {}
  }

  function reveal(event) {
    if (reduced.matches || !document.startViewTransition) {
      switchTheme();
      return;
    }

    // Keyboard and assistive clicks have no pointer coordinates.
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? event.clientX : rect.left + rect.width / 2;
    const y = event.detail ? event.clientY : rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--reveal-origin', `${x}px ${y}px`);
    root.style.setProperty('--reveal-radius', `${Math.ceil(radius)}px`);
    document.startViewTransition(switchTheme);
  }

  syncButton();
  scheme.addEventListener('change', syncButton);
  toggle.addEventListener('click', reveal);
  document.querySelector('#sky')?.addEventListener('click', reveal);
})();
