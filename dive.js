// vendor/three.min.js is the Three.js 0.187.0 browser bundle, built with esbuild 0.27.7
// from the named THREE exports used below (--bundle --minify --global-name=THREE).
// Scrolling drives the camera independently of the swimming clock.
(() => {
  const root = document.documentElement;
  const letters = root.classList.contains('ascii');
  const firstSection = document.querySelector('main > section');
  const threeUrl = new URL('vendor/three.min.js', document.currentScript.src);
  const water = document.createElement('div');
  water.className = 'dive';
  water.setAttribute('aria-hidden','true');
  document.body.prepend(water);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let top, height, frame, render, resize, loading = false;

  const pause = document.createElement('button');
  pause.type = 'button';
  pause.className = 'swim-control';
  pause.textContent = 'Pause fish';
  let paused = false, elapsed = 0, last = 0, timer;
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? 'Resume fish' : 'Pause fish';
    update();
  };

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
  let pointerY = null;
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
      frame = last = 0;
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
      const script = document.createElement('script');
      script.src = threeUrl.href;
      script.onload = () => setup(canvas, context);
      document.head.append(script);
    }
    if (!render || frame) return;
    frame = requestAnimationFrame(now => {
      frame = 0;
      const swimming = !paused && !motion.matches;
      if (last && swimming) elapsed += Math.min(now-last,100)/1000;
      last = swimming ? now : 0;
      render(Math.max(0,scrollY-top),elapsed);
      // Scroll events can request an earlier frame. Cap idle swimming around 24 fps.
      if (swimming) timer = setTimeout(update, letters ? 65 : 40);
    });
  }

  function mount(canvas) {
    water.append(canvas);
    document.querySelector('#view').before(pause);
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
      for (let school=0; school<5; school++) {
        const right = school%2===1;
        const center = right ? width-margin/2 : margin/2;
        const depth = 145 + school*(height-315)/4;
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

  function setup(canvas, context) {
    const renderer = new THREE.WebGLRenderer({canvas, context, alpha:true});
    renderer.setClearColor(0,0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50,1,1,5000);
    const uniforms = {
      splash:{value:[0,2]}, viewport:{value:[1,1]}, offset:{value:0}, night:{value:0}, time:{value:0}
    };
    // An orthogonal layer for ripples at the surface and refracted shafts of light.
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false,
      vertexShader:`
        varying vec2 screen;
        void main(){ screen=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        varying vec2 screen;
        uniform vec2 viewport;
        uniform float offset, night;
        uniform vec2 splash;
        void main(){
          float x=screen.x*viewport.x;
          float y=screen.y*viewport.y+offset;
          float wave=sin(x*.014)*5.+sin(x*.042)*1.6+sin(x*.077)*.6;
          if (splash.y<1.5 && y<120.) {
            float front=abs(x-splash.x)-100.*splash.y;
            float pulse=cos(front*.07)*exp(-abs(front)/60.)*(1.-splash.y/1.5);
            wave+=2.4*pulse*(1.-smoothstep(20.,120.,y));
          }
          float d=y-14.-wave;
          if(d<0. && (night>.5 || d<-.5)) discard;
          float a=x+y*.28+offset*.13;
          float bands=sin(a*.017+sin(a*.007)*1.65)*.5+.5;
          float fine=sin(a*.12+sin(a*.052)*2.)*.5+.5;
          float rays=pow(bands,2.)*(.82+.18*fine)*exp(-d/${falloff.toFixed(1)});
          float crest=1.-smoothstep(0.,2.,d);
          float ripple=pow(.5+.5*sin(d*1.8+sin(x*.024)*3.),8.)*exp(-d/18.);
          float edge=smoothstep(.16,.5,abs(screen.x-.5));
          float alpha=(.145*rays+.13*ripple+.30*crest+.08*exp(-d/85.))*(.32+.68*edge);
          vec3 tint=mix(vec3(.98,1.,1.),vec3(.50,.73,.75),crest*.6+ripple*.25);
          // Keep the daylight waterline visible even where the rays fade behind text.
          if(night<.5){
            float shallows=.45*crest+.28*exp(-d/78.);
            alpha+=shallows*(1.-alpha);
            tint=mix(tint,vec3(.12,.58,.63),shallows/max(alpha,.00001));
            alpha*=smoothstep(-.5,.5,d);
          }
          gl_FragColor=vec4(mix(tint,vec3(.54,.85,.93),night),alpha);
        }
      `
    }));
    surface.frustumCulled=false;
    surface.renderOrder=-1;
    scene.add(surface);

    // Several schools at different distances, plus suspended grains catching the light.
    function layer(fish) {
      const geometry = new THREE.BufferGeometry();
      const material = new THREE.ShaderMaterial({
        uniforms, transparent:true, depthWrite:false,
        vertexShader:`
          uniform vec2 viewport;
          varying float fade;
          ${fish ? `
          uniform float time;
          attribute vec4 swim;
          // Swim an ellipse along the coast, turning through depth at either end.
          vec3 swimmingPosition() {
            float phase=swim.z;
            float angle=time*swim.w + phase*.19-.54;
            float radius=clamp(viewport.x*.046,22.,76.);
            float beat=sin(time*(3.4+phase*.22)+phase*4.);
            float tail=smoothstep(.1,.55,-swim.x/swim.y);
            float forward=sign(swim.w)*swim.x*(1.-.18*tail*beat*beat);
            float lateral=tail*beat*swim.y*.23;
            vec3 pos=position;
            pos.x+=radius*sin(angle)+forward*cos(angle)-lateral*sin(angle);
            pos.z+=radius*.72*cos(angle)-forward*sin(angle)-lateral*cos(angle);
            pos.y+=12.*sin(angle*2.+phase*.27)+3.*sin(time*1.1+phase)
                   +swim.x*.13*cos(angle*2.+phase*.27)+lateral*.26;
            return pos;
          }` : ''}
          void main(){
            vec4 p=projectionMatrix*modelViewMatrix*vec4(${fish ? 'swimmingPosition()' : 'position'},1.);
            float edge=abs(p.x/p.w);
            fade=smoothstep(.77,.95,edge);
            gl_Position=p;
            gl_PointSize=clamp(2.6*viewport.y/p.w,1.,4.);
          }
        `,
        fragmentShader:`
          uniform float night;
          varying float fade;
          void main(){
            ${fish ? 'gl_FragColor=vec4(mix(vec3(.09,.28,.32),vec3(.47,.81,.84),night),.43*fade);'
              : 'float r=length(gl_PointCoord-.5); gl_FragColor=vec4(.85,.98,1.,(.08+.54*fade)*(1.-smoothstep(.18,.5,r)));'}
          }
        `,
      });
      const object = fish ? new THREE.Mesh(geometry,material) : new THREE.Points(geometry,material);
      object.frustumCulled=false;
      scene.add(object);
      return geometry;
    }
    const schools = layer(true), plankton = layer(false);
    let lastWidth, lastHeight, lastDepth;
    resize = () => {
      const w=water.clientWidth, h=innerHeight;
      if (lastWidth===w && lastHeight===h && lastDepth===height) return;
      lastWidth=w;
      lastHeight=h;
      lastDepth=height;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      renderer.setSize(w,h,false);
      uniforms.viewport.value=[w,h];
      camera.aspect=w/h;
      camera.position.z=h/(2*Math.tan(camera.fov*Math.PI/360));
      camera.updateProjectionMatrix();
      let seed=763;
      const rand=()=> (seed=seed*16807%2147483647)/2147483647;
      const dots=[], fish=[], swim=[];
      for(let i=0;i<w*height/6100;i++){
        dots.push((rand()-.5)*w*1.5,-110-rand()*height,(rand()-.6)*h*.55);
      }
      for(let j=0;j<5;j++){
        const dir=j%2 ? -1 : 1;
        const z=(rand()-.55)*h*.38;
        const x0=-dir*w*.45*(1-z/camera.position.z);
        const y0=-(.14+j*.185)*height;
        for(let i=0;i<(w<600 ? 6 : 10);i++){
          const u=rand()-.5;
          const x=x0+u*Math.min(w*.24,270);
          const y=y0+u*57+(rand()-.5)*105;
          const size=(.5+rand()*.75)*Math.min(26,w*.045);
          const phase=rand()*6.28;
          const speed=dir*(.245+j*.026);
          function point(a,b) {
            fish.push(x,y+b*size,z);
            swim.push(a*size,size,phase,speed);
          }
          // Two-sided silhouettes remain visible as the fish turn.
          function triangle(a,b,c) {
            for (const vertex of [a,b,c,a,c,b]) point(...vertex);
          }
          triangle([.55,0],[0,.16],[-.38,0]);
          triangle([.55,0],[-.38,0],[0,-.14]);
          triangle([-.28,0],[-.56,.16],[-.56,-.16]);
        }
      }
      plankton.dispose();
      schools.dispose();
      plankton.setAttribute('position',new THREE.Float32BufferAttribute(dots,3));
      schools.setAttribute('swim',new THREE.Float32BufferAttribute(swim,4));
      schools.setAttribute('position',new THREE.Float32BufferAttribute(fish,3));
    };
    render = (offset,time) => {
      uniforms.splash.value[0]=splashX;
      uniforms.splash.value[1]=Math.min(2,surfaceTime());
      uniforms.time.value=time;
      uniforms.offset.value=offset;
      uniforms.night.value=Number(root.dataset.theme==='dark');
      camera.position.y=-innerHeight/2-offset;
      renderer.render(scene,camera);
    };
    mount(canvas);
  }

  new ResizeObserver(measure).observe(document.body);
  new MutationObserver(update).observe(root,{attributeFilter:['data-theme']});
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',measure);
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',update);
  measure();
})();
