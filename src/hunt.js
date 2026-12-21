import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {group,box,cyl,ring,black,steel,amber} from './rig'
const V=T.Vector3
export const mission=Math.max(1,Math.min(3,Number(sessionStorage.getItem('hunt-index'))||1))
export const routes=['Red Basin','Crosswind','Black Ridge']
export function path(t){
 if(mission===2)return new V(-152+254*Math.sin(t*.021),0,195+4.65*t+63*Math.sin(t*.044))
 if(mission===3)return new V(235*Math.cos(t*.033)+164*Math.sin(t*.011),0,255+3.88*t+95*Math.sin(t*.055))

 return new V(-12+Math.sin(t*.064)*17+Math.sin(t*.018)*Math.max(0,t-42)*2.7,0,140+5.4*t-10*Math.max(0,t-244))
}
function device(model){
 const mast=group(model,'Neutralizer',0,2.31,-.33)
 const glow=new T.MeshBasicMaterial({color:0x89deea})
 cyl(mast,black,0,0,0,.38,.14)
 for(let i=0;i<4;i++){
  cyl(mast,steel,0,.12+i*.064,0,.24-i*.03,.035)
  ring(mast,glow,0,.14+i*.064,0,.215-i*.03,.013,'y')
 }
 const legs=[]
 for(const x of [-1,1])for(const z of [-1,1]){
  const arm=group(model,'Ground spike',x*.99,.58,z*.69)
  box(arm,black,0,0,0,.23,.14,.19,.03)
  box(arm,steel,x*.21,0,0,.4,.074,.092)
  cyl(arm,amber,x*.39,0,0,.085,.29)
  cyl(arm,steel,x*.39,-.35,0,.047,.77)
  cyl(arm,black,x*.39,-.54,0,.18,.076)
  legs.push(arm)
 }
 const wave=new T.Mesh(new T.SphereGeometry(1,48,24),new T.MeshBasicMaterial({color:0xb4ffff,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 mast.add(wave)
 return h=>{
  for(const a of legs){a.visible=h.locked;a.scale.y=Math.max(.04,Math.min(1,h.deployed*3))}
  glow.color.set(h.charging?0xe5ff52:h.locked?0xffab2c:0x6ebec9)
  wave.visible=h.pulse>0
  wave.scale.setScalar(1+Math.max(0,h.pulse-.85)*23);wave.material.opacity=.32*Math.exp(-Math.max(0,h.pulse-.85)*1.7)
 }
}
export function createHunt(state,view,storm,sound){
 const {car}=state,b=car.body,rig=device(car.model)
 const h={locked:false,remaining:360-60*(mission-1),health:100,total:0,site:0,pulse:0,deployed:0,charging:false}
 h.selectType=type=>storm.selectType(type)
 const map=document.querySelector('#scope'),c=map.getContext('2d')
 const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace
 car.model.getObjectByName('MAST_FEED').material.map=tex
 let last,warning='',until=0,previous=0,roll=0,nextMap=0
 const alert=text=>{warning=text;until=performance.now()+2300}
 function unlock(){
  h.locked=false;h.deployed=0;car.release=5
  b.setBodyType(R.RigidBodyType.Dynamic,true)
  b.recomputeMassPropertiesFromColliders()
 }
 h.key=k=>{
  if(!state.inside||state.moving||h.pulse)return
  if(k==='KeyR'){
   h.armed=false;car.release=5;if(h.locked)unlock()
   const p=storm.recover?.(b.translation())??b.translation()
   b.setTranslation(new V(p.x,p.y+1.7,p.z),true)
   b.setRotation(new T.Quaternion(),true)
   b.setAngvel(new V(),true);b.setLinvel(new V(),true)
   if(!h.free)h.remaining-=15;roll=0;alert(h.free?'Vehicle recovered':'Vehicle recovered   −15 s')
  }
  if(k!=='KeyF')return
  if(h.locked){unlock();sound.play('metal_light',.28,.7);return}
  if(h.armed){h.armed=false;return}
  if(last&&last.distanceTo(car.model.position)<40)return alert('Move 40 m from previous site')
  h.armed=true
 }
 function engage(){
  h.armed=false
  car.speed=0
  for(const w of car.wheels)w.slip=0
  h.locked=true
  b.setLinvel(new V(),true);b.setAngvel(new V(),true)
  b.setBodyType(R.RigidBodyType.Fixed,true)
  sound.play('metal_heavy',.42,.67);sound.play('soft_heavy',.57,.8,.25)
 }
 h.step=dt=>{
  if(h.end)return
  h.distance=Math.hypot(storm.center.x-car.model.position.x,storm.center.z-car.model.position.z)
  if(h.pulse){
   h.pulse+=dt
   storm.collapse=h.pulse
   if(h.pulse>8){
    if(!h.free)finish(true)
    else{
     unlock();last=null;h.site=h.total=h.pulse=0
     h.cleared=(h.cleared||0)+1
     storm.restart(car.model.position)
     alert('Storm cleared · '+h.cleared+' neutralized')
    }
   }
   return
  }
  if(!h.free)h.remaining-=dt
  const speed=new V().copy(b.linvel()).length()
  if(h.armed&&speed<5&&car.wheels.filter(w=>w.point).length>=3)engage()
  if(previous-speed>3&&!h.locked)h.health-=(previous-speed)*1.35
  previous=speed
  if(new V(0,1,0).applyQuaternion(car.model.quaternion).y<.4)roll+=dt
  else roll=0
  if(roll>2)h.health-=dt*4
  if(h.distance<12+storm.level*2&&!h.locked&&!car.release&&storm.age>16)h.health-=dt*(1+storm.level+storm.fire*4)
  if(h.free)h.health=100
  if(h.remaining<=0||h.health<=0){finish(false);return}
  if(h.locked)h.deployed+=dt
  h.charging=h.locked&&h.deployed>.38&&h.distance<32&&storm.age>=16&&h.site<1
  if(h.charging){
   h.site=Math.min(1,h.site+dt/3.5)
   if(h.site===1){
    h.total++;last=car.model.position.clone()
    sound.play('plate_medium',.36,1.3)
    if(h.total===3){storm.mode=0;h.pulse=.001;storm.collapse=.001;sound.play('thunder0',.7,1)}
   }
  }
  if(!h.locked&&h.site===1&&last.distanceTo(car.model.position)>=40)h.site=0
 }
 function finish(win){
  if(win){
   const unlocked=Math.max(+(localStorage.getItem('hunt-progress')||1),Math.min(3,mission+1))
   localStorage.setItem('hunt-progress',unlocked)
   const key='best-time-'+mission
   const seconds=Math.ceil(360-60*(mission-1)-h.remaining)
   localStorage.setItem(key,Math.min(seconds,Number(localStorage.getItem(key)||999)))
  }
  h.won=win
  h.end=win?'Storm neutralized':h.health<=0?'Vehicle lost':'Storm escaped'
  h.report=h.total+' / 3 cells charged · '+Math.ceil(Math.max(0,h.health))+'% integrity · '+storm.destroyed+' buildings lost'
  document.exitPointerLock()
 }
 function radar(){
  const p=car.model.position,fwd=new V(0,0,1).applyQuaternion(car.model.quaternion)
  const yaw=Math.atan2(fwd.x,fwd.z),scale=95/Math.max(95,h.distance*1.45)
  c.fillStyle='#071c21';c.fillRect(0,0,500,300)
  c.save();c.translate(250,150)
  c.strokeStyle='#285054';c.lineWidth=2
  for(let i=1;i<=5;i++){c.beginPath();c.arc(0,0,i*43,0,7);c.stroke()}
  c.save();c.rotate(yaw)
  c.strokeStyle='#496469';c.lineWidth=5;c.beginPath()
  for(let y=-450;y<=450;y+=5)c.lineTo((p.x-(storm.roadX?.(p.z-y/scale)??0))*scale,y)
  c.stroke()
  if(storm.pond){
   const index=Math.floor(p.z/200)
   c.fillStyle='#256582'
   for(let k=index-10;k<=index+10;k++){
    const pond=storm.pond(k)
    if(!pond)continue
    c.beginPath();c.ellipse((p.x-pond.cx)*scale,(p.z-pond.cz)*scale,pond.rx*scale,pond.rz*scale,0,0,Math.PI*2);c.fill()
   }
  }
  for(const house of storm.homes){
   c.fillStyle=house.dead?'#824638':house.fuel?'#ff8c39':'#a3ad96'
   c.fillRect((p.x-house.x)*scale,(p.z-house.z)*scale,7,6)
  }
  c.strokeStyle='#ffcd62';c.setLineDash([7,5]);c.lineWidth=4;c.beginPath()
  for(let t=0;t<=22;t++){
   const point=storm.predict(t)
   c.lineTo((p.x-point.x)*scale,(p.z-point.z)*scale)
  }
  c.stroke();c.setLineDash([])
  c.translate((p.x-storm.center.x)*scale,(p.z-storm.center.z)*scale)
  c.fillStyle='#ff763a45';c.strokeStyle='#ff995b';c.lineWidth=2
  c.beginPath();c.arc(0,0,32*scale,0,7);c.fill();c.stroke()
  c.rotate(storm.age*2)
  c.strokeStyle='#ff6747';c.lineWidth=8
  for(let i=0;i<2;i++){c.rotate(Math.PI);c.beginPath();c.arc(3,0,11,0,3.9);c.stroke()}
  c.restore()
  c.fillStyle='#dcff6e';c.beginPath();c.moveTo(0,-16);c.lineTo(13,13);c.lineTo(0,7);c.lineTo(-13,13);c.fill()
  c.restore()
  c.fillStyle='white';c.font='bold 25px monospace';c.fillText(Math.round(h.distance)+' m',14,33)
  c.fillText(h.locked?'LOCKED':'MOBILE',369,33)
  c.fillStyle=storm.fire>.15?'#ff9053':storm.spray>.22?'#89e9ff':'#dcff6e'
  c.font='bold 22px monospace'
  c.fillText('L'+storm.level+'  '+storm.kind.toUpperCase(),14,284)
  tex.needsUpdate=true
 }
 h.draw=()=>{
  rig(h)
  sound.device?.(h)
  const now=performance.now()
  if(now>nextMap){radar();nextMap=now+72}
  map.hidden=!state.inside||!view.orbit
  const t=Math.max(0,Math.ceil(h.remaining))
  const pct=Math.round(100*(h.total+(h.site<1?h.site:0))/3)
  document.querySelector('#objective').textContent=h.free?'FREE ROAM  /  '+(h.cleared||0)+' CLEARED  /  '+pct+'%':'ARRAY  '+pct+'%   /   '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'   /   HULL '+Math.ceil(h.health)+'%'
  document.querySelector('#meter').style.setProperty('--charge',pct+'%')
  document.querySelector('#status').textContent=h.pulse?'Pulse released':h.site===1?(h.locked?'Cell full · release anchors':'Relocate '+Math.max(0,Math.ceil(40-last.distanceTo(car.model.position)))+' m'):h.charging?'Charging · '+Math.floor(h.site*100)+'%':h.armed?'Braking · anchors armed':h.locked?'Anchored · awaiting core':storm.age<16?'Cyclone forming':'Intercept · '+h.total+'/3 cells'
  document.querySelector('output').innerHTML=state.inside&&view.orbit?'<strong>'+Math.round(Math.abs(car.speed)*3.6)+'</strong> km/h':''
  document.querySelector('#notice').textContent=now<until?warning:roll>1?'Vehicle overturned':!state.inside&&state.near?'Driver door':''
 }
 return h
}
