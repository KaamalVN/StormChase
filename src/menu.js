import {mission,routes} from './hunt'
const main=document.querySelector('main'),options=document.querySelector('#options')
export const settings={scale:1,grass:true,shadows:true,master:.78,vehicle:.86,weather:.65,sensitivity:1,...JSON.parse(localStorage.getItem('basin-settings')||'{}')}
export function menu(renderer,state,view,sound,hunt){
 const canvas=renderer.domElement
 let started=false
 function apply(){
  renderer.setPixelRatio(+settings.scale)
  renderer.shadowMap.enabled=settings.shadows
  view.camera.layers[settings.grass?'enable':'disable'](1)
  if(sound.ctx){
   sound.volume=settings.master; sound.master.gain.value=sound.muted?0:settings.master
   sound.ambient.gain.value=settings.weather
   sound.panGain.gain.value=settings.vehicle
  }
  localStorage.setItem('basin-settings',JSON.stringify(settings))
 }
 apply()
 function page(title,html,buttons){
  main.classList.toggle('panel',!!title)
  options.innerHTML=(title?'<h2>'+title+'</h2>':'')+html
  for(const [text,fn] of Object.entries(buttons)){
   const btn=document.createElement('button')
   btn.textContent=text;btn.setAttribute('aria-label',text);btn.disabled=!fn;btn.onclick=fn;options.append(btn)
  }
  options.querySelector('button')?.focus({preventScroll:true})
 }
 function play(){
  if(!started){
   hunt.selectType(hunt.free?'Dynamic':type)
   state.inside=true;state.player.collider.setEnabled(false)
   view.orbit=true;view.pitch=-.12;view.yaw=0
   started=true
  }
  canvas.click()
  apply()
 }
 const restart=()=>location.reload()
 const types=['Dynamic','Normal','Fire','Water','Wedge']
 let type='Dynamic'
 function choose(index,selected=type){
  sessionStorage.setItem('hunt-type',selected)
  sessionStorage.setItem('hunt-index',index)
  sessionStorage.setItem('brief','true')
  restart()
 }
 function missions(){
  const buttons={}
  for(let i=1;i<=3;i++){
   const best=localStorage.getItem('best-time-'+i)
   const locked=i>Number(localStorage.getItem('hunt-progress')||1)
   buttons['0'+i+'   '+routes[i-1]+(locked?'   /   Locked':best?'   /   '+best+' s':'')]=locked?null:()=>choose(i,options.querySelector("select")?.value)
  }
  const picker=renderer.isWebGPURenderer?'<label>Tornado type<select aria-label="Tornado type">'+types.map(t=>'<option'+(type===t?' selected':'')+'>'+t+'</option>').join('')+'</select></label>':''
  page('Select hunt',picker+'<p>Choose a route. Clear it to unlock the next.</p>',{...buttons,Back:home})
 }
 function home(){
  if(!started)type='Dynamic'
  if(hunt.end){
   page(hunt.end,'<p>'+hunt.report+'</p>',{...(hunt.won&&mission<3?{'Next hunt':()=>choose(mission+1)}:{}),'Retry':()=>choose(mission),'Main menu':restart})
  }else if(started)page('Paused','',{'Resume':play,'Settings':config,[hunt.free?'Leave free roam':'Abandon hunt']:restart})
  else page('','',{'Start hunt':brief,'Free roam':()=>page('Free roam','<p>Follow the radar to intercept storms of levels 1–5. Orange marks fuel tanks, blue marks ponds. Each cleared storm opens a new chase 1.5–2 km ahead. No countdown or vehicle loss.</p><p>Use <b>F</b> to brake and anchor within 32 m of the storm. Charge three times at least 40 m apart. <b>R</b> rights the Jeep for free.</p>',{'Explore':()=>{hunt.free=true;play()},Back:home}),'Select hunt':missions,'Settings':config,'Controls':controls})
 }
 function brief(){
  const stored=sessionStorage.getItem('hunt-type')
  sessionStorage.removeItem('hunt-type')
  if(renderer.isWebGPURenderer&&types.includes(stored))type=stored
  page('0'+mission+' / '+routes[mission-1]+(type==='Dynamic'?'':' · '+type),'<p>Neutralize the tornado before it escapes. You have <b>'+(7-mission)+' minutes</b>. Follow the amber track on your radar and stop ahead of the storm.</p><p>Press <b>F</b> to brake and anchor automatically below 18 km/h. Within <b>32 m</b> of the core, the roof array charges automatically. Each site holds one third. Release with <b>F</b> and move at least <b>40 m</b> to recharge.</p><p>Three full charges trigger the pulse. You have 5 seconds of wind protection after releasing.</p>',{'Deploy':play,'Controls':controls,'Back':home})
 }
 function controls(){
  const rows=['Drive / brake / reverse|W A S D','Handbrake|Space','Deploy / release anchors|F','Recover Jeep (−15 s)|R','Switch camera|V','Look / orbit|Mouse','Enter / exit stationary Jeep|E','Walk / sprint / jump|WASD · Shift · Space','Wiper speed|G',...(renderer.isWebGPURenderer?['Advance time of day|T']:[]),'Headlights / cabin / horn|H · L · B','Mute / pause|M · Esc']
  page('Controls',rows.map(s=>'<label>'+s.replace('|','<b>')+'</b></label>').join(''),{Back:config})
 }
 function config(){
  page('Settings','',{Graphics:()=>edit('Graphics',{scale:'Resolution',grass:'Meadow grass',shadows:'Dynamic shadows'}),Sound:()=>edit('Sound',{master:'Master',vehicle:'Vehicle',weather:'Weather'}),Controls:controls,'Mouse sensitivity':()=>edit('Mouse',{sensitivity:'Sensitivity'}),Back:home})
 }
 function edit(title,fields){
  page(title,Object.entries(fields).map(([k,name])=>'<label>'+name+(k==='scale'?'<select id="scale"><option value="0.65">65%</option><option value="0.8">80%</option><option value="1">100%</option><option value="1.25">125%</option></select>':'<input id="'+k+'" type="'+(typeof settings[k]==='boolean'?'checkbox':'range')+'" min="0" max="'+(k==='sensitivity'?2:1)+'" step=".01">')+'</label>').join(''),{Back:config})
  for(const k in fields){
   const el=document.getElementById(k),check=el.type==='checkbox'
   el[check?'checked':'value']=settings[k]
   el.oninput=()=>{settings[k]=check?el.checked:+el.value;apply()}
  }
 }
 document.addEventListener('pointerlockchange',()=>{
  const playing=document.pointerLockElement===canvas
  main.hidden=playing;document.querySelector('#hud').hidden=!playing
  if(!playing){home();sound.ctx?.suspend()}else sound.ctx?.resume()
 })
 if(sessionStorage.getItem('brief')){sessionStorage.removeItem('brief');brief()}else home()
}

