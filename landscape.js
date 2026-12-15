// A small print of the Golden Gate. Draw in a fixed coordinate space at screen resolution.
// The same painting, split into layers, feeds a shader that sets it into the open sky.
(() => {
  const canvas = document.querySelector('.bay canvas');
  const sky = document.querySelector('#sky');
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const print = canvas.getContext('2d');
  const names = ['disc','air','hills','bridge','ripples','shore','boat'];
  let stage = null;
  sky.style.cssText = 'left:61.11%;top:29.17%;width:16.67%';

  // Without layers everything lands on the visible canvas, in order.
  function paint(target, ratio, layers) {
    let c = target;
    const on = name => { if (layers) c = layers[name] };
    const night = root.dataset.theme === 'dark';
    sky.title = night ? 'Switch to light mode' : 'Switch to dark mode';
    sky.setAttribute('aria-label', sky.title);
    const scale = Math.min(ratio, devicePixelRatio) * canvas.clientWidth / 720;
    if (!scale) return false;
    for (const context of layers ? Object.values(layers) : [target]) {
      context.canvas.width = Math.round(720 * scale);
      context.canvas.height = Math.round(480 * scale);
      context.scale(scale, scale);
    }
    on('air');
    let seed = 34;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const paper = night ? '#343a6b' : '#fbe3cd';
    const ink = night ? '#d5cfc1' : '#373938';
    const trees = night ? '#0b1027' : '#33423f';
    const red = night ? '#c08c67' : '#af482a';
    const light = night ? '#fff1c8' : '#e88352';
    function line(x,y,u,v,color,width=1) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(u,v);
      c.stroke();
    }
    function disk(x,y,r,color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x,y,r,0,2*Math.PI);
      c.fill();
    }
    function shape(points,color) {
      c.fillStyle = color;
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.fill();
    }
    function wash(top,bottom,color) {
      const g = c.createLinearGradient(0,top,0,bottom);
      g.addColorStop(0,color);
      g.addColorStop(1,paper);
      return g;
    }
    const sunset = c.createLinearGradient(0,83,0,197);
    sunset.addColorStop(0,'#fff8dd');
    sunset.addColorStop(1,'#f5d399');
    if (night) {
      for(let i=0;i<100;i++) disk(random()*720,random()*220,random()*.85,light);
    }
    on('disc');
    if (!night) disk(440,140,40,sunset);
    canvas.setAttribute('aria-label', night
      ? 'Golden Gate Bridge under a crescent moon'
      : 'Golden Gate Bridge in the afternoon sun');
    // Fine streaks of marine haze.
    on('air');
    for(let i=0;i<170;i++) {
      const x=random()*720, y=155+random()*135;
      c.globalAlpha=random()*.36;
      line(x,y,x+random()*120,y,paper,random()*4);
    }
    c.globalAlpha=1;
    on('disc');
    if (night) {
      // Two intersecting arcs leave a tapered crescent open to the sky.
      c.save();
      c.translate(440,140);
      c.rotate(.58);
      const radius=44, offset=20;
      const angle=Math.acos(offset/(2*radius));
      c.beginPath();
      c.arc(0,0,radius,angle-Math.PI,Math.PI-angle);
      c.arc(-offset,0,radius,angle,-angle,true);
      c.closePath();
      c.shadowColor='#ffeac099';
      c.shadowBlur=20*scale;
      const silver=c.createLinearGradient(0,-radius,0,radius);
      silver.addColorStop(0,'#fffbe9');
      silver.addColorStop(.56,'#fff6d9');
      silver.addColorStop(1,'#e8d7b5');
      c.fillStyle=silver;
      c.fill();
      c.restore();
    }
    function ridge(base,height,phase,color) {
      const edge = [[0,330]];
      let jitter=0;
      for(let x=0;x<=720;x++) {
        jitter=jitter*.92+random()*2-1;
        const y=base+height*(Math.sin(x/77+phase)+.28*Math.sin(x/21+phase)+.1*Math.cos(x/9))+jitter;
        edge.push([x,y]);
      }
      shape([...edge,[720,330]],wash(base-height,336,color));
    }
    on('hills');
    ridge(231,27,2,night?'#4b5186':'#b9bcc4');
    ridge(270,41,2.8,night?'#3f4678':'#8c9fa9');
    ridge(310,46,4.1,night?'#252b56':'#5b7479');

    // Two receding towers and their paired main cables.
    on('bridge');
    const deck = x => 267 + .063*(x-283);
    for(const side of [-1,1]) {
      for(const [start,end,a,b,sag] of [[0,283,247,85,34],[283,575,85,184,95],[575,720,184,285,21]]) {
        let prev;
        for(let i=0;i<=100;i++){
          const t=i/100, k=(1-t)*(start===283?1:.57)+t*(end===283?1:.57);
          const x=start+(end-start)*t+side*12*k;
          const y=a+(b-a)*t+4*sag*t*(1-t)+side*2*k;
          if(prev && Math.abs(x-283)>10 && Math.abs(x-575)>5) line(...prev,x,y,red,1.5*k);
          if(i%4===0 && Math.abs(x-283)>14 && Math.abs(x-575)>8 && y<deck(x)) line(x,y,x,deck(x),red,.63*k);
          prev=[x,y];
        }
      }
    }
    line(0,deck(0),720,deck(720),red,6);
    line(0,deck(0)-6,720,deck(720)-6,red,.8);
    for(let x=0;x<720;x+=6) {
      line(x,deck(x),x,deck(x)-6,red,.8);
      if(night) disk(x,deck(x)-5,.85,light);
    }
    function tower(x,y,k) {
      c.save();
      c.translate(x,y);
      c.scale(k,k);
      for(const side of [-1,1]){
        const u=12*side;
        shape([[u-3,-6],[u+3,-6],[u+5,243],[u-5,243]],red);
        line(u-2,-5,u-3,242,'#762d24',1.4);
        line(u,-6,u,-12,red,1);
        disk(u,-12,1.4,night?light:red);
      }
      for(const v of [1,27,57,91,130,175,211]){
        shape([[-10,v],[10,v],[10,v+11],[6,v+6],[-6,v+6],[-10,v+11]],red);
      }
      c.fillStyle=ink;
      c.fillRect(-22,240,44,7);
      c.restore();
    }
    tower(575,184,.56);
    tower(283,85,1);
    c.fillStyle=wash(330,446,night?'#1e2857':'#a5cdd3');
    c.fillRect(0,330,720,150);
    on('ripples');
    for(let i=0;i<1700;i++) {
      const x=random()*720, d=random()**2, y=330+d*145;
      const reflection=Math.abs(x-440)<(20+d*70)*random();
      const pillar=Math.abs(x-283)<20+random()*20;
      c.globalAlpha=(1-d)*random()*(reflection?.95:pillar?.5:.27);
      line(x,y,x+random()*(14+d*44),y,reflection?light:pillar?red:ink,.3+random()*1.3);
    }
    c.globalAlpha=1;
    // Cypress-covered promontory.
    on('shore');
    const shore=[[488,351]];
    for(let x=490;x<720;x+=2){
      const y=350-(x-490)*.53+6*Math.sin(x/19)+random()*5;
      shore.push([x,y]);
      const h=random()*Math.min(45,(x-490)*.22);
      line(x,y,x,y-h,trees,1);
      for(let j=0;j<13;j++){
        const t=random();
        line(x,y-h+t*h,x+(random()-.5)*t*h*.56,y-h+t*h+4,trees,1.4);
      }
    }
    shape([...shore,[720,366]],trees);
    // Sloop and three gulls.
    on('boat');
    shape([[148,375],[184,375],[177,380],[154,380]],ink);
    line(165,329,165,375,ink);
    shape([[162,337],[162,371],[145,371]],red);
    shape([[168,332],[168,371],[187,371]],paper);
    // The open sky has livelier birds of its own.
    if (!layers) for(const [x,y,k] of [[159,137,1],[195,122,.66],[205,147,.48]]){
      c.save();
      c.translate(x,y);
      c.scale(k,k);
      c.strokeStyle=ink;
      c.lineWidth=1.65;
      c.stroke(new Path2D('M-12 -4 Q-3 -4 0 2 Q4 -5 11 -6'));
      c.restore();
    }
    // Print grain and soft edges.
    if (layers) return true;
    for(let i=0;i<85000;i++){
      c.fillStyle=random()>.5?'#ffffff26':'#19171016';
      c.fillRect(random()*720,random()*480,.85,.85);
    }
    c.globalCompositeOperation='destination-in';
    const mask=c.createRadialGradient(0,0,.54,0,0,1);
    mask.addColorStop(0,'black');
    mask.addColorStop(.52,'#0009');
    mask.addColorStop(1,'transparent');
    c.translate(360,249);
    c.scale(360,231);
    c.fillStyle=mask;
    c.fillRect(-2,-2,4,4);
  }

  const shader = `
    varying vec2 at;
    uniform sampler2D ${names.join(', ')};
    uniform vec2 boatPose;
    ${openSky.glsl}
    ${tide.swellGLSL}
    vec4 ink(sampler2D layer, vec2 p){
      if(p.x<0. || p.x>720. || p.y<0. || p.y>480.) return vec4(0.);
      return texture2D(layer,vec2(p.x/720.,1.-p.y/480.));
    }
    // Layers are premultiplied, so each one simply covers what is below it.
    void cover(inout vec3 c, vec4 top){ c=top.rgb+c*(1.-top.a); }

    // Short horizontal strokes that come and go in place, wider toward the viewer.
    float strokes(vec2 p, float d, float speed){
      float row=pow(d,.62)*36.;
      float line=floor(row);
      float x=(p.x+time*speed*(hash(vec2(line,4.))-.5))/(11.+34.*d)+hash(vec2(line,9.))*17.;
      vec2 cell=vec2(floor(x),line);
      float glint=.5+.5*sin(time*(.5+1.1*hash(cell+3.7))+hash(cell)*6.28);
      float length=.2+.28*hash(cell+8.1);
      float shape=(1.-smoothstep(length*.6,length,abs(fract(x)-.5)))*(1.-smoothstep(.13,.3,abs(fract(row)-.5)));
      return shape*glint*glint*step(.35,hash(cell+5.3));
    }

    // The bridge and the bay, over whatever sky is behind them. p is in print units.
    vec3 bay(vec3 c, vec2 p){
      vec3 light=mix(vec3(1.,.60,.34),vec3(1.,.945,.784),night);
      vec3 rust=mix(vec3(.686,.282,.165),vec3(.753,.549,.404),night);
      float deck=267.+.063*(p.x-283.);
      if(p.y<332.){
        cover(c,ink(air,p)*(1.-.5*night));
        cover(c,ink(hills,p));
      }

      // Now and then a low bank of fog comes in through the Gate, under the deck.
      float bank=-900.+2300.*fract(time/140.+.08);
      float body=1.-smoothstep(120.,350.,abs(p.x-bank+45.*sin(p.y*.05)));
      float fog=0.;
      if(body>0.){
        float puff=cloud(vec2((p.x-time*9.)/70.,p.y/19.-time*.035));
        float lid=deck+17.+34.*(1.-puff);
        fog=body*smoothstep(lid-9.,lid+20.,p.y)*(1.-smoothstep(322.,352.,p.y))*(.42+.75*puff);
      }
      vec3 mist=mix(vec3(1.,.95,.90),vec3(.47,.51,.70),night);
      c=mix(c,mist,min(.9,fog));
      cover(c,ink(bridge,p));

      // Deck lamps, hidden where they pass behind the towers.
      if(night>.5 && abs(p.x-283.)>19. && abs(p.x-575.)>11.){
        float lamp=floor(p.x/6.+.5);
        vec2 q=p-vec2(lamp*6.,262.+.063*(lamp*6.-283.));
        float flicker=noise(vec2(lamp*7.7,time*(1.1+hash(vec2(lamp,6.)))));
        c=mix(c,light,exp(-dot(q,q)/2.6)*.8*flicker*flicker);
      }

      if(p.y>330.){
        float d=min(1.,(p.y-330.)/150.);
        float roll=swell(p.x*1.6+p.y*5.,time)/7.;
        vec2 q=p+vec2((1.2+7.*d)*sin(p.y*.31+time*.7+.6*roll),(.3+3.*d)*roll);
        q.y=max(q.y,330.6);
        float shimmer=noise(vec2((p.x+time*5.)*.028,p.y*.33-time*.42));
        cover(c,ink(ripples,q)*(.3+1.35*shimmer));

        // The near tower, upside down and broken by the ripples.
        float up=(p.y-332.)*1.75;
        float wobble=(1.+9.*d)*(.6*sin(p.y*.42-time*1.25)+.4*sin(p.y*.19+time*.8));
        float x=abs(p.x-283.-wobble);
        float legs=1.-smoothstep(2.6,5.4,abs(x-13.));
        float braces=(1.-smoothstep(9.,12.,x))*smoothstep(.86,.97,cos((up-32.)*.165));
        float gaps=.35+.65*smoothstep(.3,.7,noise(vec2(p.x*.05,p.y*.6-time*.5)));
        c=mix(c,rust,.42*max(legs,braces)*gaps*exp(-d*2.6)*smoothstep(331.,335.,p.y));

        // The sun or moon's path, and quieter strokes on the open water.
        float fade=(1.-d)*(1.-d);
        float path=1.-smoothstep(.25,1.,abs(p.x-440.+5.*roll)/(20.+75.*d));
        c=mix(c,light,fade*path*.95*strokes(p,d,4.));
        c=mix(c,mix(vec3(1.),vec3(.70,.77,.95),night),fade*.3*strokes(p+vec2(91.,0.),d,11.));
      }
      // The near edge of the bank passes in front of the tower's feet.
      c=mix(c,mist,min(.6,fog*.5));
      cover(c,ink(shore,p));

      // The boat rides the swell, pivoting at its hull.
      if(p.x>125. && p.x<207. && p.y>315. && p.y<392.){
        vec2 q=p-vec2(166.,376.+boatPose.x);
        float s=sin(boatPose.y), k=cos(boatPose.y);
        cover(c,ink(boat,vec2(q.x*k+q.y*s,q.y*k-q.x*s)+vec2(166.,376.)));
      }
      return c;
    }

    void main(){
      vec2 p=(at-frame.xy)/frame.z;
      vec2 sun=frame.xy+vec2(440.,140.)*frame.z;
      float hush=reading(at);
      vec3 c=heavens(at,sun);
      // Fade the entire star layer into haze above the bay's waterline.
      if(night>.5 && p.y<330.){
        float skyVisibility=1.-smoothstep(220.,330.,p.y);
        c+=skyVisibility*starlight(at,hush);
        // One shooting star at some point in each stretch of 37 seconds.
        float turn=floor(time/37.);
        float fall=(time-turn*37.-5.-26.*hash(vec2(turn,1.)))/1.1;
        if(fall>0. && fall<1.){
          vec2 heading=normalize(vec2(-.9,.34+.22*hash(vec2(turn,2.))));
          vec2 head=area*vec2(.38+.56*hash(vec2(turn,3.)),.05+.2*hash(vec2(turn,4.)))+heading*fall*230.;
          vec2 q=at-head;
          float behind=-dot(q,heading);
          float across=abs(dot(q,vec2(-heading.y,heading.x)));
          c=mix(c,vec3(1.,.97,.88),step(0.,behind)*exp(-behind/48.)*(1.-smoothstep(.4,1.7,across))*sin(fall*3.14)*(1.-hush)*skyVisibility);
        }
      }
      vec4 orb=ink(disc,p);
      float streak=wisps(at)*(1.-smoothstep(.45,.8,at.y/area.y));
      c=mix(c,mix(vec3(1.,.99,.97),vec3(.23,.27,.49),night),streak*mix(.32,.20,night));
      cover(c,orb);
      for(int i=0;i<9;i++){
        vec4 puff=bank(at,sun,i);
        // Keep the sun and moon showing through.
        c=mix(c,puff.rgb,puff.a*(1.-.8*orb.a));
      }

      // The print dissolves into the sky toward its edges.
      float r=clamp((length((p-vec2(360.,249.))/vec2(360.,231.))-.54)/.46,0.,1.);
      if(r<1.){
        float edge=r<.52 ? mix(1.,.6,r/.52) : .6*(1.-r)/.48;
        c=mix(c,bay(c,p),edge);
      }

      // Paper grain, the same for the sky and the print.
      float speck=hash(floor(at*1.25)+.5);
      c=mix(c,vec3(1.),step(.9,speck)*mix(.055,.025,night));
      c=mix(c,vec3(.10,.09,.14),step(speck,.09)*mix(.026,.05,night));
      // A common atmospheric wash ties the printed layers to the sky.
      float luma=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luma),c,mix(.78,.62,night));
      gl_FragColor=vec4(c,1.);
    }
  `;

  const START = openSky.START;
  let visible = false, loading = false, frame = 0, timer;
  let quality = 2, last = 0, slow = 0;

  async function setup() {
    loading = true;
    const open = document.createElement('canvas');
    // A software renderer would struggle, so it keeps the painted gradient and print.
    const context = open.getContext('webgl2',{alpha:false, antialias:true, failIfMajorPerformanceCaveat:true});
    if (!context) return;
    try {
      const THREE = await tide.three();
      const renderer = new THREE.WebGLRenderer({canvas:open, context});
      const layers = {}, textures = {};
      const uniforms = {
        time:{value:START}, night:{value:0}, boatPose:{value:[0,0]},
        area:{value:[1,1]}, frame:{value:[0,0,1]}, words:{value:[]}
      };
      for (const name of names) {
        layers[name] = document.createElement('canvas').getContext('2d');
        const texture = textures[name] = new THREE.CanvasTexture(layers[name].canvas);
        texture.premultiplyAlpha = true;
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter;
        uniforms[name] = {value:texture};
      }
      const scene = new THREE.Scene();
      const picture = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        uniforms, depthTest:false, depthWrite:false, fragmentShader:shader,
        vertexShader:`
          uniform vec2 area;
          varying vec2 at;
          void main(){ at=vec2(uv.x,1.-uv.y)*area; gl_Position=vec4(position.xy,0.,1.); }
        `
      }));
      picture.frustumCulled = false;
      const birds = openSky.birds(THREE,uniforms);
      scene.add(picture,birds);
      renderer.debug.onShaderError = () => { throw new Error('The sky shader did not compile') };
      open.addEventListener('webglcontextlost',retire);
      stage = {open, renderer, scene, birds, camera:new THREE.PerspectiveCamera(), layers, textures, uniforms};
      draw();
      openSky.backdrop.append(open);
      root.classList.add('sky-open');
      tide.showControl();
      update();
    } catch {
      retire();
    }
  }

  // Go back to the still print and gradient for good.
  function retire() {
    stage?.open.remove();
    stage = null;
    root.classList.remove('sky-open');
    draw();
  }

  function render() {
    const {uniforms, renderer, scene, camera} = stage;
    const t = START + (still.matches ? 0 : tide.time());
    uniforms.time.value = t;
    uniforms.boatPose.value = [.42*tide.swell(166,t), .5*(tide.swell(184,t)-tide.swell(148,t))/36];
    renderer.render(scene,camera);
  }

  let drawn = '';
  function draw() {
    const layout = openSky.measure();
    if (!stage) {
      paint(print,3);
      return;
    }
    const {open, renderer, birds, layers, textures, uniforms} = stage;
    const {width, height, frame:place, words} = layout;
    // Sharp enough for the cables, without asking a large window for too many pixels.
    const ratio = Math.min(devicePixelRatio, quality, Math.sqrt(3.2e6*quality/2/(width*height)));
    const key = [width,height,place,words,ratio,root.dataset.theme].join();
    if (key === drawn) return;
    drawn = key;
    if (!paint(null,ratio,layers)) return;
    for (const texture of Object.values(textures)) {
      texture.dispose();
      texture.needsUpdate = true;
    }
    const w = Math.round(width*ratio), h = Math.round(height*ratio);
    if (open.width !== w || open.height !== h) renderer.setSize(w,h,false);
    uniforms.area.value = [width,height];
    uniforms.frame.value = place;
    uniforms.words.value = words;
    uniforms.night.value = Number(root.dataset.theme === 'dark');
    birds.arrange(layout);
    render();
  }

  function update() {
    clearTimeout(timer);
    // Reduced motion gets the same sky, held still.
    if (visible && !loading) setup();
    if (!visible || !tide.running()) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      return;
    }
    if (!stage || frame) return;
    frame = requestAnimationFrame(now => {
      frame = 0;
      if (!stage) return;
      // If the device can't keep up, soften the picture once.
      if (last && quality === 2 && now-last > 70) {
        if (++slow > 45) {
          quality = 1;
          draw();
        }
      } else if (slow) slow--;
      last = now;
      render();
      // About 30 frames a second.
      timer = setTimeout(update,25);
    });
  }

  const layout = new ResizeObserver(draw);
  for (const element of [canvas,openSky.hero,document.body]) layout.observe(element);
  new MutationObserver(draw).observe(root,{attributeFilter:['data-theme']});
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(openSky.backdrop);
  still.addEventListener('change',() => { if (stage) render() });
  tide.onchange(update);
})();
