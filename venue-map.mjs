import {roads,parks,stations,exits} from './venue-data.mjs'

// Illustrated street map around the venue. Drawn on a 2D canvas
// in the invitation's pastel palette from OpenStreetMap roads. Scroll zooms from the district to the street,
// drops the pin, then eases closer while the guest reads the directions.

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
// Seoul line colours, keyed by the first character of the OSM station ref (730 → 7, K213 → Suin-Bundang, D07 → Shinbundang).
const LINE={2:'#00a84d',3:'#ef7c1c',7:'#747f00',9:'#bdb092',K:'#f5a200',D:'#d4003b'}
const lineOf=ref=>ref[0]
// kind: 0 primary, 1 secondary, 2 tertiary, 3 local, 4 link — [casing colour, fill colour, metres wide, min px]
const STYLE=[['#e0b2a3','#fffaf5',20,3.2],['#e6c1b4','#fffaf5',15,2.4],[null,'#e9cfc0',10,1.6],[null,'#ecd9cb',7,1],[null,'#eed3c6',7,1]]

function paths(){
  const byKind=STYLE.map(()=>new Path2D())
  const labels=new Map()
  for(const [kind,name,xy] of roads){
    const p=byKind[kind]
    p.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)p.lineTo(xy[i],xy[i+1])
    if(!name)continue
    // One label per road name, on its longest straight piece.
    for(let i=2;i<xy.length;i+=2){
      const dx=xy[i]-xy[i-2],dy=xy[i+1]-xy[i-1],len=Math.hypot(dx,dy)
      if(len>(labels.get(name)?.len??140))labels.set(name,{len,x:(xy[i]+xy[i-2])/2,y:(xy[i+1]+xy[i-1])/2,a:Math.atan2(-dy,dx)})
    }
  }
  const green=new Path2D()
  for(const xy of parks){
    green.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)green.lineTo(xy[i],xy[i+1])
    green.closePath()
  }
  return {byKind,labels:[...labels].map(([name,l])=>({name,...l})),green}
}

// One marker per station name, a ring per line serving it.
function stops(){
  const m=new Map()
  for(const [name,ref,x,y] of stations){
    const s=m.get(name)||{name,x:0,y:0,n:0,lines:new Set()}
    s.x+=x;s.y+=y;s.n++;s.lines.add(lineOf(ref))
    m.set(name,s)
  }
  return [...m.values()].map(s=>({...s,x:s.x/s.n,y:s.y/s.n,lines:[...s.lines]}))
}

export function createVenueMap(panel,reduce){
  const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d')
  const info=panel.querySelector('.venue')
  const {byKind,labels,green}=paths()
  const all=stops()
  const near=name=>all.find(s=>s.name===name)
  const exitNear=(ref,stop)=>exits.filter(e=>e[0]===ref).sort((a,b)=>Math.hypot(a[1]-stop.x,a[2]-stop.y)-Math.hypot(b[1]-stop.x,b[2]-stop.y))[0]
  const gangnamgu=near('강남구청'),hakdong=near('학동')
  // Official directions: shuttle from Gangnam-gu Office exit 2, or a 10-minute walk from Hakdong exit 1.
  const marks=[[exitNear('2',gangnamgu),'2','셔틀 타는 곳'],[exitNear('1',hakdong),'1','도보 10분']]
  let w=0,h=0,dpr=1,pose=null,dirty=false,raf=0,visible=false,paused=false

  function draw(){
    raf=0
    if(!pose||!dirty||!visible||paused)return
    const {cx,cy,s,drop,text}=pose
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.fillStyle='#fbf3ea';ctx.fillRect(0,0,w,h)
    // Map space: metres, north up.
    ctx.save()
    ctx.translate(cx,cy);ctx.scale(s,-s)
    ctx.lineCap=ctx.lineJoin='round'
    ctx.fillStyle='#dde8c6';ctx.fill(green)
    for(const pass of ['casing','fill'])for(let k=STYLE.length-1;k>=0;k--){
      const [casing,fill,metres,min]=STYLE[k]
      if(pass==='casing'&&!casing)continue
      ctx.strokeStyle=pass==='casing'?casing:fill
      ctx.lineWidth=Math.max(min/s,metres)+(pass==='casing'?2.4/s:0)
      ctx.stroke(byKind[k])
    }
    ctx.restore()
    const X=x=>cx+x*s,Y=y=>cy-y*s,inView=(x,y)=>X(x)>-40&&X(x)<w+40&&Y(y)>-40&&Y(y)<h+40
    ctx.globalAlpha=text
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='500 12px Pretendard,sans-serif';ctx.fillStyle='#9a786c'
    for(const l of labels){
      if(l.len*s<90||!inView(l.x,l.y))continue
      ctx.save();ctx.translate(X(l.x),Y(l.y))
      ctx.rotate(Math.abs(l.a)>Math.PI/2?l.a+Math.PI:l.a)
      ctx.fillText(l.name,0,0);ctx.restore()
    }
    for(const st of all){
      if(!inView(st.x,st.y))continue
      const x=X(st.x),y=Y(st.y)
      st.lines.forEach((line,i)=>{ctx.beginPath();ctx.arc(x+i*11-(st.lines.length-1)*5.5,y,7,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=LINE[line]||'#9b8b80';ctx.stroke()})
      ctx.font='600 13px Pretendard,sans-serif';ctx.fillStyle='#4a3630'
      ctx.fillText(st.name+'역',x,y+19)
    }
    // Exits sit ~60 m from their station: only at street scale do the two markers stop overlapping.
    for(const [exit,ref,note] of s<.3?[]:marks){
      if(!exit||!inView(exit[1],exit[2]))continue
      const x=X(exit[1]),y=Y(exit[2])
      ctx.fillStyle='#4a3630';ctx.beginPath();ctx.roundRect(x-8,y-8,16,16,4);ctx.fill()
      ctx.fillStyle='#fff';ctx.font='700 11px Pretendard,sans-serif';ctx.fillText(ref,x,y+.5)
      ctx.fillStyle='#8a5a50';ctx.font='600 12px Pretendard,sans-serif';ctx.fillText(note,x,y-17)
    }
    ctx.globalAlpha=1
    // The pin falls into place with a small overshoot.
    if(drop>0){
      const back=1+2.2*Math.pow(drop-1,3)+1.2*Math.pow(drop-1,2)
      const x=cx,y=cy-(1-back)*90
      ctx.globalAlpha=Math.min(1,drop*2)
      ctx.fillStyle='#5a35182e';ctx.beginPath();ctx.ellipse(cx,cy+2,11*back,4*back,0,0,7);ctx.fill()
      ctx.fillStyle='#c8676a';ctx.beginPath()
      ctx.moveTo(x,y);ctx.bezierCurveTo(x-6,y-12,x-17,y-20,x-17,y-32);ctx.arc(x,y-32,17,Math.PI,0);ctx.bezierCurveTo(x+17,y-20,x+6,y-12,x,y);ctx.fill()
      ctx.fillStyle='#fff8ec';ctx.beginPath();ctx.arc(x,y-32,6.5,0,7);ctx.fill()
      ctx.font='700 15px Pretendard,sans-serif';ctx.lineWidth=4;ctx.strokeStyle='#fbf3ea';ctx.fillStyle='#3d2b26'
      ctx.strokeText('빌라드지디 논현',x,y-62);ctx.fillText('빌라드지디 논현',x,y-62)
      ctx.globalAlpha=1
    }
    ctx.textAlign='right';ctx.font='400 10px Pretendard,sans-serif';ctx.fillStyle='#a8968b'
    ctx.fillText('© OpenStreetMap contributors',w-10,h-10)
    dirty=false
  }
  const queue=()=>{if(!raf&&dirty&&visible&&!paused)raf=requestAnimationFrame(draw)}

  function seek(t,width,height){
    if(t<4.48&&!reduce.matches)return
    const small=width/height<1.09
    const reveal=reduce.matches?1:smooth(4.49,4.94,t)
    panel.style.opacity=reveal
    const a=reduce.matches?1:smooth(4.97,5.16,t)
    info.inert=a<.65
    info.style.opacity=a
    info.style.transform='translate3d(0,'+(1-a)*5+'svh,0)'
    const ww=canvas.clientWidth,hh=canvas.clientHeight
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(2000000/(ww*hh)))
    if(w!==ww||h!==hh||dpr!==scale){
      w=ww;h=hh;dpr=scale
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    }
    // Visible half-extent: the district (2.6 km), the two stations (900 m), then the walk (560 m).
    const close=reduce.matches?1:smooth(4.58,5.33,t),nearer=reduce.matches?0:smooth(6.2,7.7,t)
    const radius=mix(mix(2600,900,close),560,nearer)
    const half=small?Math.min(w*.5,h*.28):Math.min(w*.3,h*.42)
    pose={cx:(small?.5:.33)*w,cy:(small?.33:.52)*h,s:half/radius,drop:reduce.matches?1:smooth(5,5.35,t),text:reduce.matches?1:smooth(5.05,5.4,t)}
    dirty=true;queue()
  }
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;queue()})
  io.observe(panel)
  return {seek,relabel(){dirty=true;queue()},pause(on){paused=on;queue()}}
}
