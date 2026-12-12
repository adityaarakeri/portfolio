// A small print of the Golden Gate. Draw in a fixed coordinate space at screen resolution.
(() => {
  const canvas = document.querySelector('.bay canvas');
  const sky = document.querySelector('#sky');
  const root = document.documentElement;
  const c = canvas.getContext('2d');
  sky.style.cssText = 'left:61.11%;top:29.17%;width:16.67%';

  function draw() {
    const night = root.dataset.theme === 'dark';
    sky.title = night ? 'Switch to light mode' : 'Switch to dark mode';
    sky.setAttribute('aria-label', sky.title);
    const scale = Math.min(3, devicePixelRatio) * canvas.clientWidth / 720;
    if (!scale) return;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(480 * scale);
    c.scale(scale, scale);
    let seed = 34;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const paper = getComputedStyle(root).getPropertyValue('--bg').trim();
    const ink = night ? '#d5cfc1' : '#373938';
    const trees = night ? '#15161a' : ink;
    const red = night ? '#f09d73' : '#af482a';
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
    const glow = c.createRadialGradient(440,140,30,440,140,260);
    glow.addColorStop(0,night ? '#45444a' : '#f8ddc7');
    glow.addColorStop(1,paper);
    c.fillStyle = glow;
    c.fillRect(0,0,720,480);
    if (night) {
      for(let i=0;i<100;i++) disk(random()*720,random()*220,random()*.85,light);
    }
    if (!night) disk(440,140,57,wash(110,240,light));
    canvas.setAttribute('aria-label', night
      ? 'Golden Gate Bridge under a crescent moon'
      : 'Golden Gate Bridge in the afternoon sun');
    // Fine streaks of marine haze.
    for(let i=0;i<170;i++) {
      const x=random()*720, y=155+random()*135;
      c.globalAlpha=random()*.36;
      line(x,y,x+random()*120,y,paper,random()*4);
    }
    c.globalAlpha=1;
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
    ridge(231,27,2,night?'#545359':'#d4c6b7');
    ridge(270,41,2.8,night?'#65656a':'#a29e93');
    ridge(310,46,4.1,night?'#414145':'#686b66');

    // Two receding towers and their paired main cables.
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
    c.fillStyle=wash(330,446,night?'#37383a':'#e3ded4');
    c.fillRect(0,330,720,150);
    for(let i=0;i<1700;i++) {
      const x=random()*720, d=random()**2, y=330+d*145;
      const reflection=Math.abs(x-440)<(20+d*70)*random();
      const pillar=Math.abs(x-283)<20+random()*20;
      c.globalAlpha=(1-d)*random()*(reflection?.95:pillar?.5:.27);
      line(x,y,x+random()*(14+d*44),y,reflection?light:pillar?red:ink,.3+random()*1.3);
    }
    c.globalAlpha=1;
    // Cypress-covered promontory.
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
    shape([[148,375],[184,375],[177,380],[154,380]],ink);
    line(165,329,165,375,ink);
    shape([[162,337],[162,371],[145,371]],red);
    shape([[168,332],[168,371],[187,371]],paper);
    for(const [x,y,k] of [[159,137,1],[195,122,.66],[205,147,.48]]){
      c.save();
      c.translate(x,y);
      c.scale(k,k);
      c.strokeStyle=ink;
      c.lineWidth=1.65;
      c.stroke(new Path2D('M-12 -4 Q-3 -4 0 2 Q4 -5 11 -6'));
      c.restore();
    }
    // Print grain and soft edges.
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
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(root,{attributeFilter:['data-theme']});
})();
