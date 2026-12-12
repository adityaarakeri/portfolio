// Golden Gate, drawn one character at a time.
// The sun or moon rises over the ridge on first load.
// The sky copies the weather outside the visitor's window: approximate
// location from geojs.io (by IP, no prompt), conditions from Open-Meteo.
(() => {
const canvas = document.querySelector('.bay canvas');
const ctx = canvas.getContext('2d');
const sky = document.querySelector('#sky');
const readout = document.querySelector('#wx');
const html = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const cols = 126, rows = 52, water = 39;
const bodyX = 85, zenith = 10, horizon = 46, radius = 7.7;
const W = cols * 6, H = rows * 10;

// ---------- small maths ----------
const hash = (x,y) => Math.abs(Math.sin(x*38.17+y*521.71)*8327)%1;
function smooth(x,y) {
  const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi;
  const u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
  const a=hash(xi,yi), b=hash(xi+1,yi), c=hash(xi,yi+1), d=hash(xi+1,yi+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
const fbm = (x,y) => smooth(x,y)*.65 + smooth(x*2.1+5.3,y*2.1+3.7)*.35;
const ease = t => t<.5 ? 2*t*t : 1-(-2*t+2)**2/2;
const mix = (a,b,f) => [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f];
const rgba = (c,a) => `rgb(${c[0]|0} ${c[1]|0} ${c[2]|0} / ${Math.max(0,a)})`;
function hex(s) {
  s = s.trim().replace('#','');
  if (s.length === 3) s = [...s].map(ch => ch+ch).join('');
  const n = parseInt(s,16);
  return [n>>16&255, n>>8&255, n&255];
}
const ridgeAt = x => 32+3*Math.sin(x*.079)+1.4*Math.cos(x*.22)+hash(x,0);

// ---------- sun and moon ----------
const want = () => html.dataset.theme === 'dark' ? 'moon' : 'sun';
let alt = still.matches ? 1 : 0;           // 0 = behind the ridge, 1 = high in the sky

// ---------- weather ----------
const SEASONS = ['spring','summer','autumn','winter'];
const KINDS = {clear:0, cloudy:.8, fog:.3, drizzle:.75, rain:.85, storm:1, snow:.8};
const MODES = ['live', ...Object.keys(KINDS), ...SEASONS];
function seasonOf(date, lat) {
  const north = ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][date.getMonth()];
  return lat < 0 ? {winter:'summer',summer:'winter',spring:'autumn',autumn:'spring'}[north] : north;
}
function guessLat() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  return /^(Australia|Antarctica)\/|Pacific\/(Auckland|Fiji|Chatham)|America\/(Argentina|Santiago|Sao_Paulo|Montevideo|Asuncion|La_Paz|Lima)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Gaborone)/.test(zone) ? -30 : 30;
}
const live = {kind:'clear', cover:0, wind:8, windFrom:270, season:seasonOf(new Date(), guessLat()), state:'locating'};
let forced = MODES.includes(new URLSearchParams(location.search).get('wx')) ? new URLSearchParams(location.search).get('wx') : 'live';
function weather() {
  if (forced === 'live') return live;
  if (SEASONS.includes(forced)) return {...live, kind:'clear', cover:.1, season:forced};
  // A forced clear sky means plain sunshine, without the season's leaves or flurries.
  return {...live, kind:forced, cover:KINDS[forced], wind:forced === 'storm' ? 40 : live.wind,
    season:forced === 'clear' ? 'summer' : live.season};
}
const wet = w => /drizzle|rain|storm|snow/.test(w.kind);

async function sense() {
  const data = await localWeather.load();
  const [label, kind] = localWeather.wmo(data.code);
  Object.assign(live, {
    kind, label, place:data.place, temp:data.temp, wind:data.wind, windFrom:data.windFrom, state:'live',
    cover: kind === 'clear' || kind === 'cloudy' ? data.cloud/100 : KINDS[kind],
    season: seasonOf(new Date(), data.lat),
  });
}

function describe() {
  const w = weather();
  // Share the sky with the rest of the page (weather layer, page tint), here and on other pages.
  const slant = -Math.sin(w.windFrom*Math.PI/180)*Math.min(w.wind/35,1)*.7;
  html.dataset.wx = w.kind;
  html.dataset.season = w.season;
  html.dataset.wind = slant.toFixed(2);
  try { sessionStorage.setItem('bay-sky', JSON.stringify({kind:w.kind, season:w.season, wind:slant})) } catch {}
  const fahrenheit = /-(US|LR|MM)$/i.test(navigator.language);
  let line;
  // ?wx=storm (or rain, fog, snow, autumn…) previews a sky; say so rather than pass it off as real.
  if (forced !== 'live') line = `$ wx → ${forced} (preview)`;
  else if (live.state === 'live') {
    const t = fahrenheit ? Math.round(live.temp*9/5+32)+'°F' : Math.round(live.temp)+'°C';
    line = `$ wx → ${t}, ${live.label} · ${live.place} · ${live.season}`;
  }
  else if (live.state === 'offline') line = `$ wx → offline · ${live.season} by the calendar`;
  else line = '$ wx → locating…';
  readout.textContent = line;

  const scene = {
    clear: {spring:', with spring petals drifting', summer:'', autumn:', with autumn leaves falling', winter:', with a few snowflakes'}[w.season],
    cloudy:', under clouds', fog:', wrapped in fog', drizzle:', in a drizzle', rain:', in the rain',
    storm:', in a thunderstorm', snow:', with snow falling'}[w.kind];
  canvas.setAttribute('aria-label', 'ASCII art of the Golden Gate Bridge ' +
    (want() === 'sun' ? 'with a red sun' : 'under a crescent moon') + scene);
  const toNight = want() === 'sun';
  sky.title = toNight ? 'Set the sun (dark mode)' : 'Set the moon (light mode)';
  sky.setAttribute('aria-label', toNight ? 'Switch to dark mode' : 'Switch to light mode');
}

// ---------- drawing ----------
const N = cols*rows;
const chars = new Array(N).fill(''), alpha = new Float32Array(N), paint = new Array(N), emits = new Uint8Array(N);
let ink = [17,17,17];
function put(x,y,s,a=1,color=ink,emit=0) {
  x = Math.round(x); y = Math.round(y);
  if (y < 0 || y >= rows) return;
  for (let i=0;i<s.length;i++) {
    const cx = x+i;
    if (cx < 0 || cx >= cols) continue;
    const k = y*cols+cx;
    chars[k] = s[i]; alpha[k] = Math.min(1,a); paint[k] = color; emits[k] = emit;
  }
}

function draw(t) {
  const night = html.dataset.theme === 'dark';
  const css = getComputedStyle(canvas);
  ink = hex(css.getPropertyValue('--ink'));
  const red = hex(css.getPropertyValue('--red'));
  const w = weather();
  const isSun = want() === 'sun';
  const rise = ease(alt), by = horizon - (horizon-zenith)*rise;
  const rainy = wet(w), foggy = w.kind === 'fog';
  const dim = {clear:1, cloudy:1-w.cover*.45, fog:.55, drizzle:.5, rain:.4, storm:.3, snow:.5}[w.kind];
  const strength = Math.min(1, alt*3) * (.3+.7*rise) * dim;

  // Sun light runs from orange at the horizon to pale white overhead; moonlight is cold.
  let light = isSun ? mix([255,118,44],[255,232,190],rise) : [178,198,255];
  if (isSun && w.season === 'winter') light = mix(light,[236,242,255],.35);
  if (isSun && w.season === 'summer') light = mix(light,[255,190,90],.25);
  // On a white page pale light would erase the glyphs it touches, so tint them deeper.
  const glyphLight = isSun ? (night ? light : mix([228,96,28],[214,146,52],rise)) : (night ? [176,200,255] : [70,95,160]);
  const reach = isSun ? 40 : 30;

  chars.fill('');

  // Stars and dust.
  const clearSky = w.cover < .6 && !rainy && !foggy;
  for (let x=0;x<cols;x++) {
    const edge = Math.min(1,x/16,(cols-x)/12);
    for (let y=0;y<26;y++) {
      const n = hash(x,y);
      if (n > .984 && (clearSky || !night)) {
        const twinkle = night && !still.matches ? .65+.35*Math.sin(t*2.3+n*977) : 1;
        put(x,y,night && n>.996?'+':'.',(night?.74:.36)*edge*twinkle);
      }
    }
  }

  // The sun or the moon, hidden behind the ridge until it clears it.
  for (let y=Math.max(0,Math.floor(by-radius)); y<=Math.ceil(by+radius); y++) {
    for (let x=Math.floor(bodyX-radius/.6); x<=Math.ceil(bodyX+radius/.6); x++) {
      if (y >= ridgeAt(x)) continue;
      const dx=(x-bodyX)*.6, dy=y-by, n=hash(x,y);
      if (dx*dx+dy*dy >= radius*radius) continue;
      if (isSun) put(x,y,n<.45?'#':'@',.94,night?mix(red,[255,214,150],.3):red,1);
      else if (Math.hypot(dx+radius*.4,dy+radius*.26) >= radius) put(x,y,n<.45?'#':'@',.94,night?[226,232,250]:ink,1);
    }
  }

  // Clouds drift with the wind and pass in front of the sun.
  if (w.cover > .05) {
    const threshold = .8 - w.cover*.34, drift = t*(.35+w.wind*.025);
    const cloudInk = w.kind === 'storm' ? (night?[120,124,140]:[70,72,82]) : (night?[150,160,185]:[118,124,138]);
    for (let y=0;y<24;y++) for (let x=0;x<cols;x++) {
      const v = fbm((x*.6+drift)/7, y/2.6) - y*.005;
      if (v > threshold) {
        const d = (v-threshold)/(1-threshold);
        put(x,y,'.:-~=+%'[Math.min(6,Math.floor(d*9))],(.22+.55*d)*Math.min(1,x/10,(cols-x)/8),cloudInk);
      }
    }
  }

  const frost = w.season === 'winter' || w.kind === 'snow';
  const frostInk = night ? [205,222,255] : [112,140,182];
  for (let x=0;x<cols;x++) {
    const edge = Math.min(1,x/16,(cols-x)/12);
    // Water, with the sun or moon reflected in it.
    for (let y=water;y<rows;y++) {
      const n = hash(x,y);
      const wave = Math.sin(x*.38+t*.55+y*8)+Math.sin(x*.12-t*.45+y*47);
      const reflection = alt > .05 && Math.abs(x-bodyX+wave*3) < (y-32)*.66*rise;
      const pier = Math.abs(x-48+wave*2)<6 || Math.abs(x-103+wave)<4;
      const strengthHere = (52-y)/13*edge;
      if (n+wave*.18 > (pier?.14:.42)) {
        const color = reflection ? (isSun ? (night ? light : red) : (night ? [190,210,255] : ink)) : ink;
        const a = pier ? .85 : reflection ? .56+.42*dim : .56;
        put(x,y,n>.76?'=':n>.52?'-':'.',strengthHere*a,color);
      }
    }
    // Distant ridges and the headlands.
    const ridge = ridgeAt(x);
    for (let y=Math.floor(ridge);y<water;y++) {
      const n = hash(x,y);
      put(x,y,n>.68?'+':n>.3?':':'.',edge*(.26+n*.24),frost?mix(ink,frostInk,.45):ink);
    }
    if (x<34 || x>107) {
      const top = x<34?26+x*.38+Math.sin(x*.38)*1.3:39-(x-107)*.78;
      for (let y=Math.floor(top+hash(x,1));y<=water;y++) {
        const n = hash(x,y);
        const cap = frost && y-top < 1.6;
        put(x,y,cap?'^':'/+#%@'[Math.floor(n*5)],edge*(.38+.6*n),cap?frostInk:ink);
      }
    }
  }
  // Frost glints on the hills.
  if (frost) for (let i=0;i<14;i++) {
    const x = Math.floor(hash(i,Math.floor(t*1.5))*cols);
    put(x, ridgeAt(x)+1+hash(i,3)*4, '*', .9, frostInk, 1);
  }

  // Gulls, when the weather lets them fly.
  if (isSun && !rainy && !foggy) {
    const flock = [[12,17],[19,15],[26,18],[63,9],[67,7]];
    if (w.season === 'spring' || w.season === 'summer') flock.push([40,12],[8,10]);
    flock.forEach(([gx,gy],i) => {
      const x = gx + Math.sin(t*.25+i*1.3)*4, y = gy + Math.sin(t*.4+i*2.1)*.8;
      put(x,y,!still.matches && Math.floor(t*2.5+i)%3===0 ? '-v-' : "'v'",.8);
    });
  }

  // Two sets of suspension cables converge toward the far tower.
  for (let x=2;x<126;x++) {
    const deck = 32-(x-48)*.04;
    const fade = Math.min(1,x/26,(126-x)/10);
    for (const side of [-1,1]) {
      const dx = x-(x<48?48:Math.min(103,48+(x-48)));
      const u = (x-48)/55;
      const offset = side*(5-2*u);
      const h = x<48?5-1.04*dx-.009*dx*dx:x>103?14+dx*.93-dx*dx*.015:5+9*u+65*u*(1-u);
      if (h < deck) {
        put(x+offset,h,'+',fade);
        if (x%3===0) for (let y=Math.ceil(h);y<deck;y++) put(x+offset,y,'|',fade*.58);
      }
    }
    put(x,deck,'#',fade);
    put(x,deck+1,'X',fade*.88);
    put(x,deck+2,'=',fade);
  }
  for (const [x,top,half,stepY] of [[103,13,3,4],[48,4,5,6]]) {
    for (let y=top;y<39;y++) {
      for (const side of [-1,1]) put(x+half*side-1,y,half===5?'#@#':'##');
      if (y<=31 && (y-top)%stepY===1) {
        put(x-half,y,'#'.repeat(2*half+1));
        put(x-half,y+1,'='.repeat(2*half+1));
      }
    }
    put(x-half-2,38,'@'.repeat(half*2+5));
    put(x-half-3,39,'#'.repeat(half*2+7));
    for (const side of [-1,1]) put(x+half*side,top-1,'+',1,red,1);
  }

  // Fog rolls in under the towers.
  if (foggy || (w.kind === 'cloudy' && w.cover > .85)) {
    const fogInk = night ? [168,176,196] : [148,153,165];
    const thick = foggy ? .3 : .42;
    for (let y=16;y<46;y++) {
      const profile = Math.exp(-(((y-31)/7)**2));
      for (let x=0;x<cols;x++) {
        const v = fbm((x+t*1.2)/11, y/2.2)*profile;
        if (v > thick) {
          const d = Math.min(1,(v-thick)/.35);
          put(x,y,d>.6?'=':d>.3?'~':'-',(.3+.5*d)*Math.min(1,x/12,(cols-x)/10),fogInk);
        }
      }
    }
  }

  // Rain, drizzle and snow fall in front of everything; the wind slants them.
  const slant = -Math.sin(w.windFrom*Math.PI/180)*Math.min(w.wind/35,1)*.7;
  const wrap = x => ((x%cols)+cols)%cols;
  if (w.kind === 'rain' || w.kind === 'storm' || w.kind === 'drizzle') {
    const drizzle = w.kind === 'drizzle';
    const count = drizzle ? 45 : w.kind === 'storm' ? 150 : 95;
    const speed = drizzle ? 13 : w.kind === 'storm' ? 40 : 30;
    const rainInk = night ? [150,176,218] : [86,108,142];
    const ch = drizzle ? "'" : slant>.2 ? '/' : slant<-.2 ? '\\' : '|';
    for (let i=0;i<count;i++) {
      const fall = rows+6;
      const y = (t*speed*(.8+.4*hash(i,3)) + hash(i,5)*fall) % fall - 3;
      const x = wrap(hash(i,7)*cols + y*slant);
      put(x,y,ch,(drizzle?.45:.6)*(.6+.4*hash(i,11)),rainInk);
      if (!drizzle) put(x-slant,y-1,ch,.25,rainInk);
    }
    // Rings where drops hit the bay.
    for (let j=0;j<count/4;j++) {
      const x = Math.floor(hash(j,Math.floor(t*5))*cols), y = water+1+Math.floor(hash(j+50,Math.floor(t*5))*12);
      put(x-1,y,'(o)'.slice(drizzle?1:0,drizzle?2:3),.45,rainInk);
    }
  }
  const flakes = (count,sway,fallSpeed,glyphs,colors,big) => {
    for (let i=0;i<count;i++) {
      const fall = rows+4;
      const y = (t*fallSpeed*(.7+.6*hash(i,13)) + hash(i,17)*fall) % fall - 2;
      const x = wrap(hash(i,19)*cols + Math.sin(t*1.1+i*2.3)*sway + y*slant*.6 + (big?t*1.2:0));
      put(x,y,glyphs[Math.floor(hash(i,23)*glyphs.length)],.55+.4*hash(i,29),colors[i%colors.length]);
    }
  };
  if (w.kind === 'snow') flakes(80,1.6,4,'**.+',[night?[238,242,255]:[140,155,182]]);
  else if (!rainy && !foggy) {
    if (w.season === 'autumn') flakes(16,3,2.6,'&%*',[[206,104,34],[168,70,28],[222,150,40]],true);
    if (w.season === 'spring') flakes(20,3.5,1.8,"*o'",[[232,118,160],[242,160,190],[212,88,138]],true);
    if (w.season === 'winter') flakes(12,1.5,3,'*.',[night?[238,242,255]:[140,155,182]]);
  }

  // Lightning picks a spot and forks down to the ridge.
  let flash = 0;
  if (w.kind === 'storm' && !still.matches) {
    const bin = Math.floor(t*6);
    if (hash(bin,77) > .965) {
      flash = 1;
      let x = 10+hash(bin,1)*100;
      for (let y=0;y<ridgeAt(Math.round(x));y++) {
        const dir = hash(bin,y+3)-.5;
        x += dir*3;
        put(x,y,dir>0?'\\':'/',1,[255,244,170],1);
      }
    }
  }

  // ---------- paint ----------
  const scale = canvas.width/W;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,W,H);
  ctx.globalAlpha = 1;
  const cx = bodyX*6+3, cy = by*10+5;
  if (strength > .01) {
    const g = ctx.createRadialGradient(cx,cy,0,cx,cy,isSun?340:270);
    if (isSun) {
      g.addColorStop(0, rgba([255,250,236], .9*strength));
      g.addColorStop(.09, rgba(light, .55*strength));
      g.addColorStop(.32, rgba([255,158,70], .17*strength));
      g.addColorStop(1, rgba([255,158,70], 0));
    } else {
      g.addColorStop(0, rgba([216,226,255], .3*strength));
      g.addColorStop(.16, rgba([150,175,240], .15*strength));
      g.addColorStop(.5, rgba([88,112,200], .05*strength));
      g.addColorStop(1, rgba([88,112,200], 0));
    }
    ctx.fillStyle = g;
    ctx.fillRect(0,0,W,H);
    // Dawn and dusk warm the horizon while the sun is low.
    if (isSun && rise < 1) {
      const band = ctx.createLinearGradient(0,170,0,390);
      band.addColorStop(0, rgba([255,150,80],0));
      band.addColorStop(1, rgba([255,150,80],(1-rise)*.28*dim*Math.min(1,alt*4)));
      ctx.fillStyle = band;
      ctx.fillRect(0,170,W,220);
    }
  }
  if (flash) {
    ctx.fillStyle = rgba(night?[190,200,255]:[255,252,235], night?.12:.35);
    ctx.fillRect(0,0,W,H);
  }
  // Fade the light out before the canvas edge so it never shows a seam.
  ctx.globalCompositeOperation = 'destination-out';
  for (const [x0,y0,x1,y1] of [[0,0,0,70],[0,H,0,H-70],[0,0,90,0],[W,0,W-90,0]]) {
    const fade = ctx.createLinearGradient(x0,y0,x1,y1);
    fade.addColorStop(0,'#000');
    fade.addColorStop(1,'rgb(0 0 0 / 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0,0,W,H);
  }
  ctx.globalCompositeOperation = 'source-over';

  ctx.font = 'bold 10px "JetBrains Mono", monospace';
  for (let k=0;k<N;k++) {
    if (!chars[k]) continue;
    const x = k%cols, y = (k-x)/cols;
    let c = paint[k], a = alpha[k];
    if (!emits[k] && strength > .01) {
      const f = 1 - Math.hypot((x-bodyX)*.6, y-by)/reach;
      if (f > 0) {
        const lit = f*f*strength*.85;
        c = mix(c,glyphLight,lit);
        a = Math.min(1,a+lit*.35);
      }
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = rgba(c,1);
    ctx.fillText(chars[k],x*6,y*10+9);
  }
  ctx.globalAlpha = 1;

  // Keep the clickable sky button on the disk as it moves.
  const top = (by+.5)/rows*100+'%';
  if (sky.style.top !== top) sky.style.top = top;
}

// ---------- loop ----------
sky.style.left = (bodyX+.5)/cols*100+'%';
sky.style.width = (2*radius+1)/(cols*.6)*100+'%';

let raf = 0, last = -1, visible = true;
const running = () => visible && !document.hidden && !still.matches;
function frame(now) {
  raf = 0;
  if (!running()) return;
  const t = now/1000;
  const w = weather();
  const busy = alt < 1 || wet(w) || w.season !== 'summer' || w.kind === 'storm';
  if (last < 0 || t-last >= (busy ? .07 : .15)) {
    const dt = last < 0 ? 0 : Math.min(.1,t-last);
    alt = Math.min(1, alt + dt/2.4);
    last = t;
    draw(t);
  }
  raf = requestAnimationFrame(frame);
}
function refresh() {
  if (still.matches) alt = 1;
  canvas.width = Math.round(canvas.clientWidth*devicePixelRatio*1.5);
  canvas.height = Math.round(canvas.width/1.5);
  describe();
  draw(still.matches ? 0 : performance.now()/1000);
  if (!raf && running()) { last = -1; raf = requestAnimationFrame(frame) }
}

new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh() }).observe(canvas);
new ResizeObserver(refresh).observe(canvas);
new MutationObserver(refresh).observe(html, {attributes:true, attributeFilter:['data-theme']});
still.addEventListener('change', refresh);
document.addEventListener('visibilitychange', refresh);
refresh();
// Redraw once the web font arrives; the canvas can't swap fonts by itself.
document.fonts?.ready.then(refresh);
if (forced === 'live') sense().catch(() => { live.state = 'offline' }).finally(refresh);
})();
