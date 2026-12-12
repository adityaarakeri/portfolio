// The page is a dive. The waterline sits under the hero, where a small fleet
// rides the same weather as the bridge. Scrolling takes you down through the
// sunlight, twilight and midnight zones to the sea floor behind the footer.
// Everything is ASCII on one fixed canvas behind the content; over the text
// column it fades almost out so the page stays readable.
(() => {
const html = document.documentElement;
// Pages without the bridge (the skills catalog) borrow the sky the homepage saw this session.
if (!html.dataset.wx) try {
  const saved = JSON.parse(sessionStorage.getItem('bay-sky'));
  if (saved && saved.kind) Object.assign(html.dataset, {wx:saved.kind, season:saved.season, wind:saved.wind || 0});
} catch {}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.createElement('canvas');
canvas.className = 'ocean';
canvas.setAttribute('aria-hidden', 'true');
document.body.prepend(canvas);
const gauge = document.createElement('div');
gauge.className = 'depth';
gauge.setAttribute('aria-hidden', 'true');
document.body.append(gauge);
const ctx = canvas.getContext('2d');
const layer = document.createElement('canvas');
const lctx = layer.getContext('2d');

// ---------- helpers ----------
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const mix = (a,b,f) => [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f];
const mix3 = (a,b,c,f) => f < .5 ? mix(a,b,f*2) : mix(b,c,f*2-1);
const rgb = (c,a=1) => `rgb(${c[0]|0} ${c[1]|0} ${c[2]|0} / ${a})`;
const hash = (x,y) => Math.abs(Math.sin(x*38.17+y*521.71)*8327)%1;
const SWAP = {'/':'\\','\\':'/','<':'>','>':'<','(':')',')':'(','[':']',']':'[','{':'}','}':'{',"'":'`','`':"'"};
const mirror = art => art.map(l => [...l].reverse().map(c => SWAP[c] || c).join(''));

// ---------- the cast ----------
// '#' in boat art marks the inside of a hull: blank, but nothing shows through.
const FLEET = [
  {art:['     |>     ','     |\\     ','     |#\\    ','     |##\\   ','     |___\\  ',' ____|_____ ',' \\##o##o##/ '], x:.06, v:3.5},
  {art:['   |>   ','   |\\   ','   |#\\  ','\\__|__/ '], x:.3, v:-2.5, small:true},
  {art:['     _||_    ','  __|[]##|__ ','  \\_o__o___/ '], x:.52, v:5},
  {art:['       |>       ','    ___|___     ',' __/_[]_[]_\\___ ',' \\##o##o##o###/ '], x:.78, v:-3},
];
const FISH = {
  school: ['><>'],
  big: ["><((('>"],
  turtle: ['  ____  ', '_/____\\_>', ' "    " '],
  whale: ['        .--.____    ', '  ,-"""        `--.__', ' (  o              =)', "  `-.___________.--'\\|"],
  jelly: [' .--. ', '(    )', ' )()( ', ' ( )( '],
  sub: ['       _|_       ', '  ____/___\\_____ ', ' (_o__o__o__o___>'],
  squid: ['  /\\  ', ' (oo) ', ' |||| ', ' ){}( '],
  angler: ['      *  ', '     /   ', '  .-~-.  ', ' (o   <) ', "  `--'   "],
  eel: ['~~~~~~~~<:'],
};
// Depths in meters. Positive speed swims right.
const SEA = [
  {kind:'school', m:40,   v:9,  color:'gold', count:3},
  {kind:'turtle', m:110,  v:4,  color:'green'},
  {kind:'big',    m:170,  v:-6, color:'coral'},
  {kind:'whale',  m:300,  v:-3, color:'steel'},
  {kind:'jelly',  m:480,  v:1.5, color:'jelly', glow:1, bob:1},
  {kind:'sub',    m:750,  v:5,  color:'sub'},
  {kind:'squid',  m:1400, v:2,  color:'jelly', glow:1, bob:1},
  {kind:'angler', m:2400, v:-2, color:'deep', lure:1},
  {kind:'eel',    m:3300, v:4,  color:'deep'},
];
const DIVER = ['  \\/  ', '  ||  ', ' [##]=', '  (Q) '];

// ---------- geometry ----------
const MAX = 4000;          // meters at the sea floor
let W = 0, H = 0, dpr = 1, F = 12, cw = 7.2, ch = 13;
let surface = 400, floorY = 2000, colL = 0, colR = 0;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = layer.width = Math.round(W*dpr);
  canvas.height = layer.height = Math.round(H*dpr);
  F = clamp(W/105, 10, 13); cw = F*.6; ch = F*1.15;
  layout();
}
function layout() {
  const top = document.querySelector('.hero, .catalog');
  const main = document.querySelector('main').getBoundingClientRect();
  surface = top ? top.getBoundingClientRect().bottom + scrollY : 300;
  floorY = html.scrollHeight - 4*ch;
  colL = main.left; colR = main.right;
}
const depthAt = docY => clamp((docY - surface)/(floorY - surface), 0, 1);   // 0..1
const metersAt = d => MAX * d**1.6;                                       // more page for the shallows
const docOf = m => surface + (m/MAX)**(1/1.6)*(floorY - surface);
function zone(m) {
  if (m <= 0) return 'surface';
  if (m < 200) return 'sunlight zone · epipelagic';
  if (m < 1000) return 'twilight zone · mesopelagic';
  if (m < 3800) return 'midnight zone · bathypelagic';
  return 'abyssal plain';
}

// Glyphs over the text column fade to a whisper.
const FEATHER = 48, CENTER = .14;
function maskAt(x) {
  const inside = Math.min(x - (colL - FEATHER), (colR + FEATHER) - x);
  return inside <= 0 ? 1 : 1 - clamp(inside/(FEATHER*2), 0, 1)*(1 - CENTER);
}

// ---------- palette ----------
function palette(night, d) {
  const ink = night ? mix([150,180,215],[110,140,190],d) : mix3([28,62,104],[40,90,150],[175,210,240],d);
  return {
    ink,
    wave: night ? [127,166,216] : [63,116,176],
    hull: night ? [190,198,214] : [70,74,84],
    flag: night ? [255,122,107] : [192,39,27],
    lamp: [255,210,122],
    gold: night ? [220,190,110] : [214,150,30],
    teal: night ? [110,200,200] : [20,140,150],
    green: night ? [130,190,140] : [60,130,80],
    coral: night ? [255,150,130] : [220,90,60],
    steel: night ? [150,170,200] : mix([70,90,120],[170,195,225],d),
    jelly: night ? [220,160,255] : mix([180,90,200],[235,175,255],d),
    sub: night ? [230,200,90] : [200,160,20],
    glow: [120,255,225],
    deep: night ? [150,165,200] : [170,195,230],
    sand: night ? [120,115,100] : mix([160,140,100],[120,110,90],d),
    kelp: night ? [70,140,100] : [50,130,80],
    cable: night ? [150,160,180] : [150,165,190],
  };
}
function water(night, d) {
  return night
    ? [mix3([20,56,92],[6,26,56],[0,6,18],d), .3 + .55*d]
    : [mix3([150,205,235],[42,100,165],[8,24,62],d), .14 + .72*d**.8];
}

// ---------- drawing ----------
let solid = false;   // boats sit in the gap under the hero, so they skip the fade
function glyph(c, x, y, color, a) {
  const alpha = a * (solid ? 1 : maskAt(x + cw/2));
  if (alpha < .02 || y < -ch || y > H + ch || x < -cw || x > W) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillText(c, x, y);
}
function art(lines, x, y, color, a, colors) {
  const base = rgb(color);
  for (let r = 0; r < lines.length; r++) {
    const line = lines[r];
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === ' ' || c === '#') continue;
      glyph(c, x + i*cw, y + r*ch, colors && colors[c] ? colors[c] : base, a);
    }
  }
}
const width = lines => Math.max(...lines.map(l => l.length))*cw;
// Position on a looping swim path across the whole width.
const swim = (x0, v, t, w) => { const span = W + w*2; return ((x0*span + v*t) % span + span) % span - w };

function sky() {
  let {wx:kind, season, wind} = html.dataset;
  if (!kind) try { ({kind, season, wind} = JSON.parse(sessionStorage.getItem('bay-sky')) || {}) } catch {}
  const month = new Date().getMonth();
  season = season || ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][month];
  return {night: html.dataset.theme === 'dark', kind: kind || 'clear', season, wind: +wind || 0};
}

// Weather falls across the whole screen, behind the text and a little fainter over it.
const weatherMask = x => Math.max(.4, maskAt(x));
function weather(t, {night, kind, season, wind}) {
  const put = (c, x, y, color, a) => {
    if (y < -ch || y > H) return;
    ctx.globalAlpha = a*weatherMask(x); ctx.fillStyle = color; ctx.fillText(c, x, y);
  };
  const area = W*H/1e4;                                   // scale counts to the screen
  const wrapX = x => ((x % W) + W) % W;
  const slant = kind === 'storm' ? Math.sign(wind || 1)*Math.max(.45, Math.abs(wind)) : wind;

  if (kind === 'fog' || kind === 'cloudy') {
    // Haze, and slow bands of fog or cloud shadow rolling across.
    ctx.globalAlpha = 1;
    ctx.fillStyle = kind === 'fog' ? (night ? 'rgb(150 160 180 / .10)' : 'rgb(235 236 238 / .35)') : (night ? 'rgb(0 0 0 / .12)' : 'rgb(120 130 145 / .06)');
    ctx.fillRect(0,0,W,H);
    const bands = kind === 'fog' ? 5 : 3;
    for (let k = 0; k < bands; k++) {
      const y = ((k/bands)*H + t*(6 + k*2)) % (H + 200) - 100;
      const g = ctx.createLinearGradient(0, y - 90, 0, y + 90);
      const c = kind === 'fog' ? (night ? '170 180 200' : '255 255 255') : (night ? '0 0 0' : '110 120 135');
      const a = kind === 'fog' ? (night ? .12 : .45) : .07;
      g.addColorStop(0, `rgb(${c} / 0)`); g.addColorStop(.5, `rgb(${c} / ${a})`); g.addColorStop(1, `rgb(${c} / 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 90, W, 180);
    }
    if (kind === 'fog') {
      const fogInk = night ? 'rgb(170 178 196)' : 'rgb(150 155 165)';
      for (let i = 0; i < area*.5; i++) {
        const y = hash(i, 5)*H, x = wrapX(hash(i, 6)*W + t*(8 + hash(i, 7)*10));
        put(hash(i, 8) > .5 ? '~' : '-', x, y, fogInk, .35);
      }
    }
  }

  if (kind === 'rain' || kind === 'drizzle' || kind === 'storm') {
    const n = area*(kind === 'storm' ? .9 : kind === 'rain' ? .55 : .3);
    const speed = kind === 'drizzle' ? 90 : kind === 'storm' ? 300 : 220;
    const c = slant > .2 ? '/' : slant < -.2 ? '\\' : '|';
    const ink = night ? 'rgb(150 176 218)' : 'rgb(86 108 142)';
    for (let i = 0; i < n; i++) {
      const fall = H + 40;
      const y = (t*speed*(.75 + .5*hash(i, 3)) + hash(i, 5)*fall) % fall - 20;
      const x = wrapX(hash(i, 7)*W + y*slant);
      put(kind === 'drizzle' ? "'" : c, x, y, ink, (kind === 'drizzle' ? .28 : .35)*(.6 + .4*hash(i, 11)));
    }
  }

  const flakes = (n, fallSpeed, sway, glyphs, colors, tumble) => {
    for (let i = 0; i < n; i++) {
      const fall = H + 30;
      const y = (t*fallSpeed*(.7 + .6*hash(i, 13)) + hash(i, 17)*fall) % fall - 15;
      const x = wrapX(hash(i, 19)*W + Math.sin(t*1.1 + i*2.3)*sway + y*slant*.5 + (tumble ? t*14 : 0));
      put(glyphs[Math.floor(hash(i, 23)*glyphs.length)], x, y, colors[i % colors.length], .35 + .3*hash(i, 29));
    }
  };
  const wet = kind === 'rain' || kind === 'drizzle' || kind === 'storm';
  if (kind === 'snow') flakes(area*.4, 26, 14, '**.+', [night ? 'rgb(238 242 255)' : 'rgb(130 146 175)']);
  else if (!wet && kind !== 'fog') {
    if (season === 'autumn') flakes(area*.05, 22, 26, '&%*', ['rgb(206 104 34)', 'rgb(168 70 28)', 'rgb(222 150 40)'], true);
    if (season === 'spring') flakes(area*.06, 16, 28, "*o'", ['rgb(232 118 160)', 'rgb(242 160 190)', 'rgb(212 88 138)'], true);
    if (season === 'winter') flakes(area*.04, 20, 12, '*.', [night ? 'rgb(238 242 255)' : 'rgb(140 155 182)']);
  }

  // Lightning lights up the whole page, not just the bridge.
  if (kind === 'storm' && !reduced.matches && hash(Math.floor(t*4), 77) > .988) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = night ? 'rgb(190 200 255 / .06)' : 'rgb(255 252 235 / .18)';
    ctx.fillRect(0,0,W,H);
  }
  ctx.globalAlpha = 1;
}

function draw(t) {
  const conditions = sky();
  const {night, kind} = conditions;
  const sy = surface - scrollY;                       // the waterline on screen
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0,0,W,H);
  ctx.font = `${F}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'top';

  // Water, darkening with depth, fainter over the text column.
  if (sy < H) {
    const top = Math.max(0, sy);
    lctx.setTransform(dpr,0,0,dpr,0,0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0,0,W,H);
    const g = lctx.createLinearGradient(0, top, 0, H);
    for (let i = 0; i <= 6; i++) {
      const [c, a] = water(night, depthAt(scrollY + top + (H - top)*i/6));
      g.addColorStop(i/6, rgb(c, a));
    }
    lctx.fillStyle = g;
    lctx.fillRect(0, top, W, H - top);
    const m = lctx.createLinearGradient(0,0,W,0);
    const stops = [[0,1],[colL-FEATHER,1],[colL+FEATHER,CENTER],[colR-FEATHER,CENTER],[colR+FEATHER,1],[W,1]];
    for (const [x, a] of stops) m.addColorStop(clamp(x/W,0,1), `rgb(0 0 0 / ${a})`);
    lctx.globalCompositeOperation = 'destination-in';
    lctx.fillStyle = m;
    lctx.fillRect(0,0,W,H);
    ctx.drawImage(layer, 0, 0, W, H);
  }

  const dMid = depthAt(scrollY + H/2);
  const p = palette(night, dMid);

  // Sunbeams slant down through the shallows by day.
  if (!night && sy < H && kind !== 'storm') {
    const beams = rgb([255,250,220]);
    for (let y = Math.max(sy + ch*2, 0); y < Math.min(H, docOf(180) - scrollY); y += ch) {
      const fade = 1 - depthAt(scrollY + y)/.12;
      if (fade <= 0) break;
      for (let k = 0; k < 5; k++) {
        const x = ((k*0.21 + .04)*W + (y + scrollY - surface)*.45 + Math.sin(t*.15 + k)*10) % W;
        glyph('/', x, y, beams, .14*fade);
      }
    }
  }

  const cols = Math.ceil(W/cw);

  // Marine snow sinks slowly; below ~400 m a few lights breathe in the dark.
  const span = floorY - surface;
  for (let i = 0; i < 90; i++) {
    const docY = surface + ch*3 + ((hash(i, 2)*span + t*4) % span);
    const y = docY - scrollY;
    if (y < 0 || y > H) continue;
    const x = hash(i, 1)*W + Math.sin(t*.2 + i)*6;
    glyph('.', x, y, rgb(p.ink), .18 + .2*depthAt(docY));
  }
  for (let i = 0; i < 40; i++) {
    const docY = docOf(400 + hash(i, 4)*3400);
    const y = docY - scrollY;
    if (y < 0 || y > H) continue;
    const breathe = .5 + .5*Math.sin(t*.5 + i*2.4);
    glyph(hash(i, 6) > .7 ? '*' : '.', hash(i, 5)*W, y, rgb(p.glow), (night ? .6 : .45)*breathe);
  }

  // Sea life, each at its own depth.
  SEA.forEach((s, i) => {
    let lines = FISH[s.kind];
    const flip = s.v < 0;
    if (flip) lines = mirror(lines);
    const y0 = docOf(s.m) - scrollY + (s.bob ? Math.sin(t*1.2 + i)*ch*.6 : 0);
    if (y0 < -ch*8 || y0 > H + ch*2) return;
    const w = width(lines);
    const color = p[s.color] || p.ink;
    for (let k = 0; k < (s.count || 1); k++) {
      const x = swim(hash(i, 1) + k*.018, s.v, t, w) + (k%2)*cw*2;
      const y = y0 + (k ? (k%3 - 1)*ch*1.1 + Math.sin(t*2 + k)*2 : 0);
      const colors = {};
      if (s.lure) colors['*'] = rgb(p.lamp);
      if (s.kind === 'sub') { colors.o = rgb(p.lamp); colors['>'] = rgb(p.flag) }
      if (s.lure) {
        const lx = x + lines[0].indexOf('*')*cw + cw/2, ly = y + ch/2;
        const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, ch*3);
        g.addColorStop(0, rgb(p.lamp, .5)); g.addColorStop(1, rgb(p.lamp, 0));
        ctx.globalAlpha = maskAt(lx); ctx.fillStyle = g;
        ctx.fillRect(lx - ch*3, ly - ch*3, ch*6, ch*6);
      }
      art(lines, x, y, color, s.glow && night ? 1 : .9, colors);
    }
  });

  // The sea floor: sand, kelp, a wreck, a chest and the internet.
  const fy = floorY - scrollY;
  if (fy < H + ch) {
    const sand = rgb(p.sand), kelp = rgb(p.kelp), cable = rgb(p.cable);
    for (let c = 0; c < cols; c++) {
      for (let r = 1; r < 4; r++) {
        const n = hash(c, r + 40);
        glyph('_.,~-:;'[Math.floor(n*7)], c*cw, fy + r*ch, sand, .45 + .35*n);
      }
      glyph('=', c*cw, fy, cable, .55);
    }
    // Packets on the undersea fiber, both ways.
    for (let k = 0; k < 2; k++) {
      const right = k === 0, span = W + 40;
      const x = right ? (t*30) % span - 20 : span - (t*24 + span/2) % span - 20;
      glyph(right ? '>' : '<', x, fy, rgb(p.glow), .7);
    }
    art(['[ undersea fiber · 400 Gb/s ]'], Math.max(8, colL - 30*cw), fy - ch*1.1, p.cable, .8);
    for (const [fx, hgt] of [[.02,7],[.045,5],[.07,8],[.93,6],[.955,9],[.98,5],[.4,4],[.62,5]]) {
      for (let r = 0; r < hgt; r++) {
        const sway = Math.sin(t*.5 + r*.5 + fx*20)*cw*.6*(r/hgt);
        glyph(r % 2 ? ')' : '(', fx*W + sway, fy - (r+1)*ch, kelp, .7);
      }
    }
    const wreck = ['       |\\      ', '       | \\     ', '   ____|__\\_   ', '   \\ o    o /\\ ', '    \\______/ /'];
    art(wreck, W - width(wreck) - Math.max(8, (W - colR)*.2), fy - ch*5, p.hull, .75);
    art([' ____ ', '[_$$_]'], Math.max(4, colL*.25), fy - ch*2, p.gold, .9);
  }

  // The waterline and the fleet riding it.
  if (sy > -ch*2 && sy < H + ch*8) {
    const chop = kind === 'storm' ? '^~^^~^~~^~^^~^' : kind === 'rain' || kind === 'drizzle' ? '~.~~ ~.~ ~~.~ ' : kind === 'fog' ? '- ~ - ~ - ~ - ' : '~  ~~  ~ ~~   ';
    const shift = Math.floor(t*1.2);
    for (let c = 0; c < cols; c++) glyph(chop[(c + shift) % chop.length], c*cw, sy - ch*.4, rgb(p.wave), .9);
    const rock = kind === 'storm' ? 3.5 : kind === 'rain' ? 2.2 : 1.2;
    const fleet = W < 700 ? FLEET.filter(b => b.small).concat(FLEET[2]) : FLEET;
    fleet.forEach((b, i) => {
      let lines = b.v < 0 ? mirror(b.art) : b.art;
      if (night) lines = lines.map((l, r) => r === 0 ? l.replace(/\|>|<\|/, m => m === '|>' ? '*>' : '<*').replace(/[<>]/, ' ') : l);
      const w = width(lines);
      const x = swim(b.x, b.v, t, w);
      const y = sy - ch*(lines.length - .2) + Math.sin(t*.8 + i*1.7)*rock;
      const colors = {'>': rgb(p.flag), '<': rgb(p.flag), '*': rgb(p.lamp), o: night ? rgb(p.lamp) : rgb(p.hull)};
      solid = true;
      art(lines, x, y, p.hull, 1, colors);
      solid = false;
    });
  }

  // The diver keeps pace with your reading in the right margin.
  const range = html.scrollHeight - H;
  const progress = range > 0 ? clamp(scrollY/range, 0, 1) : 0;
  const margin = W - colR;
  if (margin > 70) {
    const dx = colR + (margin - width(DIVER))/2 + Math.sin(t*.35)*cw*.6;
    const dy = 60 + progress*(H - 160);
    if (dy > sy + ch) {
      art(DIVER, dx, dy, p.ink, .95, {Q: rgb(p.lamp), '=': rgb(p.ink)});
      for (let k = 0; k < 2; k++) {
        const rise = ((t*.45 + k*.5) % 1);
        glyph(k ? 'o' : '.', dx + cw*(2 + Math.sin(t*1.2 + k)*.6), dy - rise*ch*5, rgb(p.ink), .5*(1 - rise));
      }
    }
  }

  // A depth ruler down the left margin, with labels at the zone edges.
  if (colL > 110) {
    const tick = rgb(p.ink);
    for (let m = 0; m <= MAX; m += 100) {
      const y = docOf(m) - scrollY;
      if (y < 0 || y > H) continue;
      const major = m % 1000 === 0 || m === 200;
      glyph(major ? '+--' : '-', 10, y - ch/2, tick, major ? .8 : .45);
      if (major) art([m.toLocaleString() + ' m'], 10 + cw*4, y - ch/2, p.ink, .7);
    }
  }

  weather(t, conditions);

  // The depth gauge.
  // It reads a point that slides from the top of the screen to the bottom as you scroll,
  // so the last screen reads the sea floor.
  const metersNow = Math.round(metersAt(depthAt(scrollY + H*progress)));
  const atm = (1 + metersNow/10).toFixed(metersNow < 100 ? 1 : 0);
  const text = `▾ ${metersNow.toLocaleString()} m  ${atm} atm\n${zone(metersNow)}`;
  if (gauge.textContent !== text) gauge.textContent = text;
  gauge.classList.toggle('side', colL > 150);
}

// ---------- loop ----------
let raf = 0, last = -1, start = performance.now();
const moving = () => !reduced.matches && !document.hidden;
function frame(now) {
  raf = 0;
  const t = reduced.matches ? 0 : (now - start)/1000;
  if (last < 0 || now - last > 33 || !moving()) { last = now; draw(t) }
  if (moving()) raf = requestAnimationFrame(frame);
}
function kick() { if (!raf) raf = requestAnimationFrame(frame) }
addEventListener('scroll', kick, {passive:true});
addEventListener('resize', () => { resize(); kick() });
reduced.addEventListener('change', kick);
document.addEventListener('visibilitychange', kick);
new ResizeObserver(() => { layout(); kick() }).observe(document.body);
new MutationObserver(kick).observe(html, {attributes:true, attributeFilter:['data-theme','data-wx']});
document.fonts?.ready.then(() => { layout(); kick() });
resize();
kick();
})();
