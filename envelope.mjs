import * as T from 'three'

// Hero envelope: a cotton-paper envelope sealed with wax.
// Idle float and pointer tilt, then it flies off to the right while the names split.
const W=2.2,H=1.45,FLAP=.6*H

// Cotton paper (ambientCG Paper001, CC0) colour/normal/roughness, and the lace band
// (art/lace.webp: Z-Image Turbo on the 3090 PC, black background keyed to alpha).
export async function loadPaper(){
  const loader=new T.TextureLoader()
  const [color,normal,rough,lace]=await Promise.all(
    ['surface/paper001-color.jpg','surface/paper001-normal.jpg','surface/paper001-rough.jpg','lace.webp'].map(f=>loader.loadAsync('art/'+f)))
  color.colorSpace=lace.colorSpace=T.SRGBColorSpace
  return {color,normal,rough,lace}
}

// Embossed wax: a domed rim, an inner ring and the couple's initials, turned into a normal map.
// Gold-pearl wax: a colour map (gold base, soft pearl mottling, bright glitter flakes) carries the look,
// because metal-only flakes reflected the room darker than the lit wax and read as brown specks.
// The flakes are also slightly tilted, smooth and half metallic (normal + G/B roughness/metalness map), so some glint.
function sealMaps(){
  const n=512,c=document.createElement('canvas')
  c.width=c.height=n
  const x=c.getContext('2d')
  const g=x.createRadialGradient(n/2,n/2,n*.05,n/2,n/2,n/2)
  g.addColorStop(0,'#9a9a9a');g.addColorStop(.62,'#8a8a8a');g.addColorStop(.8,'#d0d0d0');g.addColorStop(1,'#505050')
  x.fillStyle=g;x.fillRect(0,0,n,n)
  x.strokeStyle='#5c5c5c';x.lineWidth=n*.02
  x.beginPath();x.arc(n/2,n/2,n*.33,0,Math.PI*2);x.stroke()
  x.fillStyle='#d8d8d8';x.textAlign='center';x.textBaseline='middle'
  x.font=`italic 600 ${n*.3}px Club, Georgia, serif`
  x.fillText('J&J',n/2,n/2+n*.01)
  const src=x.getImageData(0,0,n,n).data,out=x.createImageData(n,n)
  const h=(i,j)=>src[(Math.min(n-1,Math.max(0,j))*n+Math.min(n-1,Math.max(0,i)))*4]/255
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const dx=(h(i+1,j)-h(i-1,j))*n/85,dy=(h(i,j+1)-h(i,j-1))*n/85,l=Math.hypot(dx,dy,1),k=(j*n+i)*4
    out.data[k]=(-dx/l*.5+.5)*255;out.data[k+1]=(dy/l*.5+.5)*255;out.data[k+2]=(1/l*.5+.5)*255;out.data[k+3]=255
  }
  const o=document.createElement('canvas');o.width=o.height=n
  const ox=o.getContext('2d'),orm=ox.createImageData(n,n)
  for(let k=0;k<orm.data.length;k+=4){orm.data[k+1]=115;orm.data[k+2]=26;orm.data[k+3]=255} // body: roughness .45, metalness .1
  let seed=7
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const col=document.createElement('canvas');col.width=col.height=n
  const cx=col.getContext('2d')
  cx.fillStyle='#c39548';cx.fillRect(0,0,n,n)
  for(let b=0;b<28;b++){ // pearl mottling: large soft champagne and blush clouds
    const bx=rnd()*n,by=rnd()*n,r=n*(.08+rnd()*.14),s=cx.createRadialGradient(bx,by,0,bx,by,r)
    s.addColorStop(0,rnd()<.5?'#f6dcc855':'#fff0c855');s.addColorStop(1,'#fff0c800')
    cx.fillStyle=s;cx.fillRect(0,0,n,n)
  }
  const glitter=['#fff8e4','#ffecc0','#fbe3d6','#fff2d0']
  // Flakes span several texels and the maps skip mipmaps, so distance never averages them away.
  for(let f=0;f<1600;f++){
    const fx=rnd()*n|0,fy=rnd()*n|0,s=2+(rnd()*4|0),tx=(rnd()-.5)*.8,ty=(rnd()-.5)*.8
    cx.globalAlpha=.55+rnd()*.45;cx.fillStyle=glitter[f%4];cx.fillRect(fx,fy,s,s)
    for(let j=fy;j<Math.min(n,fy+s);j++)for(let i=fx;i<Math.min(n,fx+s);i++){
      const k=(j*n+i)*4,d=out.data
      const nx=d[k]/127.5-1+tx,ny=d[k+1]/127.5-1+ty,nz=d[k+2]/127.5-1,l=Math.hypot(nx,ny,nz)
      d[k]=(nx/l*.5+.5)*255;d[k+1]=(ny/l*.5+.5)*255;d[k+2]=(nz/l*.5+.5)*255
      orm.data[k+1]=38;orm.data[k+2]=128
    }
  }
  x.putImageData(out,0,0);ox.putImageData(orm,0,0)
  const tex=canvas=>Object.assign(new T.CanvasTexture(canvas),{generateMipmaps:false,minFilter:T.LinearFilter})
  const color=tex(col);color.colorSpace=T.SRGBColorSpace
  return {normal:tex(c),orm:tex(o),color}
}

// Reflections for the seal: a warm studio (cream ceiling, brown floor, a few softboxes). A white room
// (RoomEnvironment) reflected straight back at the camera and bleached the gold to white.
export function studioEnv(renderer){
  const c=document.createElement('canvas');c.width=256;c.height=128
  const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,128)
  // The floor stays a mid warm tone: flakes tilted toward it would otherwise read as black specks.
  g.addColorStop(0,'#fff3df');g.addColorStop(.35,'#d0ab7c');g.addColorStop(.55,'#a5805a');g.addColorStop(1,'#5a4128')
  x.fillStyle=g;x.fillRect(0,0,256,128)
  // Softboxes; the large one at u .75 sits just above the camera's line (+z), the face's mirror direction.
  for(const [u,v,r] of [[.12,.28,14],[.42,.22,18],[.75,.42,22],[.9,.24,16]]){
    const s=x.createRadialGradient(u*256,v*128,0,u*256,v*128,r)
    s.addColorStop(0,'#ffffff');s.addColorStop(.5,'#fff6e8cc');s.addColorStop(1,'#fff6e800')
    x.fillStyle=s;x.fillRect(0,0,256,128)
  }
  const tex=new T.CanvasTexture(c)
  tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace
  const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromEquirectangular(tex).texture
  pmrem.dispose();tex.dispose()
  return env
}

// Irregular wax disc facing +z: the rim wobbles like poured wax.
function waxDisc(r,depth,wobble){
  const geo=new T.CylinderGeometry(r,r*1.04,depth,72,1)
  geo.rotateX(Math.PI/2)
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),rad=Math.hypot(x,y)
    if(rad<1e-4)continue
    const a=Math.atan2(y,x),k=1+wobble*(Math.sin(5*a)*.6+Math.sin(11*a+1.3)*.4)
    p.setXY(i,x*k,y*k)
  }
  geo.computeVertexNormals()
  return geo
}

// A folded flap: a triangle tilted up from its hinge, depth z(x, y), so each fold catches the light differently.
function flap(points,z,material){
  const geo=new T.ShapeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))))
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++)p.setZ(i,z(p.getX(i),p.getY(i)))
  geo.computeVertexNormals()
  return new T.Mesh(geo,material)
}

// env: a PMREM environment for the gold seal only; metal shows nothing but reflections, the paper stays matte.
export function buildEnvelope(paper,env){
  // Each flap is cut from the sheet at a different spot, so the grain never lines up across a fold.
  let cut=0
  const tone=c=>{
    const [map,normalMap,roughnessMap]=[paper.color,paper.normal,paper.rough].map(src=>{
      const t=src.clone()
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.repeat.set(.42,.42)
      t.offset.set(cut*.37,cut*.23)
      t.rotation=cut*.9
      return t
    })
    cut++
    return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(1.2,1.2),roughnessMap,roughness:1,metalness:0,color:c})
  }
  const shade=new T.MeshBasicMaterial({color:0x5a3a20,transparent:true,opacity:.3,depthWrite:false})
  const group=new T.Group()
  const back=new T.Mesh(new T.BoxGeometry(W,H,.03),tone(0xe6d8c0))
  back.position.z=-.015
  group.add(back)
  const L=-W/2,R=W/2,top=H/2,bottom=-H/2,tip=top-FLAP
  // Layering: side flaps under the bottom flap, the lid on top; slopes keep that order where they overlap.
  const leftZ=(x)=>.004+.008*(x-L),rightZ=(x)=>.005+.008*(R-x)
  const lowerZ=(x,y)=>.009+.02*(y-bottom),upperZ=(x,y)=>.016+.02*(top-y)
  group.add(flap([[L,top],[L,bottom],[.07,.02]],leftZ,tone(0xf0e4d0)))
  group.add(flap([[R,top],[R,bottom],[-.07,.02]],rightZ,tone(0xebdec8)))
  const lower=[[L,bottom],[R,bottom],[0,.12]],upper=[[L,top],[R,top],[0,tip]]
  // Soft shadows under the folded edges read as paper thickness.
  for(const [pts,z] of [[lower,lowerZ],[upper,upperZ]]){
    const s=flap(pts,(x,y)=>z(x,y)-.0015,shade)
    s.position.y=-.014
    s.scale.set(1.006,1.006,1)
    group.add(s)
  }
  group.add(flap(lower,lowerZ,tone(0xe6d7be)))
  group.add(flap(upper,upperZ,tone(0xf6eee0)))
  // Lace belly band across the envelope, under the seal, with a soft drop shadow on the paper.
  const bandY=tip+.08,bandH=W*paper.lace.image.height/paper.lace.image.width
  const shadow=new T.Mesh(new T.PlaneGeometry(W,bandH),new T.MeshBasicMaterial({color:0x4a2e1a,alphaMap:paper.lace,transparent:true,opacity:.36,depthWrite:false}))
  shadow.position.set(.008,bandY-.014,.04)
  const lace=new T.Mesh(new T.PlaneGeometry(W,bandH),new T.MeshStandardMaterial({map:paper.lace,bumpMap:paper.lace,bumpScale:1.2,roughness:.72,metalness:0,transparent:true,alphaTest:.05,depthWrite:false}))
  lace.position.set(0,bandY,.044)
  group.add(shadow,lace)
  // Gold-pearl wax, not metal: a mostly dielectric body with metallic flakes, thin-film iridescence and
  // a soft sheen for the pearl, under a glossy clearcoat for the wax shine.
  const maps=sealMaps(),pearl={iridescence:.3,iridescenceIOR:1.5,sheen:.2,sheenColor:0xfff0e6,sheenRoughness:.35,clearcoat:.8,clearcoatRoughness:.08,envMap:env}
  const wax=new T.MeshPhysicalMaterial({...pearl,map:maps.color,metalness:1,roughness:1,metalnessMap:maps.orm,roughnessMap:maps.orm,envMapIntensity:.8,normalMap:maps.normal,normalScale:new T.Vector2(1.4,1.4)})
  const puddle=new T.Mesh(waxDisc(.31,.02,.07),new T.MeshPhysicalMaterial({...pearl,map:maps.color,color:0xe6d6c2,metalness:.1,roughness:.45,envMapIntensity:.8}))
  const seal=new T.Mesh(waxDisc(.235,.06,.03),wax)
  puddle.position.set(0,bandY,.056)
  seal.position.set(0,bandY,.082)
  group.add(puddle,seal)
  return group
}

export async function install(stage,reduce) {
  const canvas=stage.querySelector('#envelope')
  const options={alpha:true,antialias:true,powerPreference:'high-performance'}
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options)
  if(!context)throw new Error('WebGL 비활성화')
  const renderer=new T.WebGLRenderer({canvas,context,...options})
  renderer.setClearColor(0x000000,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.autoClear=false
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(31,1,.06,70)
  camera.position.z=8.8
  const g=new T.Group(), yaw=new T.Group()
  yaw.add(buildEnvelope(await loadPaper(),studioEnv(renderer)));g.add(yaw);scene.add(g)
  function light(color,power,x,y,z) {
    const lamp=new T.DirectionalLight(color,power)
    lamp.position.set(x,y,z);scene.add(lamp)
  }
  // A low key light from the upper left rakes across the paper so its tooth shows.
  scene.add(new T.HemisphereLight(0xfff4e6,0x6b4a33,.9))
  light(0xfff1dc,2.6,-3.5,3,2.2)
  light(0xffc489,1.2,3,1.5,-2)
  light(0xffe2c4,.5,2.5,-1,4)
  let view=0, raf=0, mx=0,my=0,dx=0,dy=0,old=0,lost=false, ready=false, paused=false
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2080000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    start()
  }
  function paint(ms){
    raf=0
    if(document.hidden||paused||reduce.matches||view>.39||lost)return
    const t=ms*.001
    const follow=1-Math.exp(-Math.min(ms-old,75)*.006)
    old=ms
    dx+=(mx-dx)*follow;dy+=(my-dy)*follow
    const roll=smooth(0,.375,view),pass=smooth(.015,.37,view)
    // About half the screen width on phones, so the vertical names keep their columns.
    const size=Math.min(1.15,camera.aspect*1.02)
    const pulse=Math.sin(t*1.34)
    g.rotation.z=.049*pulse+.025*Math.sin(t*2.35)+dx*.069-.13*Math.sin(roll*3.14)
    g.rotation.x=-.08+.044*dy+.024*Math.cos(t*.85)+.041*roll
    yaw.rotation.y=.10*Math.sin(.98*t)-.26*dx+roll*.51
    g.position.z=pass*4.76
    g.position.x=pass*(2.75*camera.aspect+1.76)
    g.position.y=.035*Math.sin(t*1.57)+.154*roll
    yaw.scale.setScalar(size)
    renderer.clear()
    renderer.render(scene,camera)
    if(!ready){
      ready=true
      stage.classList.add('envelope-3d')
    }
    if(view<.39)start()
  }
  function start(){
    if(!raf && !document.hidden && !paused && !lost && !reduce.matches && view<=.39)raf=requestAnimationFrame(paint)
  }
  function pointer(e){
    mx=e.clientX/innerWidth*2-1
    my=e.clientY/innerHeight*2-1
  }
  window.addEventListener('pointermove',pointer,{passive:true})
  const obs=new ResizeObserver(resize);obs.observe(stage)
  document.addEventListener('visibilitychange',start)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;ready=false;stage.classList.remove('envelope-3d')})
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;resize()})
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return
    paused=true
    obs.disconnect()
    cancelAnimationFrame(raf)
    window.removeEventListener('pointermove',pointer)
    document.removeEventListener('visibilitychange',start)
    renderer.dispose()
  })
  resize()
  return {seek(t){view=t;canvas.hidden=t>=.39||reduce.matches;start()},
          pause(val){paused=val;start()}}
}
