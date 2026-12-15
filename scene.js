// Both pages use the same scene, with scripts relative to this file.
(() => {
  // Carry the page's asset revision through to dynamically loaded scripts.
  const assets = new URL(document.currentScript.src);
  const params = new URLSearchParams(location.search);
  const ascii = params.get('view') === 'ascii' || params.has('wx');
  document.documentElement.classList.toggle('ascii', ascii);
  document.documentElement.classList.toggle('weather', params.has('wx'));
  document.querySelector('.hero').insertAdjacentHTML('beforeend', `
  <div class="bay">
    <div class="sky-scene">
    <canvas role="img" aria-label="Golden Gate Bridge over the misty bay"></canvas>
    <button type="button" id="sky" aria-label="Switch to dark mode"></button>
    </div>
    <div class="weather-caption">
      <button type="button" id="local-weather" aria-describedby="weather-info" title="GeoJS estimates your city from your IP. Open-Meteo provides the weather. Results are cached in this tab for 20 minutes.">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18a4 4 0 0 1-.5-8 6.5 6.5 0 0 1 12.6-1A4.5 4.5 0 1 1 19 18Z"/></svg>
        <span id="conditions" aria-live="polite">Local weather</span>
      </button>
      <span id="weather-info" hidden>GeoJS estimates your city from your IP. Open-Meteo provides the weather. Results are cached in this tab for 20 minutes.</span>
      <a id="weather-source" href="https://open-meteo.com/" hidden>Open-Meteo</a>
    </div>
    <p id="wx" title="Live weather uses GeoJS for approximate IP location and Open-Meteo for conditions. This tab reuses results for 20 minutes.">$ wx → locating…</p>
  </div>
  `);

  // Preserve the view as well as deep links to individual skills and projects.
  for (const link of document.querySelectorAll('[data-page]')) {
    const url = new URL(link.href);
    if (ascii) url.searchParams.set('view','ascii');
    if (url.protocol === 'file:') url.pathname += 'index.html';
    link.href = url.href;
  }

  const destination = new URL(location.href);
  destination.hash = '';
  destination.searchParams.delete('wx');
  if (ascii) destination.searchParams.delete('view');
  else destination.searchParams.set('view','ascii');
  for (const link of document.querySelectorAll('[data-view]')) {
    link.href = destination.href;
    if (ascii) {
      link.title = 'Switch to landscape view';
      if (link.classList.contains('view-switch')) link.setAttribute('aria-label','Scene (landscape view)');
    }
  }
  if (ascii) document.querySelector('#view').textContent = 'Landscape view';
  const scene = params.has('wx') ? ['bay.js', 'ocean.js']
    : ['tide.js', ...(ascii ? ['ascii.js'] : ['sky.js', 'landscape.js']), 'dive.js'];
  for (const src of ['weather.js', ...scene, 'surf.js']) {
    const script = document.createElement('script');
    script.async = false;
    const url = new URL(src, assets);
    url.search = assets.search;
    script.src = url.href;
    document.body.append(script);
  }
})();
