/* JointSense knee viewer. Right knee mesh attribution and modifications: knee-credits.txt.
   No connection to the screening pipeline. Only the dashboard supplies live readings. */
(() => {
  'use strict';
  const rad = Math.PI / 180;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const valid = n => typeof n === 'number' && Number.isFinite(n);
  const disabled = flag => flag === false || flag === 0;
  const wrap = degrees => degrees - 360 * Math.round(degrees / 360);
  const paths = {
    cube: 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10m-4.5-17.5 9 5',
    reset: 'M3 11a9 9 0 1 1 2.6 7.3M3 4v7h7',
    spin: 'M10 6l4-3m-4 3 4 3M10 6C4 6 1 10 2 13c.8 3 5 5 10 5m2-12c5 .3 9 3.5 8 7-.6 2-2.5 3.5-5 4.4M10 15l4 3-4 3',
    wire: 'M12 2 2 9l4 11h12l4-11L12 2Zm0 0L6 20 22 9H2l16 11-6-18Z',
    expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
    shrink: 'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5',
    play: 'm7 4 13 8-13 8Z', pause: 'M7 5h3v14H7Zm7 0h3v14h-3Z',
    label: 'M3 4h9l9 9-8 8-10-10V4Zm5 3v2',
    sensor: 'M9 8a6 6 0 0 0 0 8m6-8a6 6 0 0 1 0 8M6 4a10 10 0 0 0 0 16M18 4a10 10 0 0 1 0 16M12 11v2',
    wave: 'M2 12h4l3-8 5 16 3-8h5',
    temp: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 9v8',
    angle: 'M21 19H3L16 4M9 12q4 3 4 7'
  };
  const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[key] + '"/></svg>';
  const tool = (key, name) => '<button type="button" data-tool="' + key +
    '" aria-label="' + name + '" title="' + name + '">' + icon(key) + '</button>';
  const markup = `
    <div class="kr-heading">
      <h2>${icon('cube')}Knee biomechanics</h2>
      <div class="kr-style" role="group" aria-label="Model appearance">
        <button type="button" data-tool="scan" aria-pressed="true">Scan</button>
        <button type="button" data-tool="bone" aria-pressed="false">Natural</button>
      </div>
    </div>
    <div class="kr-stage">
      <div class="kr-orbit" aria-hidden="true"></div>
      <canvas id="knee-canvas" tabindex="0" aria-label="Right knee. Drag to orbit, pinch or scroll to zoom. Keyboard arrows rotate, plus and minus zoom, Home resets."></canvas>
      <svg class="kr-leaders" aria-hidden="true"></svg>
      <div class="kr-reading">
        <div class="kr-signal"><i></i><span>Preview</span></div>
        <strong>48°</strong><small>Flexion</small>
      </div>
      <div class="kr-rail">
        ${tool('expand','Full screen')}${tool('reset','Reset camera')}
        ${tool('spin','Auto-rotate')}${tool('wire','Wireframe')}
      </div>
      <div class="kr-layers">
        <button type="button" data-tool="label" aria-pressed="true">${icon('label')}Labels</button>
        <button type="button" data-tool="sensor" aria-pressed="false">${icon('sensor')}Sensors</button>
      </div>
      <span class="kr-side">Right knee</span>
      <p class="kr-loading" role="status">Preparing 3D model…</p>
    </div>
    <div class="kr-playback">
      ${tool('play','Play flexion preview')}
      <span>0°</span><input type="range" min="0" max="135" step="1" value="48" aria-label="Preview knee flexion"><span>135°</span>
    </div>
    <div class="kr-telemetry">
      <div>${icon('angle')}<span>Joint angle</span><b id="hud-angle">—</b></div>
      <div>${icon('temp')}<span>Temperature</span><b id="hud-temp">—</b></div>
      <div>${icon('wave')}<span>Crepitus</span><b id="hud-crep">—</b></div>
    </div>
    <footer><span>Drag to rotate · Pinch or scroll to zoom</span>
      <a href="knee-credits.txt" target="_blank" rel="noopener" title="BodyParts3D, © The Database Center for Life Science · CC BY-SA 2.1 Japan">BodyParts3D · CC BY-SA</a>
    </footer>`;

  // A local, version-matched Three.js build keeps the viewer independent of CDNs.
  function loadRenderer() {
    if (window.KneeThree) return Promise.resolve(window.KneeThree);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/knee-three-128.min.js';
      script.onload = () => resolve(window.KneeThree);
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  // Relative bone translations in mm, sampled every 15 degrees of flexion.
  // The contact envelope of these meshes sets tibial clearance. A constant-length
  // tendon approximation guides the patella along the anterior femoral groove.
  // Columns: shank Y,Z and patellar centre X,Y,Z, in the fixed femoral frame.
  const track = [
    [-3.70, 0,    -8,    26.95, 40.65], [-2.36,-5.68, -6.36,17.84,38.21],
    [-0.32,-10.08,-4.73,  9.44, 34.66], [0.90,-14.69,-3.09,1.16,28.16],
    [2.57,-19.73,-2,-4.74,19.03], [5.57,-24.57,-2,-6.60,8.78],
    [10.00,-28.57,-2,-7.09,-0.44], [15.79,-32.01,-2,-5.30,-9.54],
    [22.86,-33.89,-2,-2.19,-17.93], [30.70,-33.63,-2,3.16,-25.07],
    [38.76,-30.99,-2,9.48,-32.06]
  ];

  function sampleTrack(degrees) {
    const step = clamp(degrees, 0, 150) / 15;
    const i = Math.min(9, Math.floor(step)), f = step - i;
    return track[i].map((a, j) => a + f * (track[i + 1][j] - a));
  }

  function decode(payload) {
    const { flex = {}, imu = {}, temperature = {}, microphone = {} } = payload.sensors || {};
    const raw = flex.flex_angle_deg ?? imu.knee_angle_deg;
    const ref = payload.angle_ref ?? flex.angle_ref;
    const stand = ref === 180 || (ref == null && raw > 142);
    const bend = valid(flex.knee_bend_deg) ? flex.knee_bend_deg : stand ? 180 - raw : raw;
    const tracked = !disabled(imu.imu_pair_ok) && valid(raw) && valid(bend) && raw >= 0 && raw <= 180 &&
      bend >= 0 && bend <= 180 && !disabled(flex.flex_calibrated);
    const paired = !disabled(imu.imu_ok) && !disabled(imu.imu_pair_ok);
    const angle = axis => {
      const v = imu['thigh_' + axis] ?? imu[axis] ?? payload[axis];
      return paired && valid(v) ? v : 0;
    };
    const difference = axis => {
      const lo = imu['shank_' + axis], hi = imu['thigh_' + axis];
      return paired && valid(lo) && valid(hi) ? wrap(lo - hi) : 0;
    };
    const t = temperature.joint_temp_c, score = microphone.crepitus_score;
    return {
      tracked, bend, raw,
      pitch: angle('pitch') * (stand ? -1 : 1), roll: angle('roll'), yaw: angle('yaw'),
      varus: clamp(difference('roll') * .45, -6, 6),
      twist: clamp(difference('yaw') * .35, -14, 14),
      temp: !disabled(temperature.temp_valid) && valid(t) ? t : null,
      sound: !disabled(microphone.mic_ok) && valid(score) ? score : null
    };
  }

  const vertex = `
    varying vec3 local, n; varying float normalY;
    void main(){
      local = position; normalY=normal.y;
      vec4 p = modelViewMatrix * vec4(position,1.);
      n = normalMatrix * normal;
      gl_Position = projectionMatrix * p;
    }`;
  // Object-space granulation and grazing light follow the surface during rotation.
  const fragment = `
    varying vec3 local, n; varying float normalY;
    uniform float scan, kind;
    uniform vec3 cartilage;
    float hash(vec3 p) {
      p = fract(p * vec3(.1031,.1030,.0973));
      p += dot(p,p.yxz+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise3(vec3 p){
      vec3 cell=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 k=vec2(0.,1.);
      return mix(mix(mix(hash(cell),hash(cell+k.yxx),f.x),
                     mix(hash(cell+k.xyx),hash(cell+k.yyx),f.x),f.y),
                 mix(mix(hash(cell+k.xxy),hash(cell+k.yxy),f.x),
                     mix(hash(cell+k.xyy),hash(cell+k.yyy),f.x),f.y),f.z);
    }
    void main(){
      vec3 N=normalize(n);
      if (!gl_FrontFacing) N=-N;
      float rim=pow(1.-abs(N.z),2.);
      float light=clamp(dot(N,normalize(vec3(-.55,.77,.63)))*.5+.5,0.,1.);
      float bounce=max(dot(N,normalize(vec3(.8,-.5,.24))),0.);
      float broad=noise3(local*.18);
      float grain=hash(floor(local*3.6));
      float grit=noise3(local*1.35);
      float pore=pow(max(0.,grain*.75+grit*.25),9.);
      float s=kind==0.?1.:.65;
      vec3 frost=mix(vec3(.008,.066,.104),vec3(.21,.56,.69),light*light*light);
      frost+=vec3(.08,.38,.46)*(bounce*.5 + broad*.18);
      frost+=vec3(.74,1.,1.)*(rim*1.12+pow(1.-abs(N.z),.75)*.14);
      frost+=vec3(.84,1.,1.)*(pore*.74+(grain-.53)*.095+(grit-.5)*.135)*s;
      vec3 ivory=mix(vec3(.24,.139,.087),vec3(1.,.974,.895),pow(light,1.26));
      ivory+=vec3(.24,.33,.38)*bounce*.42+vec3(.24,.35,.37)*rim*.59;
      ivory+=((broad-.5)*.075+(grit-.5)*.08+(grain-.5)*.038-pore*.14)*s;
      float shadow=1.;
      if(kind==0.) {
        // Darken the joint recesses and add a thin, cool articular highlight.
        float top=step(0.,local.y);
        float contact=abs(local.y-mix(-2.,4.,top));
        float recess=1.-smoothstep(0.,19.,contact);
        shadow-=recess*.26;
        float sheen=recess*recess*max(0.,(1.-2.*top)*normalY);
        frost=mix(frost,vec3(.64,.97,1.),sheen*.65);
        ivory=mix(ivory,vec3(.78,.89,.91),sheen*.7);
      }
      if(kind==1.){
        frost=mix(frost,vec3(.013,.30,.33),.18)+vec3(.0,.15,.09);
        ivory+=vec3(.04,.0,-.055);
      } else if(kind==2.){
        frost=cartilage*(.44+light*.43)+rim*.8;
        ivory=mix(vec3(.62,.75,.81),cartilage,.24)*(.56+.58*light)+rim*.28;
      }
      vec3 col=mix(ivory,frost,scan)*shadow;
      float fade=smoothstep(99.,163.,abs(local.y));
      col=mix(col,vec3(.018,.15,.206),fade);
      if(grain<fade*.96)discard;
      gl_FragColor=vec4(col,1.);
    }`;

  function buildSkeleton(T, model, pivot) {
    const V = T.Vector3;
    const group = parent => {const g = new T.Group(); parent.add(g); return g;};
    const shank = group(pivot), cap = group(pivot);
    const scan = { value: 1 }, cartilage = { value: new T.Color(.27,.98,.91) };
    const surfaces = [], halos = [];
    function material(kind) {
      const mat = new T.ShaderMaterial({
        uniforms: {scan, cartilage, kind: {value: kind}}, vertexShader: vertex,
        fragmentShader: fragment, side: T.DoubleSide
      });
      surfaces.push(mat);
      return mat;
    }
    const bone = material(0), kneecap = material(1), meniscus = material(2);
    const glow = new T.ShaderMaterial({
      transparent: true, side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false,
      vertexShader: `varying float edge;
        void main(){
          edge=abs(normalize(normalMatrix*normal).z)+smoothstep(98.,155.,abs(position.y));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.8,1.);
        }`,
      fragmentShader: `varying float edge;
        void main(){gl_FragColor=vec4(.17,.85,1.,.25*(1.-smoothstep(.02,.60,edge)));}`
    });
    for (const name of ['Femur','Tibia','Fibula','Patella']) {
      const geo = model.getObjectByName(name).geometry;
      geo.scale(1000,1000,1000);
      if (name === 'Patella') geo.translate(8,-16,-36);
      const parent = name === 'Patella' ? cap : name === 'Femur' ? pivot : shank;
      const mesh = new T.Mesh(geo, name === 'Patella' ? kneecap : bone);
      mesh.name = name;
      const halo = new T.Mesh(geo,glow);
      parent.add(mesh, halo);
      halos.push(halo);
    }
    // Paired crescent wedges remain seated on the tibial plateau.
    for (const sign of [-1,1]) {
      const pts = [], faces = [];
      // Heights sampled from the medial and lateral rims of this tibia.
      const heights = sign<0 ?
        [3.5,.7,-1.7,-2.9,-2.6,-1.7,-.6,.6,1.8,2.5,2.4,2.1,2,1.2,1,-.6,-.5] :
        [-2.9,-6.4,-7.9,-9.2,-9.9,-9.5,-9,-7.6,-5.7,-3.2,-1.1,-.2,.2,.3,.3,.9,2.1];
      const sections = 64, sides = 16;
      for (let i=0; i<=sections; i++) {
        const f=i/sections, a=(f-.5)*Math.PI*(sign<0?1.70:1.48);
        const taper=Math.pow(Math.sin(Math.PI*f),.52);
        const ix=Math.min(15,Math.floor(f*16));
        const bed=heights[ix]+(heights[ix+1]-heights[ix])*(f*16-ix);
        for (let j=0; j<sides; j++) {
          const b=j*2*Math.PI/sides;
          const r=taper*Math.cos(b), z=(sign<0?2:-4)+Math.sin(a)*((sign<0?17:19)+r*4);
          const x=sign*(18+((sign<0?12:12.5)+r*4.9)*Math.cos(a));
          const y=bed+1.75*taper+taper*Math.sin(b)*(2.24+.93*r)+r*.88;
          pts.push(x,y,z);
          if (i>0) {
            const u=i*sides+j, v=i*sides+(j+1)%sides;
            faces.push(u-sides,v-sides,u,v-sides,v,u);
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      geo.setIndex(faces);geo.computeVertexNormals();
      const wedge=new T.Mesh(geo,meniscus);
      wedge.name=sign<0?'Lateral meniscus':'Medial meniscus';
      shank.add(wedge);
    }

    // Ribbon bundles have separate insertion sites on moving bones. The final
    // point follows the local frame of the shank or patella on each pose.
    const tendons=group(pivot), bundles=[];
    const fibre=new T.ShaderMaterial({
      transparent:true, side:T.DoubleSide, depthWrite:false, uniforms:{scan},
      vertexShader:`varying vec2 tex;varying vec3 N;void main(){
        N=normalMatrix*normal;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`varying vec2 tex;varying vec3 N;uniform float scan;
        void main(){
          float threads=pow(abs(sin(65.*tex.x+sin(tex.y*6.)*.35)),5.);
          float shade=.6+.38*abs(normalize(N).z);
          vec3 color=mix(vec3(.96,.88,.78),vec3(.43,.96,1.),scan);
          gl_FragColor=vec4(color*shade+threads*.12,mix(.83,.14,scan)+threads*.23);
        }`
    });
    function bundle(name, from, to, lateral, width, bow) {
      const g=new T.PlaneGeometry(1,1,1,14);
      const mesh=new T.Mesh(g,fibre);
      mesh.frustumCulled=false;
      mesh.name=name;tendons.add(mesh);
      bundles.push({g,from,to,lateral:new V(...lateral),width,bow:new V(...bow)});
    }
    const at=(parent,x,y,z)=>() => new V(x,y,z).applyQuaternion(parent.quaternion).add(parent.position);
    const fixed=(x,y,z)=>() => new V(x,y,z);
    bundle('Patellar tendon',at(cap,0,-13,2),at(shank,-9,-34,33),[1,0,0],18,[0,0,3]);
    bundle('Quadriceps tendon',at(cap,0,11,5),fixed(-10,108,38),[1,0,0],25,[0,0,9]);
    bundle('Anterior cruciate ligament',fixed(-9,19,-10),at(shank,0,2,11),[1,0,0],8,[0,0,1]);
    bundle('Posterior cruciate ligament',fixed(8,19,0),at(shank,3,-6,-21),[1,0,0],9,[0,0,-1]);
    bundle('Lateral collateral ligament',fixed(-37,29,-6),at(shank,-44,-24,-14),[0,0,1],6,[-4,0,0]);
    bundle('Medial collateral ligament',fixed(40,30,2),at(shank,24,-41,4),[0,0,1],15,[11,0,0]);

    function positionBundles() {
      for (const {g,from,to,lateral,width,bow} of bundles) {
        const a=from(),b=to(),vertices=g.attributes.position;
        const axis=b.clone().sub(a).normalize();
        const side=lateral.clone().addScaledVector(axis,-axis.dot(lateral)).normalize();
        for(let i=0;i<=14;i++) {
          const t=i/14;
          const mid=a.clone().lerp(b,t).addScaledVector(bow,4*t*(1-t));
          const half=width*(.5-.075*Math.sin(t*Math.PI));
          for(let j=0;j<2;j++) {
            const p=mid.clone().addScaledVector(side,j?half:-half);
            vertices.setXYZ(2*i+j,p.x,p.y,p.z);
          }
        }
        vertices.needsUpdate=true;
        g.computeVertexNormals();
      }
    }

    let lastPose=[];
    function pose(deg, twist, varus) {
      if(deg===lastPose[0] && twist===lastPose[1] && varus===lastPose[2])return;
      lastPose=[deg,twist,varus];
      const [y,z,cx,cy,cz]=sampleTrack(deg);
      shank.rotation.set(deg*rad,twist*rad,varus*rad,'XZY');
      shank.position.set(0,y,z);
      cap.rotation.x=.65*deg*rad;
      cap.position.set(cx,cy,cz);
      positionBundles();
    }

    const markers = [
      [pivot,[-18,63,5],'Femur'],[cap,[0,0,7],'Patella'],
      [shank,[-38,-39,-13],'Fibula'],[shank,[-6,-50,21],'Tibia']
    ];
    const bands = [makeBand(T,pivot,-8,85,15,56),makeBand(T,shank,-11,-66,2,49)];
    const pulse=new T.Mesh(new T.RingGeometry(56,56.9,96),
      new T.MeshBasicMaterial({color:0xffb470,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false}));
    pulse.rotation.x=Math.PI/2;pivot.add(pulse);
    function display(isScan,wire,sensors) {
      scan.value=Number(isScan);
      surfaces.forEach(m=>{m.wireframe=wire;});
      halos.forEach(m=>{m.visible=isScan&&!wire;});
      bands.forEach(m=>{m.visible=sensors;});
      tendons.visible=!wire;
    }
    function signal(temp, intensity) {
      const hot=valid(temp)?clamp((temp-33.5)/3,0,1):0;
      cartilage.value.setRGB(.27+.73*hot,.98-.68*hot,.91-.60*hot);
      pulse.visible=intensity>0;
      pulse.scale.setScalar(1+(1-intensity)*.45);
      pulse.material.opacity=intensity*.72;
    }
    return {pose,display,signal,markers};
  }

  function makeBand(T,parent,x,y,z,radius) {
    const band=new T.Group();
    band.position.set(x,y,z); parent.add(band);
    const strap=new T.Mesh(new T.CylinderGeometry(radius,radius,13,80,1,true),
      new T.MeshStandardMaterial({color:0x245466,roughness:.65,transparent:true,opacity:.65,side:T.DoubleSide}));
    band.add(strap);
    for (const offset of [-6.3,6.3]) {
      const seam=new T.Mesh(new T.TorusGeometry(radius,.48,8,80),
        new T.MeshBasicMaterial({color:0x76c7cf}));
      seam.rotation.x=Math.PI/2;seam.position.y=offset;band.add(seam);
    }
    const pod=new T.Group();pod.rotation.y=-.69;band.add(pod);
    const shape=new T.Shape();
    shape.moveTo(-10,-5);shape.lineTo(10,-5);shape.quadraticCurveTo(13,-5,13,-2);
    shape.lineTo(13,2);shape.quadraticCurveTo(13,5,10,5);shape.lineTo(-10,5);
    shape.quadraticCurveTo(-13,5,-13,2);shape.lineTo(-13,-2);shape.quadraticCurveTo(-13,-5,-10,-5);
    const device=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:4,bevelSize:1.2,bevelThickness:1,bevelSegments:4}),
      new T.MeshStandardMaterial({color:0x172d3e,metalness:.24,roughness:.4}));
    device.position.z=radius-1.5;pod.add(device);
    const light=new T.Mesh(new T.BoxGeometry(9,1.35,.7),
      new T.MeshBasicMaterial({color:y>0?0x65ffe0:0x7dbfff}));
    light.position.z=radius+3.6;pod.add(light);
    return band;
  }

  function labelsFor(el, markers, T) {
    const labels=markers.map(([frame,point,name])=>{
      const tag=document.createElementNS('http://www.w3.org/2000/svg','g');
      tag.innerHTML='<path/><circle r="6"/><circle r="2.3"/><text>'+name+'</text>';
      el.appendChild(tag);
      return {frame, p:new T.Vector3(...point), tag};
    });
    return (camera,w,h)=>{
      const small=w<425;
      const font=small?11:12;
      const gutter=small?12:Math.max(26,w*.073);
      const margin=Math.min(w*.245,210);
      const left=Math.max(gutter,w*.5-margin-96), right=w-left;
      camera.updateMatrixWorld();
      for(const [i,{frame,p,tag}] of labels.entries()){
        const pos=frame.localToWorld(p.clone()).project(camera);
        const x=(pos.x+1)*w/2,y=(1-pos.y)*h/2;
        const isLeft=i%2===0;
        const textX=isLeft?left:right;
        const end=textX+(isLeft?1:-1)*(font*(i===1?4.2:3.75));
        const textY=h*[.34,small ? .47 : .435,.68,.708][i];
        const [path,outer,inner,text]=tag.children;
        const show=x>6&&x<w-6&&y>5&&y<h-5&&(isLeft?x>end+7:x<end-7);
        tag.style.display=show?'':'none';
        if(!show)continue;
        const kink=end+(x-end)*.54;
        path.setAttribute('d',`M${x} ${y}L${kink} ${textY}H${end}`);
        for (const circle of [outer,inner]) {
          circle.setAttribute('cx',x);circle.setAttribute('cy',y);
        }
        text.setAttribute('x',textX);
        text.setAttribute('y',textY+4);
        text.setAttribute('font-size',font);
        text.setAttribute('text-anchor',isLeft?'start':'end');
      }
    };
  }

  // Same meshes, camera and controls on devices where WebGL is disabled.
  // Orthographic projection lets us interpolate depth and lighting in screen space.
  function softwareRenderer(T, canvas) {
    const ctx=canvas.getContext('2d');
    let frame,depth,width,height;
    const vp=new T.Matrix4(),mvp=new T.Matrix4(),normal=new T.Matrix4();
    const projected=new WeakMap();
    function paint(mesh) {
      if(!mesh.isMesh || mesh.material.side===T.BackSide) return;
      const {geometry:g, material:mat}=mesh;
      const mode=mat.uniforms?.kind?.value;
      const scan=mat.uniforms?.scan?.value;
      const pos=g.attributes.position, normals=g.attributes.normal;
      // Extruded wearable housings use consecutive vertex triples. The
      // bone meshes and bands use an explicit index buffer instead.
      const indices=g.index?.array, count=pos.count;
      const elementCount=indices?.length ?? count;
      mvp.multiplyMatrices(vp,mesh.matrixWorld);
      normal.multiplyMatrices(cameraInverse,mesh.matrixWorld);
      const m=mvp.elements, n=normal.elements;
      let v=projected.get(mesh);
      if(!v){v=new Float32Array(count*6);projected.set(mesh,v);}
      const color=mat.uniforms?.cartilage?.value ?? mat.color;
      const alpha=mat.transparent?mat.opacity:1;
      if(!alpha)return;
      for(let i=0;i<count;i++){
        const j=i*6, x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
        v[j]=(m[0]*x+m[4]*y+m[8]*z+m[12]+1)*width*.5;
        v[j+1]=(1-m[1]*x-m[5]*y-m[9]*z-m[13])*height*.5;
        v[j+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
        const a=normals.getX(i), b=normals.getY(i), c=normals.getZ(i);
        const nx=n[0]*a+n[4]*b+n[8]*c, ny=n[1]*a+n[5]*b+n[9]*c;
        const nz=Math.min(1,Math.abs(n[2]*a+n[6]*b+n[10]*c));
        const light=clamp(.48-.26*nx+.34*ny+.26*nz,.08,1), rim=(1-nz)**2;
        if(mode===2){
          const s=135+90*light;
          v[j+3]=s*color.r+45;v[j+4]=s*color.g;v[j+5]=s*color.b;
        } else if(mode!==undefined && scan) {
          const t=light*light;
          v[j+3]=8+53*t+184*rim;v[j+4]=34+105*t+230*rim+mode*28;v[j+5]=48+139*t+246*rim;
        } else if(mode!==undefined){
          v[j+3]=69+186*light;v[j+4]=44+203*light;v[j+5]=31+196*light;
        } else if(!color){
          const s=scan?100:206;
          v[j+3]=s;v[j+4]=s+30;v[j+5]=s+36;
        } else {
          v[j+3]=255*color.r;v[j+4]=255*color.g;v[j+5]=255*color.b;
        }
      }
      const data=frame.data;
      for(let i=0;i<elementCount;i+=3){
        const a=(indices ? indices[i] : i)*6;
        const b=(indices ? indices[i+1] : i+1)*6;
        const c=(indices ? indices[i+2] : i+2)*6;
        const x=v[a],y=v[a+1],bx=v[b]-x,by=v[b+1]-y,cx=v[c]-x,cy=v[c+1]-y;
        const det=bx*cy-cx*by;
        if(Math.abs(det)<.01)continue;
        const x0=Math.max(0,Math.ceil(x+Math.min(0,bx,cx))),x1=Math.min(width-1,x+Math.max(0,bx,cx));
        const y0=Math.max(0,Math.ceil(y+Math.min(0,by,cy))),y1=Math.min(height-1,y+Math.max(0,by,cy));
        for(let py=y0;py<=y1;py++){
          for(let px=x0;px<=x1;px++){
            const u=((px-x)*cy-(py-y)*cx)/det, q=((py-y)*bx-(px-x)*by)/det, w=1-u-q;
            if(u<0||q<0||w<0||(mat.wireframe&&Math.min(u,q,w)>.043))continue;
            const at=py*width+px,d=w*v[a+2]+u*v[b+2]+q*v[c+2];
            if(depth[at]<=d)continue;
            depth[at]=d;
            const opacity=color ? alpha : scan ? .2 : .8;
            const outAlpha=opacity+(1-opacity)*data[at*4+3]/255;
            const mix=opacity/outAlpha;
            const seed=Math.imul(at,1597334677);
            const grain=((Math.imul(seed^(seed>>>16),2246822507)>>>16)/65535-.47)*(scan?60:9);
            for(let channel=0;channel<3;channel++){
              const j=3+channel,k=at*4+channel;
              data[k]=data[k]*(1-mix)+mix*(w*v[a+j]+u*v[b+j]+q*v[c+j]+grain);
            }
            data[at*4+3]=255*outAlpha;
          }
        }
      }
    }
    const cameraInverse=new T.Matrix4();
    return {
      setSize(w,h){
        const ratio=Math.min(1.5,Math.sqrt(750000/(w*h)));
        width=canvas.width=Math.round(w*ratio); height=canvas.height=Math.round(h*ratio);
        frame=ctx.createImageData(width,height);depth=new Float32Array(width*height);
      },
      render(scene,camera){
        scene.updateMatrixWorld();camera.updateMatrixWorld();
        cameraInverse.copy(camera.matrixWorldInverse);
        vp.multiplyMatrices(camera.projectionMatrix,cameraInverse);
        frame.data.fill(0);depth.fill(Infinity);
        scene.traverseVisible(paint);
        ctx.putImageData(frame,0,0);
      }
    };
  }

  function mount(host) {
    if (!host) return;
    host.innerHTML=markup;
    const $=s=>host.querySelector(s);
    const stage=$('.kr-stage'),canvas=$('canvas'),loading=$('.kr-loading');
    const btn=key=>$('[data-tool="'+key+'"]');
    const controls=host.querySelectorAll('button,input');
    const range=$('input'), leaders=$('.kr-leaders');
    let live=null, timeout, preview=48, playing=false, phase=0;
    let isScan=true, wire=false, spin=false, sensors=false, labels=true;
    let visible=true, pending=false, draw=null, pulseStart=-Infinity;
    controls.forEach(b=>{b.disabled=true;});

    function invalidate(){
      if (!draw || pending || !visible || document.hidden) return;
      pending=true;
      requestAnimationFrame(time=>{pending=false;if (visible&&!document.hidden) draw(time);});
    }
    function press(key,active){btn(key).setAttribute('aria-pressed',String(active));}
    function setPlay(on) {
      playing=on;
      btn('play').innerHTML=icon(on?'pause':'play');
      const name=(on?'Pause':'Play')+' flexion preview';
      btn('play').title=name;
      btn('play').setAttribute('aria-label',name);
      if (on) phase=Math.acos(1-2*preview/135);
      invalidate();
    }
    function readout() {
      const bend=live?.tracked?live.bend:preview;
      $('.kr-reading strong').textContent=live&&!live.tracked?'—':Math.round(bend)+'°';
      range.value=Math.round(preview);
      range.style.setProperty('--fill',preview/135*100+'%');
    }
    function hud() {
      host.classList.toggle('kr-live',!!live);
      $('.kr-signal span').textContent=live ? (live.tracked?'Live':'No angle') : 'Preview';
      $('.kr-playback').hidden=!!live;
      $('#hud-angle').textContent=live?.tracked?Math.round(live.raw)+'°':'—';
      $('#hud-temp').textContent=valid(live?.temp)?live.temp.toFixed(1)+' °C':'—';
      $('#hud-crep').textContent=valid(live?.sound)?live.sound.toFixed(2):'—';
      readout();invalidate();
    }
    function disconnect() {
      clearTimeout(timeout);
      if (!live) return;
      live=null; pulseStart=-Infinity;hud();
    }
    function update(payload) {
      const reading=decode(payload);
      if (!payload.sensors) return;
      if(playing)setPlay(false);
      const now=performance.now();
      if (reading.sound>.35 && now-pulseStart>850) pulseStart=now;
      live=reading;
      clearTimeout(timeout);
      timeout=setTimeout(disconnect,6000);
      hud();
    }

    async function setup() {
      const T=await loadRenderer();
      const options={alpha:true,antialias:true,powerPreference:'low-power'};
      const context=canvas.getContext('webgl2',options) || canvas.getContext('webgl',options);
      const renderer=context ? new T.WebGLRenderer({canvas,context,...options}) : softwareRenderer(T,canvas);
      renderer.setPixelRatio?.(Math.min(window.devicePixelRatio||1,2));
      const scene=new T.Scene();
      const camera=new T.OrthographicCamera(-100,100,100,-100,1,1800);
      const root=new T.Group(),pivot=new T.Group();
      root.add(pivot);scene.add(root);
      pivot.position.set(0,-11,0);
      scene.add(new T.HemisphereLight(0xe7f9ff,0x395366,1.2));
      const key=new T.DirectionalLight(0xe1fcff,1.7);
      key.position.set(-3,5,4);scene.add(key);
      const model=await new T.GLTFLoader().loadAsync('knee.glb');
      const anatomy=buildSkeleton(T,model.scene,pivot);
      const writeLabels=labelsFor(leaders,anatomy.markers,T);
      const orbit=new T.OrbitControls(camera,canvas);
      orbit.minZoom=.55;orbit.maxZoom=3.8;
      orbit.autoRotateSpeed=1.4;
      orbit.enableDamping=false;
      function reset() {
        camera.position.set(-410,34,145);
        camera.zoom=1;
        orbit.target.set(0,0,0);
        camera.updateProjectionMatrix();
        spin=orbit.autoRotate=false;
        press('spin',false);orbit.update();invalidate();
      }
      reset();
      orbit.addEventListener('change',invalidate);
      orbit.addEventListener('start',()=>{spin=orbit.autoRotate=false;press('spin',false);});
      let w=0,h=0;
      function resize(){
        w=stage.clientWidth;h=stage.clientHeight;
        if(!w||!h)return;
        const scale=Math.max(193/h,195/w);
        camera.left=-w*scale/2;camera.right=-camera.left;
        camera.top=h*scale/2;camera.bottom=-camera.top;
        camera.updateProjectionMatrix();
        renderer.setSize(w,h,false);
        invalidate();
      }
      new ResizeObserver(resize).observe(stage);
      resize();

      function mode(){
        anatomy.display(isScan,wire,sensors);
        $('.kr-orbit').hidden=!isScan||wire;
        leaders.style.display=labels?'':'none';
        for (const [key,on] of Object.entries({scan:isScan,bone:!isScan,wire,sensor:sensors,label:labels,spin})) press(key,on);
        invalidate();
      }
      btn('scan').onclick=()=>{isScan=true;mode();};
      btn('bone').onclick=()=>{isScan=false;mode();};
      btn('label').onclick=()=>{labels=!labels;mode();};
      btn('sensor').onclick=()=>{sensors=!sensors;mode();};
      btn('wire').onclick=()=>{wire=!wire;mode();};
      btn('reset').onclick=reset;
      btn('spin').onclick=()=>{spin=!spin;orbit.autoRotate=spin;mode();};
      btn('play').onclick=()=>{if(!live)setPlay(!playing);};
      range.oninput=()=>{
        if(live)return;
        if(playing)setPlay(false);
        preview=Number(range.value);
        readout();invalidate();
      };
      function expanded(){
        const maximized=!!(document.fullscreenElement===host || host.classList.contains('kr-max'));
        btn('expand').innerHTML=icon(maximized?'shrink':'expand');
        btn('expand').setAttribute('aria-label',maximized?'Exit full screen':'Full screen');
        btn('expand').title=btn('expand').getAttribute('aria-label');
        resize();
      }
      btn('expand').onclick=async()=>{
        if(document.fullscreenElement===host)await document.exitFullscreen();
        else if(host.classList.contains('kr-max'))host.classList.remove('kr-max');
        else {
          try{await host.requestFullscreen();}
          catch{host.classList.add('kr-max');}
        }
        expanded();
      };
      document.addEventListener('fullscreenchange',expanded);
      document.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&host.classList.contains('kr-max')){
          host.classList.remove('kr-max');expanded();
        }
      });
      canvas.addEventListener('keydown',event=>{
        const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[event.key];
        if(delta){
          const v=camera.position.clone().sub(orbit.target);
          const polar=clamp(Math.acos(v.y/v.length())+delta[1]*.14,.01,Math.PI-.01);
          camera.position.setFromSphericalCoords(v.length(),polar,Math.atan2(v.x,v.z)+delta[0]*.14).add(orbit.target);
        }else if(['+','=','-'].includes(event.key)){
          camera.zoom=clamp(camera.zoom*(event.key==='-' ? .9 : 1.11),orbit.minZoom,orbit.maxZoom);
          camera.updateProjectionMatrix();
        }else if(event.key==='Home')reset();
        else return;
        event.preventDefault();orbit.update();invalidate();
      });

      let last=0, current={bend:48,pitch:-24,roll:0,yaw:0,twist:0,varus:0};
      draw=time=>{
        if(!w||!h)return;
        const dt=clamp((time-last)/1000,.001,.06);last=time;
        if(playing){
          phase+=dt*1.12;
          preview=67.5*(1-Math.cos(phase));
          readout();
        }
        // Hold the last pose if the angle sensor drops out but other data still arrives.
        const target=live ? (live.tracked ? live : current)
          : {bend:preview,pitch:-preview*.5,roll:0,yaw:0,twist:0,varus:0};
        let moving=false;
        for(const field in current){
          const diff=wrap(target[field]-current[field]);
          if(!live||Math.abs(diff)<.06) current[field]=target[field];
          else {current[field]+=diff*(1-Math.exp(-dt*19));moving=true;}
        }
        const {pitch,roll,yaw,bend,twist,varus}=current;
        root.rotation.set(pitch*rad,yaw*rad,roll*rad);
        anatomy.pose(clamp(bend,0,150),twist,varus);
        if (spin) orbit.autoRotateSpeed=1.4*dt*60;
        const pulse=clamp(1-(time-pulseStart)/820,0,1);
        anatomy.signal(live?.temp,pulse);
        orbit.update();
        renderer.render(scene,camera);
        if(labels)writeLabels(camera,w,h);
        if(playing||spin||moving||pulse>0)invalidate();
      };
      controls.forEach(b=>{b.disabled=false;});
      mode();hud();
      loading.hidden=true;
      document.addEventListener('visibilitychange',invalidate);
      new IntersectionObserver(entries=>{
        visible=entries[0].isIntersecting;
        if(visible)invalidate();
      }).observe(stage);
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();loading.hidden=false;loading.textContent='Restoring 3D view…';
      });
      canvas.addEventListener('webglcontextrestored',()=>{loading.hidden=true;invalidate();});
    }
    setup().catch(error=>{
      console.warn('Knee viewer unavailable',error);
      host.classList.add('kr-unavailable');
      loading.hidden=false;
      loading.textContent='Could not load the model. Check your connection and reload.';
    });
    return {update,disconnect};
  }
  window.JointSenseKnee={mount};
  const preview=document.querySelector('#knee-rig[data-preview]');
  if(preview)mount(preview);
})();
