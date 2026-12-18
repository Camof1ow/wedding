import { tr } from './language.mjs'

// Guestbook (server/app.py, SQLite). The #where scene shows the form and the two newest notes; the
// "방명록" window lists every note, 20 at a time. Notes are guests' text: set with textContent only,
// and never run through translate() (a note that happens to match a dictionary phrase would be rewritten).
// Open the page with #admin to get delete buttons (asks for GUESTBOOK_ADMIN_TOKEN once per tab).
const API='/api/guestbook'
// The server stores UTC; guests see their own calendar day.
const day=iso=>{const d=new Date(iso);return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')}

async function request(path,options){
  const r=await fetch(API+path,options)
  const data=r.status===204?null:await r.json().catch(()=>null)
  if(!r.ok)throw new Error(tr(data?.error||'잠시 후 다시 시도해 주세요.'))
  return data
}

export function setupGuestbook(section){
  const form=section.querySelector('.guest-form'),status=form.querySelector('.guest-status'),latest=section.querySelector('.notes')
  let admin=null
  if(location.hash==='#admin'){
    admin=sessionStorage.getItem('guestbook-admin')||prompt('관리자 토큰')
    if(admin)sessionStorage.setItem('guestbook-admin',admin)
  }
  function note(item){
    const li=document.createElement('li'),name=document.createElement('b'),time=document.createElement('time'),text=document.createElement('p')
    li.className='note';li.dataset.id=item.id
    name.textContent=item.name
    time.dateTime=item.created;time.textContent=day(item.created)
    text.textContent=item.message
    li.append(name,time,text)
    if(admin){
      const erase=document.createElement('button')
      erase.className='erase';erase.type='button';erase.textContent='삭제';erase.dataset.erase=item.id
      li.append(erase)
    }
    return li
  }
  function showLatest(items){
    latest.replaceChildren(...items.slice(0,2).map(note))
  }
  request('').then(page=>showLatest(page.items)).catch(()=>{})

  form.addEventListener('submit',async e=>{
    e.preventDefault()
    const values=new FormData(form),button=form.querySelector('button')
    button.disabled=true
    try{
      const item=await request('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:values.get('name'),message:values.get('message')})})
      form.reset()
      latest.prepend(note(item))
      while(latest.children.length>2)latest.lastChild.remove()
      status.textContent=tr('남겨 주셔서 감사합니다.')
    }catch(err){
      status.textContent=err.message
    }finally{
      button.disabled=false
    }
  })

  // Admin delete, from the scene or the window.
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-erase]')
    if(!button||!admin||!confirm('이 메시지를 지울까요?'))return
    try{
      await request('/'+button.dataset.erase,{method:'DELETE',headers:{Authorization:'Bearer '+admin}})
      document.querySelectorAll('.note[data-id="'+button.dataset.erase+'"]').forEach(el=>el.remove())
    }catch(err){alert(err.message)}
  })

  // Fills the "방명록" window: newest first, "더 보기" fetches the next 20.
  return {
    async fill(body){
      const list=body.querySelector('.notes'),more=body.querySelector('.more')
      let last=null
      async function load(){
        more.disabled=true
        try{
          const page=await request(last?'?before='+last:'')
          list.append(...page.items.map(note))
          last=page.items.at(-1)?.id??last
          more.hidden=!page.more
          if(!list.children.length)list.outerHTML='<p class="muted">'+tr('아직 남겨진 메시지가 없습니다.')+'</p>'
        }catch(err){
          more.hidden=true
          list.insertAdjacentHTML('afterend','<p class="muted"></p>')
          list.nextElementSibling.textContent=err.message
        }finally{
          more.disabled=false
        }
      }
      more.addEventListener('click',load)
      await load()
    }
  }
}
