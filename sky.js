// One open sky from the top of the page down to the waterline. landscape.js sets the
// bridge into it, so both share a single WebGL canvas.
const openSky = (() => {
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const firstSection = document.querySelector('main > section');
  // The gradient in style.css is the whole sky until, or unless, the shader takes over.
  const backdrop = document.createElement('div');
  backdrop.className = 'open-sky';
  backdrop.setAttribute('aria-hidden','true');
  document.body.prepend(backdrop);

  // Everything is laid out in CSS pixels from the top left of the page.
  function measure() {
    // dive.js starts the water 36px above the first section. Run on under its waves.
    const height = firstSection.offsetTop + 4;
    if (backdrop.offsetHeight !== height) backdrop.style.height = height + 'px';
    const box = element => {
      const r = element.getBoundingClientRect();
      return [r.left+scrollX, r.top+scrollY, r.width, r.height];
    };
    const print = box(document.querySelector('.bay canvas'));
    return {
      width:backdrop.clientWidth, height,
      frame:[print[0],print[1],print[2]/720],
      // Birds and stars dim behind these, so that the words stay easy to read.
      words:[document.querySelector('nav'), hero.firstElementChild, document.querySelector('.weather-caption')].flatMap(box)
    };
  }

  const glsl = `
    uniform vec2 area;
    uniform vec3 frame;
    uniform vec4 words[3];
    uniform float time, night;
    float hash(vec2 p){
      p=fract(p*vec2(.1031,.1030));
      p+=dot(p,p.yx+33.33);
      return fract((p.x+p.y)*p.x*7.13);
    }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float cloud(vec2 p){ return noise(p)*.57+noise(p*2.1+7.3)*.29+noise(p*4.3+2.9)*.14; }
    // 1 over the text, easing to 0 around it.
    float reading(vec2 at){
      float nearest=0.;
      for(int i=0;i<3;i++){
        vec2 away=max(words[i].xy-at,at-words[i].xy-words[i].zw);
        nearest=max(nearest,1.-smoothstep(0.,36.,max(away.x,away.y)));
      }
      return nearest;
    }

    vec3 heavens(vec2 at, vec2 sun){
      float v=at.y/area.y;
      // Coastal haze warms toward the horizon.
      vec3 day=mix(vec3(.56,.69,.77),vec3(.77,.82,.84),smoothstep(0.,.48,v));
      day=mix(day,vec3(.91,.90,.86),smoothstep(.34,.72,v));
      day=mix(day,vec3(.88,.84,.77),smoothstep(.66,1.02,v));
      vec3 dark=mix(vec3(.035,.067,.102),vec3(.080,.137,.192),smoothstep(0.,.62,v));
      dark=mix(dark,vec3(.15,.22,.27),smoothstep(.5,1.05,v));
      vec3 c=mix(day,dark,night);
      float reach=clamp(area.x*.2,170.,400.);
      float far=length((at-sun)*vec2(.85,1.));
      c+=(1.-c)*vec3(.97,.80,.42)*(1.-night)*.54*exp(-far*far/(reach*reach*1.35));
      c=mix(c,vec3(1.,.89,.72),(1.-night)*.54*exp(-far*far/(reach*reach*.38)));
      c+=night*vec3(.17,.20,.30)*exp(-far/(reach*.45));
      return c;
    }

    // A jittered star in each cell, with its own brightness and rhythm.
    float stars(vec2 at, float cell, float density, float size){
      vec2 id=floor(at/cell);
      float chance=hash(id+cell);
      if(chance>density) return 0.;
      vec2 spot=(id+.2+.6*vec2(hash(id+3.1),hash(id+7.7)))*cell;
      float r=length(at-spot);
      float radius=size*(.55+.75*hash(id+1.3));
      float wink=.62+.38*sin(time*(.6+2.2*hash(id+5.))+hash(id+2.)*6.28);
      return ((1.-smoothstep(radius*.45,radius,r))+.16*exp(-r/(radius*1.5)))*wink;
    }
    vec3 starlight(vec2 at, float hush){
      float v=at.y/area.y;
      // A faint band of the Milky Way climbs from lower left to upper right.
      vec2 slope=normalize(vec2(1.,-.36));
      vec2 q=at-area*vec2(.52,.40);
      vec2 lie=vec2(dot(q,slope),dot(q,vec2(-slope.y,slope.x)));
      lie.y+=34.*sin(lie.x/260.);
      float lane=exp(-lie.y*lie.y/9800.);
      float dust=cloud(lie/vec2(170.,62.)+3.)*.7+cloud(lie/vec2(46.,22.))*.3;
      vec3 c=mix(vec3(.12,.14,.28),vec3(.24,.19,.30),lane*dust)*lane*smoothstep(.25,.75,dust);
      c*=1.-smoothstep(.66,.98,v);
      float field=stars(at,23.,.30+.34*lane,1.0)*.62+stars(at,61.,.42,1.55)+stars(at+31.,173.,.4,2.3);
      vec3 tint=mix(vec3(.80,.87,1.),vec3(1.,.91,.76),hash(floor(at/61.)));
      return c+tint*field*(1.-smoothstep(.66,.98,v))*(1.-hush);
    }

    // High brushed streaks, far behind everything else.
    float wisps(vec2 at){
      vec2 q=vec2((at.x-time*5.)/330.+at.y/900.,at.y/44.+sin(at.x/310.)*.6);
      return smoothstep(.50,.83,cloud(q+cloud(q*.6)*1.1));
    }

    // Banks of cloud built from rounded puffs, painted in a few flat tones, far to near.
    vec4 bank(vec2 at, vec2 sun, int index){
      float i=float(index), depth=i/8.;
      float size=clamp(area.x*.115,74.,235.)*(.52+.72*depth)*(.85+.3*hash(vec2(i,2.)));
      float span=area.x+size*3.6;
      // Near banks pass overhead. Far ones sit small and low.
      vec2 home=vec2(mod(span*fract(i*.618+.07)+time*(3.5+8.5*depth),span)-size*1.8,
        area.y*(mix(.68,.24,depth)+.15*(fract(i*.382+.30)-.5)));
      vec2 q=(at-home)/size;
      if(abs(q.x)>1.6 || q.y<-1.15 || q.y>.3) return vec4(0.);
      q+=(vec2(noise(q*3.1+i*9.),noise(q*3.1+i*9.+40.))-.5)*.12;
      q+=(vec2(noise(q*10.+i*5.),noise(q*10.+i*5.+40.))-.5)*.055;
      float sum=0.;
      vec2 facing=vec2(0.);
      // A row of wide puffs along a level base, then a heap of smaller ones on top.
      for(int j=0;j<13;j++){
        float n=float(j);
        bool top=j>6;
        float t=top ? (n-9.5)/3. : (n-3.)/3.;
        float chance=hash(vec2(n+3.,i+11.));
        float big=top ? .17+.15*chance : (.37-.22*t*t)*(.8+.4*chance);
        vec2 center=top
          ? vec2(t*.60+.2*(hash(vec2(i,n+4.))-.5),-.40-.34*(1.-t*t)*hash(vec2(n+2.,i+1.)))
          : vec2(t*1.12,-big*.72);
        vec2 to=(q-center)/big;
        float weight=exp(-9.*length(to));
        sum+=weight;
        facing+=to*weight;
      }
      float rim=-log(sum+1e-12)/9.;
      float cover=1.-smoothstep(.88,1.,rim);
      cover*=1.-smoothstep(-.03,.10,q.y+.07*(noise(q*vec2(4.,7.)+i)-.5));
      if(cover<=0.) return vec4(0.);
      facing/=sum;
      vec2 ray=normalize(normalize(sun-at)*.55+vec2(0.,-.85));
      float lit=.60+.50*dot(facing,ray)-.40*smoothstep(-.50,.06,q.y);
      float tone=smoothstep(-.14,1.16,lit+.12*(noise(at*.06+i)-.5));
      float near=exp(-length(at-sun)/clamp(area.x*.2,170.,400.));
      vec3 shade=mix(vec3(.70,.80,.93),vec3(.97,.76,.68),min(1.,near*1.1+.35*smoothstep(.4,.75,at.y/area.y)));
      vec3 glow=mix(vec3(1.,1.,.99),vec3(1.,.95,.84),near);
      shade=mix(shade,mix(vec3(.095,.12,.30),vec3(.30,.33,.55),near),night);
      glow=mix(glow,mix(vec3(.27,.31,.53),vec3(.62,.66,.84),near*near),night);
      float far=mix(.30,.58,depth)*(1.-.22*night);
      return vec4(mix(shade,glow,tone),cover*far);
    }
  `;

  // ---------- birds ----------
  // Speed, size and count of each flock, its height, and where its first crossing
  // begins. Odd ones roost at night.
  const FLOCKS = [
    {v:14, size:11, n:3, y:.27, tone:.46, at:.60},
    {v:-19, size:16, n:4, y:.15, tone:.62, at:.71},
  ];
  const hash = (a,b) => Math.abs(Math.sin(a*38.17+b*521.71)*8327)%1;

  function birds(THREE, uniforms) {
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.ShaderMaterial({
      uniforms, transparent:true, depthTest:false, depthWrite:false, side:2,
      vertexShader:`
        uniform vec2 area;
        uniform float time, night;
        attribute vec4 flock, place;
        attribute vec2 look;
        varying vec2 at;
        varying float tone;
        void main(){
          float margin=420.;
          float span=area.x+margin*2.;
          float speed=flock.x, size=flock.y, seed=place.w;
          float way=sign(speed);
          float trip=time*speed/span+flock.w;
          float x=fract(trip)*span-margin;
          float lap=floor(trip);
          // Each crossing takes a slightly different line through the sky.
          float y=flock.z+34.*sin(lap*2.4+flock.w*9.)+16.*sin(x*.0052+flock.w*20.);
          vec2 home=vec2(x,y)+place.xy+size*vec2(.34*sin(time*.5+seed*50.),.26*sin(time*.71+seed*31.));

          // A few beats, then a glide on bowed wings. The tips trail the elbows.
          float effort=smoothstep(-.35,.25,sin(time*.62+seed*9.+flock.w*12.));
          float beat=time*(10.5-size*.11)+seed*23.;
          float inner=sin(beat)*effort, outer=sin(beat-1.)*effort;
          float s=position.x, a=abs(s);
          float lift=min(a,.44)*(.52+.85*inner)+max(a-.44,0.)*(-.22+1.15*outer);
          vec2 wing=vec2(s*(1.-.13*abs(outer)),-lift);
          wing.y+=position.y*(.17*pow(1.-a,.65)+.016);
          wing.x-=way*.16*a*a;
          vec2 body=vec2(way*position.x*.25,position.y*.066-.01);
          vec2 q=mix(wing,body,position.z);
          float bank=.14*sin(time*.45+seed*17.)+s*0.;
          q=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*q;
          at=home+q*size*.62*(1.-night*look.y);
          tone=look.x;
          gl_Position=vec4(at.x/area.x*2.-1.,1.-at.y/area.y*2.,0.,1.);
        }
      `,
      fragmentShader:`
        varying float tone;
        varying vec2 at;
        ${glsl}
        void main(){
          vec3 c=mix(mix(vec3(.45,.56,.68),vec3(.13,.19,.28),tone),vec3(.55,.61,.82),night);
          float a=mix(.45+.5*tone,.30+.22*tone,night)*(1.-.86*reading(at));
          gl_FragColor=vec4(c,a);
        }
      `
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;

    // Phones stack the picture under the text, so most birds gather above the bridge there.
    mesh.arrange = ({width,height,frame}) => {
      const position=[], flock=[], place=[], look=[];
      const narrow = width < 760;
      const scale = narrow ? .52 : Math.min(1.35,Math.max(1,width/1500));
      FLOCKS.forEach((f,k) => {
        const size = f.size*scale;
        const y = narrow ? frame[1]+frame[2]*480*(f.y*1.15-.06) : height*f.y+18;
        const start = f.at-openSky.START*f.v/(width+840);
        const way = Math.sign(f.v);
        for (let i=0;i<f.n;i++) {
          // A ragged V, with the odd straggler.
          const side = i%2 ? 1 : -1, rank = Math.ceil(i/2);
          const dx = -way*size*(rank*1.25+hash(i,k)*.9)*(hash(i+9,k)>.86 ? 1.7 : 1);
          const dy = side*size*(rank*.52+hash(i+4,k)*.55);
          const each = size*(.82+.36*hash(i+2,k));
          const push = (x,y2,body) => {
            position.push(x,y2,body);
            flock.push(f.v,each,y,start);
            place.push(dx,dy,0,hash(i+6,k+1));
            look.push(f.tone,k%2);
          };
          const steps = [-1,-.8,-.6,-.44,-.28,-.12,0,.12,.28,.44,.6,.8,1];
          for (let j=1;j<steps.length;j++) {
            const a=steps[j-1], b=steps[j];
            push(a,-.4,0); push(b,-.4,0); push(b,.6,0);
            push(a,-.4,0); push(b,.6,0); push(a,.6,0);
          }
          // Beak, back, belly and tail.
          const outline = [[1.15,0],[.6,-.8],[-.3,-.75],[-1.35,-.35],[-1.35,.35],[-.3,.85],[.6,.8]];
          for (let j=1;j<outline.length-1;j++) {
            for (const [x,y2] of [outline[0],outline[j],outline[j+1]]) push(x,y2,1);
          }
        }
      });
      geometry.dispose();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
      geometry.setAttribute('flock',new THREE.Float32BufferAttribute(flock,4));
      geometry.setAttribute('place',new THREE.Float32BufferAttribute(place,4));
      geometry.setAttribute('look',new THREE.Float32BufferAttribute(look,2));
    };
    return mesh;
  }

  measure();
  // Start partway in, where the clouds, birds and fog are already well placed.
  return {backdrop, hero, measure, glsl, birds, START:26};
})();
