import * as T from 'three'

// Two linked wedding bands: a wide yellow-gold band and a slimmer rose-gold band
// set with a diamond. The scroll loop poses them (they tip up and turn in, then turn away as the chapter
// zooms out); while the chapter is on screen they keep turning slowly.

// Comfort-fit band revolved around Y: a domed outside, an almost flat inside, flat side edges.
function band(radius,width,thick){
  const pts=[],n=20
  for(let i=0;i<=n;i++){
    const a=-Math.PI/2+Math.PI*i/n
    pts.push(new T.Vector2(radius+thick*(.3+.7*Math.max(0,Math.cos(a))**.6),width/2*Math.sin(a)))
  }
  for(let i=n;i>=0;i--){
    const a=-Math.PI/2+Math.PI*i/n
    pts.push(new T.Vector2(radius-thick*.08*Math.cos(a),width/2*Math.sin(a)))
  }
  pts.push(pts[0].clone())
  return new T.LatheGeometry(pts,128)
}

// A small brilliant: pointed pavilion, girdle, crown and table, eight facets around (flat shaded).
function gem(){
  return new T.LatheGeometry([[0,-.21],[.2,-.006],[.2,.006],[.125,.085],[0,.085]].map(([x,y])=>new T.Vector2(x,y)),8)
}

// An equirect painted on a canvas, prefiltered for reflections.
function envMap(renderer,paint){
  const c=document.createElement('canvas');c.width=512;c.height=256
  paint(c.getContext('2d'))
  const tex=new T.CanvasTexture(c)
  tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace
  const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromEquirectangular(tex).texture
  pmrem.dispose();tex.dispose()
  return env
}
// Jewellery studio: a dark warm room with bright strip softboxes. Polished metal only reads as metal when
// its reflections swing between dark and bright; the envelope's soft studio left the bands flat and plastic.
function jewelRoom(x){
  const g=x.createLinearGradient(0,0,0,256)
  g.addColorStop(0,'#8a7462');g.addColorStop(.48,'#4a372a');g.addColorStop(.52,'#2c1f16');g.addColorStop(1,'#140d09')
  x.fillStyle=g;x.fillRect(0,0,512,256)
  x.filter='blur(3px)'
  x.fillStyle='#fff8ee'
  for(const [u,w,top,bottom] of [[.18,26,40,150],[.45,40,30,120],[.72,64,70,140],[.9,20,50,170]])x.fillRect(u*512-w/2,top,w,bottom-top)
  x.fillStyle='#e8d3b8';x.fillRect(0,126,512,4) // a warm horizon line for rim glints
}
// The stone's own room: bright white with thin dark bars and a few coloured flecks, so each flat facet
// flips between white, black and a hint of fire instead of mirroring the dark jewellery room as bronze.
function gemRoom(x){
  x.fillStyle='#f7f3ee';x.fillRect(0,0,512,256)
  x.fillStyle='#2b2420'
  for(let i=0;i<14;i++)x.fillRect(i*37+(i%3)*9,0,6+(i%4)*3,256)
  x.fillRect(0,100,512,8)
  for(const [u,v,color] of [[.1,.3,'#9cc4ff'],[.33,.62,'#ffb0c6'],[.58,.35,'#c4ffd8'],[.81,.55,'#ffe29a']]){
    x.fillStyle=color;x.fillRect(u*512,v*256,14,10)
  }
}

export function createRings(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setClearColor(0,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  const env=envMap(renderer,jewelRoom)
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(28,1,.1,50)
  camera.position.z=7
  const gold=new T.MeshPhysicalMaterial({color:0xf5d58a,metalness:1,roughness:.1,envMap:env,envMapIntensity:1.6})
  const rose=new T.MeshPhysicalMaterial({color:0xf4c6b4,metalness:1,roughness:.12,envMap:env,envMapIntensity:1.6})
  // A mirror-faceted stone with thin-film fire: transmission refracted the empty transparent canvas and read as a beige blob.
  const stone=new T.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:0,iridescence:.5,iridescenceIOR:2,envMap:envMap(renderer,gemRoom),envMapIntensity:1.6,flatShading:true})

  // Linked without touching: his band lies in the XY plane around (-.42, 0, 0), hers in a plane through the
  // x axis around (+.42, 0, 0). Each crosses the other's plane once inside the hole and once outside it.
  const his=new T.Mesh(band(1,.42,.15),gold)
  his.rotation.x=Math.PI/2
  his.position.x=-.42
  const hers=new T.Group()
  hers.position.x=.42
  hers.rotation.x=-.9
  hers.add(new T.Mesh(band(.86,.27,.11),rose))
  // The stone sits on her band's local +z, which this tilt turns up and toward the camera.
  const setting=new T.Mesh(new T.CylinderGeometry(.14,.09,.1,24),rose)
  setting.rotation.x=Math.PI/2
  setting.position.z=1
  const diamond=new T.Mesh(gem(),stone)
  diamond.rotation.x=Math.PI/2
  diamond.position.z=1.13
  hers.add(setting,diamond)
  const pair=new T.Group()
  pair.add(his,hers)
  scene.add(pair)
  const lamp=(color,power,x,y,z)=>{const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)}
  scene.add(new T.HemisphereLight(0xfff4e6,0x6b4a33,.4))
  lamp(0xfff1dc,2.5,-3,4,5)
  lamp(0xffd9b0,1.5,4,1,-3)

  let spin=1,expand=0,idle=0,last=0,on=false,raf=0
  const render=()=>{pair.rotation.set(-.25+(1-spin)*1.15,(spin-1)*2.6+expand*1.6+idle,.08);renderer.render(scene,camera)}
  function tick(ms){
    raf=0
    if(!on)return
    idle+=last?Math.min(.05,(ms-last)/1000)*.3:0
    last=ms
    render()
    raf=requestAnimationFrame(tick)
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    render()
  }
  new ResizeObserver(resize).observe(canvas)
  return {
    pose(s,e){spin=s;expand=e;if(!raf)render()},
    // animate=false (reduced motion) keeps a still frame that only scroll poses update.
    show(visible,animate){
      if(visible===on)return
      on=visible;last=0
      if(on&&animate)raf=requestAnimationFrame(tick)
      else if(raf){cancelAnimationFrame(raf);raf=0}
    }
  }
}
