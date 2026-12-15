// The water below the hero. Scrolling drives the camera independently of the shared clock.
(() => {
  const root = document.documentElement;
  const letters = root.classList.contains('ascii');
  const firstSection = document.querySelector('main > section');
  const water = document.createElement('div');
  water.className = 'dive';
  water.setAttribute('aria-hidden','true');
  document.body.prepend(water);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let top, height, frame, timer, render, resize, loading = false;

  // Match the falloff of the shafts in the water shader. Depth is measured
  // from the waterline, so a link keeps its color as it moves up the screen.
  const falloff = 830;
  function measureLight() {
    const surface = top - scrollY + 14;
    const links = document.querySelectorAll('section a, section summary, section button, footer a, footer button');
    const light = Array.from(links, link => {
      const box = link.getBoundingClientRect();
      const depth = Math.max(0, box.top + box.height / 2 - surface);
      return Math.exp(-depth / falloff);
    });
    links.forEach((link,i) => link.style.setProperty('--sunlight',light[i].toFixed(3)));
  }

  // The wake stays where it was made in the document, even during a scroll.
  const wake = document.createElement('canvas');
  wake.className = 'wake';
  wake.setAttribute('aria-hidden','true');
  document.body.append(wake);
  const brush = wake.getContext('2d');
  const trail = [];
  let wakeFrame = 0, previous = null;
  let splashX = 0, splashAt = -Infinity, lastRing = -Infinity;
  const surfaceTime = () => (performance.now()-splashAt)/1000;

  function disturb(x,y) {
    const now = performance.now();
    const dx = previous ? x-previous.x : 0;
    const dy = previous ? y-previous.y : 0;
    const distance = Math.hypot(dx,dy);
    if (previous && distance < 5 && now-previous.at < 100) return;
    const depth = y-top-14;
    if (Math.abs(depth)<24 || (previous && (previous.y-top-14)*depth<0)) {
      splashX = x;
      splashAt = now;
    }
    const angle = Math.atan2(dy,dx);
    const ring = depth>=0 && now-lastRing>340;
    if (ring) lastRing=now;
    trail.push({x,y,at:now,angle,wet:depth>=0,ring});
    if (trail.length>32) trail.shift();
    previous = {x,y,at:now};
    if (!wakeFrame) wakeFrame=requestAnimationFrame(paintWake);
  }

  function paintWake(now) {
    wakeFrame=0;
    const ratio=Math.min(1.5,devicePixelRatio);
    const w=Math.round(innerWidth*ratio), h=Math.round(innerHeight*ratio);
    if (wake.width!==w || wake.height!==h) {
      wake.width=w;
      wake.height=h;
      brush.setTransform(ratio,0,0,ratio,0,0);
    }
    brush.clearRect(0,0,innerWidth,innerHeight);
    const night=root.dataset.theme==='dark';
    while (trail.length && now-trail[0].at>=1300) trail.shift();
    for (const point of trail) {
      const age=Math.max(0,(now-point.at)/1300);
      const y=point.y-scrollY;
      if (y < -150 || y > innerHeight+150) continue;
      const {x,angle,wet}=point;
      const fade=.4*(1-age)**2;
      if (wet) {
        const light=Math.exp(-Math.max(0,point.y-top)/falloff);
        const radius=6+94*age;
        const color=night ? '#a9efff' : '#387f90';
        // Small overlapping eddies spread away from the direction of travel.
        brush.globalAlpha=fade*(.045+.035*light);
        for (const side of [-1,1]) {
          const u=x-side*Math.sin(angle)*radius*.72;
          const v=y+side*Math.cos(angle)*radius*.72;
          const size=18+radius*.32;
          const swirl=brush.createRadialGradient(u,v,0,u,v,size);
          swirl.addColorStop(0,color);
          swirl.addColorStop(1,'transparent');
          brush.fillStyle=swirl;
          brush.fillRect(u-size,v-size,size*2,size*2);
        }
        if (point.ring) {
          brush.globalAlpha=fade*(.13+.17*light);
          brush.strokeStyle=color;
          brush.lineWidth=1.3-age*.6;
          brush.beginPath();
          brush.ellipse(x,y,radius,radius*.68,0,0,2*Math.PI);
          brush.stroke();
        }
      } else {
        // Push soft banks of mist out to either side of the clear path.
        const drift=15+70*age;
        for (const side of [-1,1]) {
          const u=x-side*Math.sin(angle)*drift+age*18;
          const v=y+side*Math.cos(angle)*drift-age*12;
          const size=40+age*60+10*Math.sin(x*.064+y*.03);
          const fog=brush.createRadialGradient(u,v,0,u,v,size);
          fog.addColorStop(0,night?'#c2d4ee':'#849ca7');
          fog.addColorStop(1,'transparent');
          brush.globalAlpha=.044*fade;
          brush.fillStyle=fog;
          brush.fillRect(u-size,v-size,size*2,size*2);
        }
      }
    }
    if (trail.length) wakeFrame=requestAnimationFrame(paintWake);
  }

  // One viewport-fixed light crosses links and gaps without moving with the rows.
  const beam = document.createElement('div');
  beam.className = 'ocean-light';
  water.append(beam);
  let pointerX = 0, pointerY = null;
  function shadeBeam() {
    if (pointerY === null) return;
    const depth = pointerY + scrollY - top - 14;
    const fade = Math.max(0, Math.min(1, depth / 100));
    beam.style.setProperty('--immersion', .4*fade);
    beam.style.setProperty('--sunlight', Math.exp(-Math.max(0,depth) / falloff));
  }
  function hideBeam() {
    pointerY = null;
    previous = null;
    if (motion.matches) {
      trail.length=0;
      splashAt=-Infinity;
      brush.clearRect(0,0,wake.width,wake.height);
    }
    beam.style.setProperty('--immersion', 0);
  }
  document.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    disturb(event.clientX,event.pageY);
    beam.style.transform = `translate3d(${event.clientX}px,${pointerY}px,0)`;
    shadeBeam();
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', hideBeam);
  window.addEventListener('blur', hideBeam);
  motion.addEventListener('change', hideBeam);
  addEventListener('scroll', shadeBeam, {passive:true});

  function measure() {
    top = firstSection.offsetTop - 36;
    height = document.body.offsetHeight - top;
    water.style.top = top + 'px';
    water.style.height = height + 'px';
    measureLight();
    shadeBeam();
    resize?.();
    update();
  }

  function update() {
    clearTimeout(timer);
    if ((!letters && motion.matches) || document.hidden || top > innerHeight + scrollY) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    if (!loading) {
      loading = true;
      const canvas = document.createElement('canvas');
      if (letters) {
        setupAscii(canvas);
        return;
      }
      const context = canvas.getContext('webgl2',{alpha:true, antialias:true});
      if (!context) return;
      // Without the library, the CSS gradient stands in for the water.
      tide.three().then(() => setup(canvas, context), () => {});
    }
    if (!render || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      render(Math.max(0,scrollY-top),tide.time());
      // Scroll events can request an earlier frame. Cap idle swimming around 24 fps.
      if (tide.running()) timer = setTimeout(update, letters ? 65 : 40);
    });
  }

  function mount(canvas) {
    // The painted water is opaque, so it goes below the pool of light that follows the cursor.
    if (letters) water.append(canvas);
    else water.prepend(canvas);
    tide.showControl();
    measureLight();   // The new button takes the color of its depth too.
    resize();
    update();
  }

  // ASCII uses the same water depth and clock, without loading WebGL.
  function setupAscii(canvas) {
    const ctx = canvas.getContext('2d');
    let width, margin;
    resize = () => {
      width = water.clientWidth;
      margin = firstSection.getBoundingClientRect().left;
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(innerHeight * ratio);
      ctx.scale(ratio, ratio);
      ctx.textAlign = 'center';
    };
    render = (offset,time) => {
      const night = root.dataset.theme === 'dark';
      ctx.clearRect(0,0,width,innerHeight);
      ctx.fillStyle = night ? '#97d6da' : '#235f70';
      if (offset < 30) {
        ctx.font = '13px "JetBrains Mono", monospace';
        for (let x=0; x<width; x+=16) {
          const age = surfaceTime();
          const front = Math.abs(x-splashX)-age*100;
          const crest = age<1.5 ? Math.cos(front*.07)*Math.exp(-Math.abs(front)/60)*(1-age/1.5) : 0;
          const wave = Math.sin(x*.033 + time*.45) + .65*crest;
          ctx.globalAlpha = (night ? .24 : .64) + .12*Math.min(1,Math.max(-1,wave));
          ctx.fillText(x%64 ? '~' : '~~',x,18-offset+wave*3);
        }
      }

      // Keep every character inside the gutters, even on narrow screens.
      const small = margin < 52;
      const font = small ? Math.min(10,margin/2.1) : 13;
      ctx.font = '500 ' + font + 'px "JetBrains Mono", monospace';
      const inset = ctx.measureText(small ? '><>' : '><((o>').width/2 + 1;
      const travel = Math.max(0,Math.min(margin/2-inset,72));
      for (let school=0; school<3; school++) {
        const right = school%2===1;
        const center = right ? width-margin/2 : margin/2;
        const depth = 145 + school*(height-315)/2;
        const y = depth-offset;
        if (y < -80 || y > innerHeight+80) continue;
        const angle = time*(.28+school*.024)+school*2;
        for (let i=0; i<(small ? 1 : 2); i++) {
          const phase = angle+i*1.25;
          const facingRight = Math.cos(phase)>0;
          const fish = small ? (facingRight ? '><>' : '<><')
            : (facingRight ? '><((o>' : '<o))><');
          const x = center + travel*Math.sin(phase);
          const bob = 9*Math.sin(angle*2+i*.45) + 3*Math.sin(time*1.5+i);
          ctx.globalAlpha = (.29+.28*Math.abs(Math.cos(phase)))*(1-i*.15);
          ctx.fillText(fish,x,y+i*26+bob);
        }
      }
    };
    mount(canvas);
  }

  // The animals, painted once like the print above: flat color, a little shading, some grain.
  // Every one faces right. Jellyfish and kelp lie on their sides and are stood up later.
  const cells = {
    anchovy:[0,0,384,120], senorita:[0,128,384,120], garibaldi:[392,0,384,256], sheephead:[784,0,448,256],
    rockfish:[1240,0,400,256], shark:[0,264,1024,300], ray:[1032,264,560,400], jelly:[1600,264,440,260],
    kelp:[0,680,1024,200]
  };
  function paintAnimals() {
    const sheet = document.createElement('canvas');
    sheet.width = 2048;
    sheet.height = 1024;
    const c = sheet.getContext('2d');
    let seed = 91;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    const fill = (path,color) => { c.fillStyle=color; c.fill(new Path2D(path)) };
    const stroke = (path,color,width) => { c.strokeStyle=color; c.lineWidth=width; c.stroke(new Path2D(path)) };
    function dot(x,y,r,color,squash=1) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x,y,r,r*squash,0,0,2*Math.PI);
      c.fill();
    }
    function shade(top,bottom,...colors) {
      const g = c.createLinearGradient(0,top,0,bottom);
      colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    function cell(name,draw) {
      const [x,y,w,h] = cells[name];
      c.save();
      c.translate(x,y);
      c.beginPath();
      c.rect(0,0,w,h);
      c.clip();
      c.lineCap = c.lineJoin = 'round';
      draw(w,h);
      // Print grain, only where there is already paint.
      c.globalCompositeOperation = 'source-atop';
      for (let i=0;i<w*h/26;i++) {
        c.fillStyle = random()>.5 ? '#ffffff30' : '#0b1c2a26';
        c.fillRect(random()*w,random()*h,1.8,1.8);
      }
      c.restore();
    }
    // A body from nose to tail root, deepest a third of the way back.
    function trunk(nose,root,y,up,down,neck) {
      const l = nose-root, x = k => nose-l*k;
      return `M${nose} ${y} C${x(.05)} ${y-up*.72} ${x(.2)} ${y-up} ${x(.4)} ${y-up}
        C${x(.68)} ${y-up} ${x(.84)} ${y-neck} ${root} ${y-neck} L${root} ${y+neck}
        C${x(.84)} ${y+neck} ${x(.68)} ${y+down} ${x(.4)} ${y+down}
        C${x(.2)} ${y+down} ${x(.05)} ${y+down*.7} ${nose} ${y}Z`;
    }
    function inside(path,draw) {
      c.save();
      c.clip(new Path2D(path));
      draw();
      c.restore();
    }
    function eye(x,y,r,ring) {
      dot(x,y,r,ring);
      dot(x+r*.08,y,r*.6,'#14181c');
      dot(x+r*.28,y-r*.25,r*.2,'#fff');
    }
    // Rows of scales, as small open arcs.
    function scales(x0,x1,y0,y1,step,color) {
      c.strokeStyle = color;
      c.lineWidth = 1.6;
      for (let y=y0,row=0;y<y1;y+=step*.62,row++) for (let x=x0+(row%2)*step/2;x<x1;x+=step) {
        c.beginPath();
        c.arc(x,y,step*.5,-1.1,1.1);
        c.stroke();
      }
    }
    function rays(lines,color,width=1.8) { for (const path of lines) stroke(path,color,width) }

    cell('anchovy',() => {
      const body = trunk(366,82,60,27,27,7);
      fill('M90 60 C62 50 40 26 14 14 C26 38 32 50 38 60 C32 70 26 84 14 106 C40 94 62 70 90 60Z','#4d7f9d');
      fill('M232 36 C214 12 194 8 182 10 C184 22 182 30 176 38Z','#4d7f9d');
      fill('M196 84 C182 100 168 104 158 102 C162 94 160 88 156 80Z','#7fa9bd');
      fill(body,shade(33,88,'#1f5878','#2f7898','#dff0f1','#f8fbf6','#b9d5dc'));
      inside(body,() => {
        stroke('M84 54 C170 46 250 46 330 52','#f3fbf8',5);
        stroke('M318 30 C306 46 306 72 320 92','#2c6180',2.5);
        for (let x=110;x<300;x+=17) stroke(`M${x} 64 q8 8 0 17`,'#9dc0ca',1.6);
      });
      stroke('M363 64 L344 69','#2c6180',2.2);
      eye(338,54,9,'#f6f2d8');
    });

    cell('senorita',() => {
      const body = trunk(366,84,60,25,24,11);
      fill('M96 60 C70 48 46 26 20 24 C26 48 26 72 20 96 C46 94 70 72 96 60Z','#e79a2c');
      fill('M34 30 C28 48 28 72 34 90 L20 96 C26 72 26 48 20 24Z','#3d342c');
      fill('M290 38 C250 14 160 18 112 42 L118 56 L290 46Z','#e08d25');
      fill('M214 80 C190 100 140 98 112 76Z','#e08d25');
      rays([0,1,2,3,4,5,6,7].map(i => `M${270-i*20} 40 l-8 -13`),'#b4641a');
      fill(body,shade(34,86,'#dd7d1f','#f6b23f','#fbd678','#fdeeb8'));
      inside(body,() => scales(116,296,36,84,15,'#c8761f80'));
      stroke('M312 40 C300 54 302 70 314 80','#b4641a',2.4);
      fill('M290 62 C270 58 252 66 242 80 C262 84 282 78 290 62Z','#f4a93a');
      stroke('M363 64 L348 68','#8e4c14',2.2);
      eye(336,53,8.5,'#fff3c9');
    });

    cell('garibaldi',() => {
      const body = trunk(356,96,128,82,78,20), fin = '#d94f20';
      fill('M108 128 C86 110 70 62 34 46 C8 42 10 82 26 104 C34 116 38 122 46 128 C38 134 34 142 26 154 C10 176 10 214 34 210 C70 194 86 146 108 128Z',fin);
      fill('M292 66 C262 22 186 16 148 26 C112 24 92 38 96 62 C104 84 122 98 140 104Z',fin);
      fill('M222 198 C206 236 158 246 126 230 C104 216 114 178 136 154Z',fin);
      fill('M276 190 C276 222 258 240 242 244 C236 224 238 204 246 190Z',fin);
      rays([[270,46],[248,36],[224,31],[200,29],[176,30],[152,34],[128,40]].map(([x,y]) => `M${x} ${y} L${x-2} 74`),'#a93512');
      rays(['M30 62 L84 112','M22 84 L80 120','M30 194 L84 144','M22 172 L80 136','M190 236 L188 196','M162 236 L168 190','M136 226 L150 178'],'#a93512');
      fill(body,shade(46,206,'#e2561f','#f4762f','#fb9748','#fdb56c'));
      inside(body,() => {
        scales(118,272,62,204,22,'#c8451870');
        c.fillStyle = '#ffd08a38';
        c.beginPath();
        c.ellipse(250,160,90,40,-.15,0,7);
        c.fill();
      });
      stroke('M288 76 C268 104 268 150 290 180','#b83c14',3.4);
      fill('M262 132 C232 120 204 134 194 160 C220 176 252 166 262 132Z','#e65a22');
      rays(['M254 136 L206 158','M256 142 L222 166','M248 132 L210 146'],'#b83c14');
      stroke('M353 136 Q342 139 334 146','#9c300f',3.2);
      eye(312,106,12,'#fff4d4');
    });

    cell('sheephead',() => {
      // Black head and tail, a red middle and a pale chin.
      const body = trunk(424,104,130,80,74,25);
      fill('M124 130 C96 112 68 74 30 66 C38 106 38 154 30 196 C68 188 96 148 124 130Z','#2a2630');
      rays(['M42 84 L104 120','M42 108 L100 126','M42 152 L100 134','M42 176 L104 142'],'#584f60');
      fill('M336 60 C300 22 200 20 130 58 C112 68 116 88 132 98 L320 80Z','#4b2630');
      fill('M250 196 C230 234 168 236 132 206 C124 190 130 172 146 160Z','#2f2831');
      fill('M318 188 C318 220 298 240 278 240 C272 220 276 200 286 188Z','#4b2630');
      rays([0,1,2,3,4,5,6,7].map(i => `M${312-i*22} ${46+(i>5?(i-5)*6:0)} l-6 26`),'#8a4450');
      fill(body,shade(50,206,'#b8382b','#dc5a41','#ee8a68'));
      inside(body,() => {
        scales(190,312,58,210,23,'#8f241c70');
        fill('M452 0 L326 0 C296 70 300 190 330 256 L452 256Z','#2b2832');
        fill('M0 0 L196 0 C160 80 164 180 196 256 L0 256Z','#2b2832');
        fill('M452 148 C410 140 366 160 344 220 L452 256Z','#f4e7d3');
      });
      fill('M300 134 C268 122 238 138 228 166 C256 182 290 170 300 134Z','#c8462f');
      rays(['M292 138 L240 164','M294 146 L256 172','M284 134 L244 150'],'#7e211a');
      stroke('M421 139 Q410 141 400 149','#15131a',3.4);
      eye(378,104,12,'#e8563d');
    });

    cell('rockfish',() => {
      const body = trunk(374,96,130,72,70,20), fin = '#27577c';
      fill('M112 130 C88 114 62 80 28 76 C38 108 38 152 28 186 C62 180 88 146 112 130Z',fin);
      fill('M304 68 L292 30 L276 52 L262 22 L246 46 L230 18 L214 44 L198 22 L186 48 C158 30 124 44 112 74 L130 102Z',fin);
      fill('M220 192 C206 226 154 230 126 204 C120 186 130 166 146 156Z',fin);
      fill('M286 190 C288 216 270 234 252 236 C246 216 250 202 258 190Z',fin);
      rays(['M40 92 L96 124','M40 168 L96 136','M172 46 L176 78','M150 46 L156 84','M196 222 L192 190','M164 218 L170 184'],'#143c5c');
      fill(body,shade(56,204,'#2b638c','#4b8eb4','#8fc3d3','#dcebe4'));
      inside(body,() => {
        for (const [x,w] of [[268,30],[206,26],[150,22]]) fill(`M${x} 40 C${x-14} 90 ${x-10} 130 ${x-2} 166 L${x-w} 160 C${x-w-12} 120 ${x-w-10} 90 ${x-w+4} 40Z`,'#1d4b6e8c');
        for (let i=0;i<70;i++) dot(120+random()*190,70+random()*110,1.5+random()*2,'#e9f6f055');
      });
      stroke('M304 82 C286 106 286 152 306 180','#1c4b6d',3.2);
      fill('M282 138 C252 126 226 142 218 168 C244 182 274 170 282 138Z','#3c7da3');
      rays(['M274 142 L230 166','M276 150 L244 172'],'#1c4b6d');
      stroke('M371 139 Q358 142 348 150','#153c5a',3.2);
      eye(328,108,13,'#f5d98a');
    });

    cell('shark',() => {
      const fin = '#7d7a6c';
      const body = 'M1000 152 C972 122 900 100 800 98 C640 92 470 112 320 134 C250 142 190 144 140 142 L140 162 C200 172 260 178 330 182 C480 202 660 210 800 196 C900 188 972 176 1000 152Z';
      // A long upper tail lobe, two rounded dorsal fins and broad pectorals.
      fill('M170 142 C110 124 66 76 14 50 C22 88 46 122 76 146 C62 164 62 184 70 204 C104 196 138 178 176 164Z',fin);
      fill('M690 106 C668 60 626 30 586 24 C592 58 586 88 566 114Z',fin);
      fill('M430 124 C410 88 378 68 344 64 C350 90 344 112 328 136Z',fin);
      fill('M350 180 C330 208 304 220 278 220 C284 204 282 190 276 174Z',fin);
      fill('M520 196 C500 224 472 238 442 240 C450 222 448 206 440 192Z',fin);
      fill(body,shade(94,206,'#8b8573','#b3aa92','#cfc6ab','#f2ead6','#f7f1e2'));
      inside(body,() => {
        // Dark saddles with smaller spots between them.
        for (let i=0;i<11;i++) {
          const x = 856-i*66, y = 108+i*3.6, s = 1-i*.035;
          dot(x,y,27*s,'#3b3a36',.58);
          dot(x,y-2,15*s,'#6d685a',.5);
          dot(x-33,y+29,10*s,'#3b3a36',.8);
          dot(x-6,y+42,6*s,'#4a4842',.9);
        }
      });
      fill('M812 172 C790 214 744 254 688 272 C694 232 704 200 728 176Z','#6d6a5f');
      rays(['M794 186 L712 254','M776 184 L706 236'],'#4f4d45',2.4);
      rays([0,1,2,3,4].map(i => `M${856-i*15} 138 q-9 14 0 30`),'#5c584c',3);
      stroke('M972 170 Q950 174 930 184','#57534a',3);
      eye(926,134,9,'#e6d9a8');
    });

    cell('ray',() => {
      // A bat ray from above: pointed wings, a blunt head and a whip of a tail.
      stroke('M214 200 C150 196 90 214 14 188','#4d3f3a',6);
      const body = 'M520 200 C520 180 498 168 470 166 C440 128 400 62 318 12 C312 70 268 130 204 178 C196 190 196 210 204 222 C268 270 312 330 318 388 C400 338 440 272 470 234 C498 232 520 220 520 200Z';
      fill('M226 184 C200 168 182 166 170 172 C180 186 180 214 170 228 C182 234 200 232 226 216Z','#5b4a42');
      fill(body,shade(12,388,'#7a6253','#a48670','#7c6455','#a48670','#7a6253'));
      inside(body,() => {
        c.fillStyle = '#4d3d3666';
        c.beginPath();
        c.ellipse(350,200,150,34,0,0,7);
        c.fill();
        for (const s of [-1,1]) {
          for (let i=0;i<8;i++) stroke(`M${438-i*18} ${200+s*36} Q${400-i*15} ${200+s*94} ${332-i*4} ${200+s*(176-i*13)}`,'#4d3d3638',3);
          stroke(`M470 ${200+s*34} C440 ${200+s*72} 400 ${200+s*138} 318 ${200+s*188}`,'#d9bd9c',5);
        }
        for (let i=0;i<60;i++) dot(230+random()*220,130+random()*140,1.5+random()*2.5,'#f0dcc040');
      });
      for (const s of [-1,1]) {
        dot(486,200+s*27,9,'#4d3d36');
        dot(488,200+s*28,4.5,'#f2dfae');
      }
    });

    cell('jelly',(w,h) => {
      // A sea nettle with its bell to the right.
      const m = h/2;
      for (let i=0;i<9;i++) {
        const y = m+(i-4)*21;
        stroke(`M310 ${y} C250 ${y+16*(i%2?1:-1)} 180 ${y-14*(i%2?1:-1)} ${40+(i*37)%70} ${m+(i-4)*25}`,'#c8502ea6',3);
      }
      for (const [dy,k] of [[-26,1],[0,-1],[26,1]]) {
        let frill = `M318 ${m+dy-9}`;
        for (let x=300;x>100;x-=20) frill += ` q-10 ${-13*k} -20 ${dy*.02}`;
        frill += ` L96 ${m+dy*1.1}`;
        for (let x=100;x<300;x+=20) frill += ` q10 ${13*k} 20 ${-dy*.02}`;
        fill(frill+'Z','#ffe3bfd0');
      }
      const bell = `M300 ${m-100} C380 ${m-112} 428 ${m-54} 428 ${m} C428 ${m+54} 380 ${m+112} 300 ${m+100} C312 ${m+80} 296 ${m+64} 308 ${m+50} C298 ${m+32} 310 ${m+16} 300 ${m} C310 ${m-16} 298 ${m-32} 308 ${m-50} C296 ${m-64} 312 ${m-80} 300 ${m-100}Z`;
      const g = c.createRadialGradient(350,m,10,340,m,110);
      g.addColorStop(0,'#ffd9a0f0');
      g.addColorStop(.6,'#f6a35ff0');
      g.addColorStop(1,'#dd6436f5');
      fill(bell,g);
      inside(bell,() => {
        for (let i=-4;i<=4;i++) stroke(`M424 ${m} Q370 ${m+i*22} 300 ${m+i*26}`,'#b8442680',3);
        stroke(`M392 ${m-58} C410 ${m-36} 414 ${m-16} 414 ${m}`,'#fff4dcb0',6);
      });
    });

    cell('kelp',(w,h) => {
      const m = h/2, y = x => m+7*Math.sin(x*.012);
      let stem = `M0 ${y(0)}`;
      for (let x=10;x<=960;x+=10) stem += ` L${x} ${y(x)}`;
      for (let x=40,i=0;x<960;x+=44,i++) {
        const s = i%2 ? 1 : -1, l = (1-x/1250)*(.82+random()*.3), v = y(x);
        const leaf = `M${x} ${v} q${20*l} ${s*14*l} ${30*l} ${s*20*l} q${46*l} ${s*8*l} ${96*l} ${s*64*l} q${-66*l} ${s*4*l} ${-100*l} ${-s*42*l}Z`;
        fill(leaf,i%3 ? '#5d7c34' : '#7d8f38');
        stroke(`M${x+30*l} ${v+s*20*l} q${36*l} ${s*14*l} ${80*l} ${s*52*l}`,'#b9b95b90',2);
        dot(x+16*l,v+s*10*l,7*l,'#a8a548',.8);
      }
      stroke(stem,'#4d6429',7);
      stroke(stem,'#a3a64c',2);
    });
    return sheet;
  }

  // A small map of where the words are. Animals fade as they swim behind them.
  const grain = 6;
  function paintWords() {
    const map = document.createElement('canvas');
    map.width = Math.ceil(water.clientWidth/grain);
    map.height = Math.ceil(height/grain);
    const c = map.getContext('2d');
    c.fillRect(0,0,map.width,map.height);
    const boxes = [], range = document.createRange(), up = top-scrollY;
    const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for (let node; node=walker.nextNode();) {
      if (!node.data.trim() || !node.parentElement.closest('section,footer')) continue;
      range.selectNodeContents(node);
      boxes.push(...range.getClientRects());
    }
    for (const mark of document.querySelectorAll('section svg, footer svg')) boxes.push(mark.getBoundingClientRect());
    // Widest and darkest first, so the edges come out soft.
    for (let step=0;step<=7;step++) {
      const value = Math.round(255*step/7), spread = 40-step*4.6;
      c.fillStyle = `rgb(${value} ${value} ${value})`;
      for (const box of boxes) {
        if (!box.width) continue;
        c.fillRect((box.left-spread)/grain,(box.top-up-spread*.6)/grain,
          (box.width+2*spread)/grain,(box.height+1.2*spread)/grain);
      }
    }
    return map;
  }

  // Who swims where. Lengths are in CSS pixels and depths run from the top of the water.
  function stock(w,total,left,right) {
    let seed = 763;
    const rand = () => (seed = seed*16807%2147483647)/2147483647;
    const narrow = w<760, scale = narrow ? .74 : Math.min(1.15,.8+w/4800);
    const animals = [];
    function school(name,count,y,{at=rand(),speed=30,size,spread=[0,0],home,reach,haze=0,kind=0}) {
      const pad = spread[0]/2*scale+size*scale;
      for (let i=0;i<count;i++) {
        const length = size*scale*(.82+rand()*.36), [, ,cw,ch] = cells[name];
        // Spread out along a spiral so that neighbours keep their distance.
        const turn = i*2.4, out = Math.sqrt((i+.5)/count)*.5;
        animals.push({
          cell:cells[name], kind, haze:haze+rand()*.1,
          route:[home ?? at, y, speed, home===undefined ? pad : -reach],
          body:[length,length*ch/cw,rand()*6.28,(kind===1 ? 1.5 : kind ? .5 : 190/(length+14))*(.9+rand()*.2)],
          group:[Math.cos(turn)*out*spread[0]*scale+(rand()-.5)*size*.2, Math.sin(turn)*out*spread[1]*scale]
        });
      }
    }
    // Residents patrol a gutter. Without gutters, they cross the page instead.
    function resident(name,count,y,side,options) {
      const room = side<0 ? left : w-right, home = side<0 ? room*.5 : w-room*.5;
      if (room<130) return school(name,count,y,{...options,speed:-side*24});
      const size = Math.min(options.size,room*(options.kind===2 ? .8 : .46)/scale);
      const spread = [Math.min(options.spread?.[0] ?? 0,room*.5),options.spread?.[1] ?? 0];
      school(name,count,y,{...options,size,spread,home,reach:Math.max(14,room*.5-size*(options.kind===2 ? .25 : .42)-spread[0]*.2),speed:side*(.2+rand()*.06)});
    }

    // Leave open water around the first project titles.
    school('anchovy',narrow ? 4 : 7,155,{at:.22,speed:22,size:34,spread:[220,64],haze:.4});
    resident('rockfish',1,340,1,{size:84,spread:[70,90]});

    // Below that the cast changes with depth.
    const reefs = [
      y => { resident('rockfish',1,y,-1,{size:100,spread:[120,220]}); school('rockfish',2,y+90,{speed:26,size:80,spread:[340,130]}) },
      y => { resident('garibaldi',1,y,1,{size:100,spread:[120,230]}); resident('senorita',2,y+40,-1,{size:66,spread:[120,110]}) },
      y => { school('anchovy',8,y+30,{speed:-38,size:44,spread:[420,130]}); resident('sheephead',2,y,-1,{size:124,spread:[70,210]}) },
      y => { resident('rockfish',1,y,1,{size:104,spread:[120,230]}); school('sheephead',2,y+60,{speed:-22,size:112,spread:[320,90]}) }
    ];
    const deep = [
      y => { resident('jelly',2,y,1,{size:170,spread:[70,230],kind:2}); school('rockfish',2,y+80,{speed:24,size:84,spread:[340,110]}) },
      y => { resident('jelly',2,y,-1,{size:184,spread:[70,250],kind:2}); school('anchovy',6,y+40,{speed:-30,size:40,spread:[380,110],haze:.2}) }
    ];
    for (let y=560,i=0;y<total-260;y+=480,i++) (y/total<.62 ? reefs[i%4] : deep[i%2])(y);
    for (let y=780,i=0;y<total-200;y+=1900,i++) {
      school('shark',1,y,{at:.3+i*.35,speed:34,size:narrow ? 330 : 370});
      school('ray',1,y+520,{at:.75-i*.3,speed:-28,size:narrow ? 230 : 270,kind:1});
    }
    // Kelp grows from the sea floor, thickest toward the edges.
    const stalks = narrow ? 7 : 16;
    for (let i=0;i<stalks;i++) {
      const side = i%2 ? 1 : -1, room = Math.max(40,(side<0 ? left : w-right)*1.02);
      const x = rand()*room, length = (narrow ? 250 : 330)+rand()*190;
      animals.push({cell:cells.kelp, kind:3, haze:.05+.4*rand(), route:[side<0 ? x : w-x,total,0,0],
        body:[length,length*.2,rand()*6.28,.5], group:[0,0]});
    }
    // Far animals first.
    return animals.sort((a,b) => (b.kind===3)-(a.kind===3) || b.haze-a.haze);
  }

  function setup(canvas, context) {
    const renderer = new THREE.WebGLRenderer({canvas, context, alpha:true});
    renderer.setClearColor(0,0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50,1,1,5000);   // Everything is placed in CSS pixels instead.
    const atlas = new THREE.CanvasTexture(paintAnimals());
    atlas.flipY = false;
    atlas.premultiplyAlpha = true;
    const uniforms = {
      splash:{value:[0,2]}, viewport:{value:[1,1]}, offset:{value:0}, night:{value:0}, time:{value:0},
      total:{value:1}, column:{value:[0,1]}, pointer:{value:[0,0,0]}, atlas:{value:atlas}, words:{value:null}
    };
    const shared = `
      uniform vec2 viewport, column;
      uniform float offset, night, time, total;
      uniform sampler2D words;
      // 1 in the reading column, 0 in the gutters.
      float reading(float x) { return smoothstep(-70.,50.,x-column.x)*smoothstep(-70.,50.,column.y-x); }
      vec3 waterColor(float y) {
        float t=clamp(y/total,0.,1.);
        vec3 day=mix(mix(vec3(.78,.84,.84),vec3(.70,.78,.80),smoothstep(0.,.3,t)),vec3(.61,.71,.75),smoothstep(.25,1.,t));
        vec3 dark=mix(mix(vec3(.12,.205,.24),vec3(.075,.15,.19),smoothstep(0.,.35,t)),vec3(.034,.075,.11),smoothstep(.3,1.,t));
        return mix(day,dark,night);
      }
    `;
    // The body of the water: a rolling surface, shafts of light and a sandy floor.
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false, depthTest:false,
      vertexShader:`
        varying vec2 screen;
        void main(){ screen=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        varying vec2 screen;
        uniform vec2 splash;
        ${shared}
        ${tide.swellGLSL}
        void main(){
          float x=screen.x*viewport.x;
          float y=screen.y*viewport.y+offset;
          float wave=swell(x,time);
          if (splash.y<1.5 && y<120.) {
            float front=abs(x-splash.x)-100.*splash.y;
            float pulse=cos(front*.07)*exp(-abs(front)/60.)*(1.-splash.y/1.5);
            wave+=2.4*pulse*(1.-smoothstep(20.,120.,y));
          }
          // Opaque below the line and clear above it, so the sky stops at the surface.
          float d=y-14.-wave;
          if(d<-.75) discard;
          float gutter=1.-reading(x);
          vec3 color=waterColor(y);
          // The shafts hang from the surface, so they sway further the deeper they reach.
          float a=x+y*(.28+.045*sin(time*.17))+offset*.13+12.*sin(time*.11);
          float bands=sin(a*.017+sin(a*.007+time*.09)*1.65)*.5+.5;
          float fine=sin(a*.12+sin(a*.052-time*.16)*2.)*.5+.5;
          float breath=1.+.14*sin(time*.31+x*.004);
          float rays=breath*pow(bands,2.)*(.72+.28*fine)*exp(-max(d,0.)/${falloff.toFixed(1)});
          color=mix(color,mix(vec3(.93,1.,.95),vec3(.36,.80,.80),night),rays*mix(mix(.2,.09,night),mix(.52,.36,night),gutter));
          float crest=1.-smoothstep(0.,2.4,d);
          float ripple=pow(.5+.5*sin(d*1.1-time*.7+sin(x*.024+time*.3)*3.),6.)*exp(-max(d,0.)/26.);
          float glint=pow(.5+.5*sin(x*.021-time*.7+sin(x*.0063+time*.23)*2.),12.);
          color=mix(color,mix(vec3(.51,.65,.68),vec3(.17,.29,.33),night),.5*exp(-max(d,0.)/34.));
          color=mix(color,mix(vec3(.86,.98,.96),vec3(.42,.80,.80),night),.4*ripple);
          color=mix(color,mix(vec3(.95,1.,.98),vec3(.60,.90,.90),night),crest*(.6+.4*glint));
          // Sand, drawn as two low dunes.
          float up=total-y;
          float far=34.+9.*sin(x*.0061+1.)+4.*sin(x*.019);
          float near=15.+7.*sin(x*.0083+4.)+2.*sin(x*.031);
          color=mix(color,mix(vec3(.60,.75,.76),vec3(.05,.15,.22),night),smoothstep(-1.,1.,far-up));
          color=mix(color,mix(vec3(.80,.78,.64),vec3(.09,.20,.25),night),smoothstep(-1.,1.,near-up));
          // Print grain, fixed to the page.
          vec2 cell=floor(vec2(x,y)/1.5);
          color+=(fract(sin(dot(mod(cell,719.),vec2(12.9898,78.233)))*43758.5453)-.5)*mix(.030,.020,night);
          gl_FragColor=vec4(color,1.)*smoothstep(-.75,.75,d);
        }
      `
    }));
    surface.material.premultipliedAlpha = true;
    surface.frustumCulled = false;
    surface.renderOrder = -1;
    scene.add(surface);

    function add(Kind,vertexShader,fragmentShader) {
      const object = new Kind(new THREE.BufferGeometry(),new THREE.ShaderMaterial({
        uniforms, vertexShader, fragmentShader, transparent:true, premultipliedAlpha:true, depthWrite:false, depthTest:false, side:2
      }));
      object.frustumCulled = false;
      scene.add(object);
      return object;
    }
    // How strongly something shows: full in the gutters, faint behind words.
    const strength = `
      float strength(vec2 p) {
        float open=mix(1.,viewport.x<760. ? .85 : .72,reading(p.x));
        return mix(open,.12,smoothstep(.1,.8,texture2D(words,p/vec2(viewport.x,total)).r));
      }`;

    const bubbles = add(THREE.Points,`
      attribute vec4 rise;
      varying vec2 place;
      varying float fresh;
      ${shared}
      void main(){
        // Grains of plankton stay put. Bubbles wobble upward and begin again.
        float climb=rise.x>0. ? mod(time*rise.x+rise.y,rise.z) : 0.;
        place=vec2(position.x+(rise.x>0. ? 5.*sin(climb*.045+rise.y) : 4.*sin(time*.2+rise.y)),position.y-climb);
        fresh=rise.x>0. ? smoothstep(0.,40.,climb)*smoothstep(0.,60.,rise.z-climb)*smoothstep(20.,50.,place.y) : -1.;
        gl_Position=vec4(place.x/viewport.x*2.-1.,1.-(place.y-offset)/viewport.y*2.,0.,1.);
        gl_PointSize=rise.w;
      }`,`
      varying vec2 place;
      varying float fresh;
      ${shared}
      ${strength}
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p), a;
        if(fresh<0.) a=.5*(1.-smoothstep(.18,.5,r));
        else a=fresh*(.14*(1.-smoothstep(.4,.46,r))+.7*smoothstep(.30,.40,r)*(1.-smoothstep(.42,.5,r))
          +.8*(1.-smoothstep(.05,.12,length(p+vec2(.13,.14)))));
        gl_FragColor=vec4(.92,1.,.99,1.)*a*strength(place)*mix(1.,.7,night);
      }`);

    const animals = add(THREE.Mesh,`
      attribute vec4 cell, route, body, group;
      uniform vec3 pointer;
      varying vec2 place, art;
      varying float haze;
      ${shared}
      void main(){
        float along=position.x, across=position.y, kind=group.z;
        float beat=sin(time*body.w+body.z);
        vec2 center, p;
        float face=1., tilt=0.;
        if (kind>2.5) {
          // Kelp is rooted. The current moves the tips most.
          float s=along+.5;
          center=route.xy;
          p=vec2(across*body.y+s*s*(34.*sin(time*.42+route.x*.011-s*1.9)+9.*sin(time*.9+body.z-s*4.)),-s*body.x);
        } else {
          float drift=sin(time*.5+route.y);
          if (route.w<0.) {
            float angle=time*route.z+.3*sin(route.y)+body.z*.07;
            center.x=route.x-route.w*sin(angle);
            // Turn around in under half a second, so nobody is seen head-on for long.
            face=clamp(cos(angle)*sign(route.z)*22.,-1.,1.);
            face=(face<0. ? -1. : 1.)*max(.12,abs(face));
          } else {
            float span=viewport.x+2.*route.w;
            center.x=mod(route.x*span+time*route.z,span)-route.w;
            face=sign(route.z);
          }
          center.x+=group.x+7.*sin(time*.37+body.z*3.);
          center.y=route.y+group.y+9.*drift+4.*sin(time*.8+body.z*2.);
          tilt=.07*cos(time*.5+route.y)+.05*cos(time*.8+body.z*2.);
          // Make way for the cursor.
          vec2 away=center-pointer.xy;
          center+=away/(length(away)+1.)*pointer.z*64.*exp(-dot(away,away)/24000.);
          if (kind>1.5) {
            // Jellyfish: the bell squeezes and the arms trail after it.
            float trail=.5-along;
            float squeeze=sin(time*1.7+body.z-trail*2.6);
            p=vec2(across*body.y*(1.+.13*squeeze)+trail*trail*12.*sin(time*.9+body.z-trail*4.),-along*body.x*(1.-.04*squeeze));
            center.y+=12.*sin(time*.35+body.z);
          } else {
            if (kind>.5) {
              across*=.80+.22*sin(time*body.w+body.z-along*2.2);
            } else {
              float tail=smoothstep(.12,-.5,along);
              across+=tail*.13*beat*(body.x/body.y)*.35;
              along+=tail*.075*beat*beat;
            }
            p=vec2(along*body.x*face,across*body.y+along*body.x*tilt);
          }
        }
        place=center+p;
        art=(cell.xy+cell.zw*(position.xy+.5))/vec2(2048.,1024.);
        haze=group.w;
        gl_Position=vec4(place.x/viewport.x*2.-1.,1.-(place.y-offset)/viewport.y*2.,0.,1.);
      }`,`
      uniform sampler2D atlas;
      varying vec2 place, art;
      varying float haze;
      ${shared}
      ${strength}
      void main(){
        vec4 paint=texture2D(atlas,art);
        if(paint.a<.01) discard;
        // Distance and depth wash the colors toward the water.
        float wash=clamp(.22+haze+.16*place.y/total+night*.08,0.,.9);
        vec3 color=mix(paint.rgb*mix(vec3(1.),vec3(.86,.94,.98),night),waterColor(place.y)*paint.a,wash);
        gl_FragColor=vec4(color,paint.a)*strength(place)*smoothstep(16.,34.,place.y);
      }`);

    function fillGeometry(geometry,attributes,index) {
      geometry.dispose();
      for (const [name,size,values] of attributes) geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
      if (index) geometry.setIndex(index);
    }
    let lastWidth, lastHeight, lastDepth;
    function mapWords() {
      uniforms.words.value?.dispose();
      const map = new THREE.CanvasTexture(paintWords());
      map.flipY = false;
      map.generateMipmaps = false;
      map.minFilter = map.magFilter;
      uniforms.words.value = map;
    }
    resize = () => {
      const w=water.clientWidth, h=innerHeight;
      if (lastWidth===w && lastHeight===h && lastDepth===height) return;
      const relaid = lastWidth!==w || lastDepth!==height;
      lastWidth=w;
      lastHeight=h;
      lastDepth=height;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      renderer.setSize(w,h,false);
      uniforms.viewport.value=[w,h];
      if (!relaid) return;
      const {left,right}=firstSection.getBoundingClientRect();
      uniforms.total.value=height;
      uniforms.column.value=[left,right];
      mapWords();

      let seed=763;
      const rand=()=> (seed=seed*16807%2147483647)/2147483647;
      const dots=[], rise=[], ratio=renderer.getPixelRatio();
      for (let i=0;i<w*height/9000;i++) {
        dots.push(rand()*w,50+rand()*(height-80),0);
        rise.push(0,rand()*6.28,0,(1.5+rand()*2)*ratio);
      }
      // Bubbles leave the same few spots in loose strings.
      for (let y=420;y<height;y+=340) {
        const x=(rand()<.5 ? rand()*.16 : 1-rand()*.16)*w, reach=Math.min(y-20,380+rand()*200);
        for (let i=0;i<9;i++) {
          dots.push(x+(rand()-.5)*26,y,0);
          rise.push(26+rand()*16,rand()*reach,reach,(5+rand()*rand()*13)*ratio);
        }
      }
      fillGeometry(bubbles.geometry,[['position',3,dots],['rise',4,rise]]);

      const slices=10, position=[], cell=[], route=[], body=[], group=[], index=[];
      for (const animal of stock(w,height,left,right)) {
        const first=position.length/3;
        for (let i=0;i<=slices;i++) for (const side of [-.5,.5]) {
          position.push(i/slices-.5,side,0);
          cell.push(...animal.cell);
          route.push(...animal.route);
          body.push(...animal.body);
          group.push(...animal.group,animal.kind,animal.haze);
          if (i<slices && side<0) {
            const k=first+i*2;
            index.push(k,k+1,k+2,k+1,k+3,k+2);
          }
        }
      }
      fillGeometry(animals.geometry,[['position',3,position],['cell',4,cell],['route',4,route],['body',4,body],['group',4,group]],index);
    };
    // Text can reflow sideways without changing the page height.
    document.fonts.ready.then(() => { mapWords(); update() });
    const pointer=uniforms.pointer.value;
    render = (offset,time) => {
      uniforms.splash.value[0]=splashX;
      uniforms.splash.value[1]=Math.min(2,surfaceTime());
      uniforms.time.value=time;
      uniforms.offset.value=offset;
      uniforms.night.value=Number(root.dataset.theme==='dark');
      // Ease toward the cursor so the fish glide aside and drift back.
      if (pointerY!==null) {
        const near=pointer[2]<.02 ? 1 : .16;
        pointer[0]+=(pointerX-pointer[0])*near;
        pointer[1]+=(pointerY+scrollY-top-pointer[1])*near;
      }
      pointer[2]+=((pointerY===null ? 0 : 1)-pointer[2])*.08;
      renderer.render(scene,camera);
    };
    water.classList.add('live');
    // The gradient fills in if the browser drops the context, until it gives one back.
    canvas.addEventListener('webglcontextlost',() => water.classList.remove('live'));
    canvas.addEventListener('webglcontextrestored',() => { water.classList.add('live'); update() });
    mount(canvas);
  }

  new ResizeObserver(measure).observe(document.body);
  new MutationObserver(update).observe(root,{attributeFilter:['data-theme']});
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',measure);
  // Covers the pause button, hidden tabs and reduced motion.
  tide.onchange(update);
  measure();
})();
