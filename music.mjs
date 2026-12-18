// Background music: the couple's track (audio/bgm.mp3, 2:44, looped). Nothing loads or plays before a click.
export function music(button){
 const audio=new Audio('audio/bgm.mp3')
 audio.loop=true;audio.preload='none'
 function show(on){
  button.setAttribute('aria-pressed',String(on))
  button.querySelector('b').textContent=on?'ON':'OFF'
  button.setAttribute('aria-label',on?'배경음악 멈추기':'배경음악 재생')
 }
 button.onclick=()=>{
  if(audio.paused)audio.play().then(()=>show(true),()=>show(false))
  else{audio.pause();show(false)}
 }
 document.addEventListener('visibilitychange',()=>{
  if(button.getAttribute('aria-pressed')!=='true')return
  if(document.hidden)audio.pause()
  else audio.play().catch(()=>show(false))
 })
}
