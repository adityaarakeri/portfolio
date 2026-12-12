// A letterpress view of the Bay. Only the reflections move.
(() => {
  const canvas = document.querySelector('.bay canvas');
  const context = canvas.getContext('2d');
  const sky = document.querySelector('#sky');
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const cols = 96, rows = 38;
  const sunX = 59, sunY = 9;
  sky.style.left = (sunX + .5) / cols * 100 + '%';
  sky.style.top = (sunY + .5) / rows * 100 + '%';
  sky.style.width = '16%';

  let ink, rust, light, water, timer, visible = false;
  function text(x, y, value, color = ink, opacity = 1) {
    const edge = Math.min(1, (x+1)/10, (cols-x)/10);
    context.globalAlpha = opacity * edge;
    context.fillStyle = color;
    context.fillText(value, x*6, y*10+8);
  }

  function ripples(t) {
    context.clearRect(0,300,cols*6,80);
    for (let y=30; y<rows; y++) {
      for (let x=1; x<cols-2; x+=3) {
        const phase = x*7.3 + y*4.9;
        const shimmer = .5 + .5*Math.sin(phase+t*.65);
        const reflection = Math.abs(x-sunX) < 5+(y-30)*.6;
        const alpha = (rows-y)/8 * (.16+.75*shimmer);
        text(x+Math.sin(phase)*1.2,y,reflection ? '==' : phase%5<2 ? '--' : '.',
          reflection ? light : water, alpha);
      }
    }
  }

  function draw() {
    const night = root.dataset.theme === 'dark';
    const style = getComputedStyle(canvas);
    ink = style.getPropertyValue('--ink').trim();
    rust = style.getPropertyValue('--red').trim();
    light = night ? '#fff0ce' : '#ca6238';
    water = night ? '#9cbdc9' : '#527984';
    sky.title = night ? 'Switch to light mode' : 'Switch to dark mode';
    sky.setAttribute('aria-label',sky.title);
    canvas.setAttribute('aria-label','ASCII art of the Golden Gate Bridge under ' +
      (night ? 'a crescent moon' : 'the afternoon sun'));

    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio * 1.5);
    canvas.height = Math.round(canvas.width / 1.5);
    context.scale(canvas.width/(cols*6),canvas.height/(rows*10));
    context.font = '500 10px "JetBrains Mono", monospace';

    if (night) {
      for (const [x,y] of [[11,12],[21,6],[42,9],[48,4],[71,7],[84,10],[79,3]]) {
        text(x,y,y%3 ? '.' : '+', light,.6);
      }
    } else {
      text(12,12,"'v'", ink,.55);
      text(19,10,"'v'", ink,.65);
    }
    for (let y=-4;y<=4;y++) {
      for (let x=-7;x<=7;x++) {
        if (Math.hypot(x*.6,y)>4.55 || (night && Math.hypot(x*.6+1.85,y+1.2)<4.55)) continue;
        text(sunX+x,sunY+y,y<1 ? '+' : y<3 ? '=' : '-',light,.96);
      }
    }

    // A single line of distant hills and a few broken strokes of shoreline.
    for (let x=0;x<cols;x++) {
      const ridge = 26+1.7*Math.sin(x*.17)+.7*Math.cos(x*.43);
      text(x,Math.round(ridge),'.',ink,.36);
      if (x<18 || x>83) {
        const h = x<18 ? 20+x*.47 : 29-(x-83)*.65;
        text(x,Math.round(h),x<18 ? '\\' : '/',ink,.44);
        for (let y=Math.ceil(h)+1;y<30;y++) {
          if ((x+y)%2===0) text(x,y,'/',ink,.22);
        }
      }
    }

    // The far tower sits higher on the receding deck.
    const deck = x => 25-(x-32)*.048;
    for (let x=2;x<95;x++) {
      const u = (x-35)/40;
      const cable = x<32 ? 5+20*(1-(x/29)**1.6)
        : x>77 ? 12+11*(Math.max(0,x-79)/16)**.8 : 5+7*u+45*u*(1-u);
      const nearTower = Math.abs(x-32)<=3 || Math.abs(x-77)<=2;
      if (!nearTower && cable<deck(x)) {
        text(x,cable,'+',rust,.94);
        if (x%3===0) {
          for (let y=cable+1;y<deck(x)-.5;y++) text(x,y,'|',ink,.44);
        }
      }
      text(x,deck(x),'=',rust);
      text(x,deck(x)+1,'-',ink,.53);
    }
    context.font = '700 10px "JetBrains Mono", monospace';
    for (const [x,top,half,step] of [[32,5,3,5],[77,12,2,4]]) {
      for (let y=top;y<29;y++) {
        const cross = (y-top)%step===0 && Math.abs(y-deck(x))>1.5;
        if (cross) text(x-half+1,y,'='.repeat(half*2-1),rust);
        for (const side of [-1,1]) text(x+side*half,y,cross ? '+' : '|',rust);
      }
      text(x-half-1,29,'='.repeat(half*2+3),ink,.72);
    }
    context.font = '500 10px "JetBrains Mono", monospace';
    ripples(0);
  }

  function animate() {
    clearInterval(timer);
    if (visible && !still.matches && !document.hidden) {
      timer = setInterval(() => ripples(performance.now()/1000), 180);
    }
  }
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(root,{attributeFilter:['data-theme']});
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    animate();
  }).observe(canvas);
  document.addEventListener('visibilitychange',animate);
  still.addEventListener('change',animate);
  draw();
  document.fonts.ready.then(draw);
})();
