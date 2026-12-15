// One clock, one pause switch and one swell, shared by the bay and the water below it.
const tide = (() => {
  const script = new URL(document.currentScript.src);
  const letters = document.documentElement.classList.contains('ascii');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = [];
  let paused = false, elapsed = 0, since = null, library;

  const running = () => !paused && !reduced.matches && !document.hidden;
  // Time stands still while paused or hidden, so nothing jumps on the way back.
  const time = () => elapsed + (since === null ? 0 : (performance.now()-since)/1000);
  function sync() {
    elapsed = time();
    since = running() ? performance.now() : null;
    for (const listener of listeners) listener();
  }
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);

  const button = document.createElement('button');
  const subject = letters ? 'fish' : 'motion';
  button.type = 'button';
  button.className = 'swim-control';
  button.textContent = 'Pause ' + subject;
  button.onclick = () => {
    paused = !paused;
    button.textContent = (paused ? 'Resume ' : 'Pause ') + subject;
    sync();
  };

  // vendor/three.min.js is the Three.js 0.187.0 browser bundle, built with esbuild 0.27.7
  // (--bundle --minify --global-name=THREE) from the named exports the scenes use:
  // BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, PerspectiveCamera,
  // PlaneGeometry, Points, Scene, ShaderMaterial, WebGLRenderer.
  function three() {
    return library ??= new Promise((resolve,reject) => {
      const tag = document.createElement('script');
      const url = new URL('vendor/three.min.js',script);
      url.search = script.search;
      tag.src = url.href;
      tag.onload = () => resolve(THREE);
      tag.onerror = reject;
      document.head.append(tag);
    });
  }

  sync();
  return {
    running, time, three,
    onchange: listener => listeners.push(listener),
    showControl: () => { if (!button.isConnected) document.querySelector('#view').before(button) },
    // Height of the swell in CSS pixels (about -7 to 7) at x pixels across, t seconds in.
    // The GLSL and JS versions must match.
    swell: (x,t) => Math.sin(x*.014-t*.5)*5 + Math.sin(x*.042+t*.8)*1.6 + Math.sin(x*.077-t*1.3)*.6,
    swellGLSL: `
      float swell(float x, float t) {
        return sin(x*.014-t*.5)*5. + sin(x*.042+t*.8)*1.6 + sin(x*.077-t*1.3)*.6;
      }`,
  };
})();
