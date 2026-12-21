import {landmarks} from './landmarks'
import {path,mission} from './hunt'
import {settlement,elevation} from './basin'
import {lightning} from './strike'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {funnel} from './funnel'
import {rain} from './rain'
import {prairie} from './prairie'
const V=T.Vector3,{smoothstep,damp}=T.MathUtils
export function weather(scene,world,model,box,floor,sky,sun,hemi,lights,plants,region){
 const groundY=region?.height||elevation
 const trees=region?null:prairie(scene,world,box,floor,plants),vortex=region?null:funnel(scene),water=rain(scene,model)
 const spin=region?null:landmarks(scene,world)
 const center=region?region.path(0):path(0),town=settlement(scene,world,region)
 const state={mode:2,wipers:2,homes:town.homes,destroyed:0,age:0,center,strike:new V(),growth:0}
 state.pond=region?.pond;state.height=groundY;state.roadX=region?.roadX;state.recover=region?.recover
 function intensity(level){
  Object.assign(state,{level,radius:22+level*4,width:1+level*.24,spin:.8+level*.1,
   burn:0,blast:0,fire:0,spray:0,felled:0,kind:'Tornado'})
 }
 intensity(mission+1)
 state.selectType=type=>{
  state.variant=type
  if(type==='Wedge')intensity(5)
 }
 let offset=null
 state.restart=p=>{
  state.collapse=0;state.mode=2;state.age=0;state.wet=false;state.probe=0;state.ignition=null;f=0;r=0
  intensity(1+(state.level+Math.floor(Math.random()*4))%5)
  if(region){region.restart(p);center.copy(region.path(0));return}
  const a=Math.atan2(-p.z,-p.x)+(Math.random()-.5)*.45
  offset=new V(T.MathUtils.clamp(p.x+1670*Math.cos(a),-1750,1750),0,T.MathUtils.clamp(p.z+1670*Math.sin(a),-1750,1750))
 }
 state.predict=delta=>{
  const t=state.age+delta
  if(region)return region.path(t)
  if(!offset&&t<300)return path(t)
  const base=offset||path(300),u=offset?t:t-300
  return base.clone().add(new V(230*Math.sin(u*.022),0,185*Math.sin(u*.027)))
 }
 let time=0,r=0,f=0,gust=0
 // Share draw calls across the loose crates, retaining individual rigid bodies.
 const debris=[]
 const cube=new T.BoxGeometry()
 const crates=new T.InstancedMesh(cube,new T.MeshStandardMaterial(),44)
 const straps=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:0x332d26}),22)
 scene.add(crates,straps)
 const cratePose=new T.Object3D(),strapPose=new T.Matrix4(),strapWorld=new T.Matrix4()
 const litter=new T.InstancedMesh(new T.BoxGeometry(.37,.036,.19),new T.MeshStandardMaterial({color:0x423622}),750)
 const dummy=new T.Object3D()
 scene.add(litter)
 for(let i=0;i<44;i++){
  const size=.38+Math.random()*.7
  crates.setColorAt(i,new T.Color([0xb47839,0x686049,0x884132,0x405568][i%4]))
  const origin=new V(-5-Math.random()*34,1,123+Math.random()*60)
  if(region){origin.z+=region.start;origin.x+=region.roadX(origin.z);origin.y+=groundY(origin.x,origin.z)}
  const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...origin).setCcdEnabled(true).setAngularDamping(.55))
  world.createCollider(R.ColliderDesc.cuboid(size*.5,size*.345,size*.5).setDensity(26),b)
  debris.push({b,size})
 }
 const strike=lightning(scene,state)
 const road=scene.children.filter(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.rotation.x<0)
 function wind(p){
  const x=p.x-center.x,z=p.z-center.z,d=x*x+z*z
  const s=f*(885+state.level*146)/(d+73+state.level*7)
  const loft=1-smoothstep(p.y-center.y,20,48)
  return new V(gust-s*(z+.52*x),f*(39+state.level*5)*Math.exp(-d/(340+state.level*60))*loft,gust*.2+s*(x-.52*z))
 }
 function force(b,area,dt){
  const vel=wind(b.translation()).sub(b.linvel())
  // Weak air drag should not repeatedly wake resting debris against static friction.
  const wake=area*vel.lengthSq()>b.mass()*2.4
  if(wake||!b.isSleeping())b.applyImpulse(vel.multiplyScalar(area*vel.length()*dt),wake)
 }
 state.key=k=>{if(k==='KeyG')state.wipers=(state.wipers+1)%3}
 state.step=(dt,car)=>{
  time+=dt;state.age+=dt
  if(!state.collapse)center.copy(state.predict(0));center.y=groundY(center.x,center.z)
  const range=car.model.position.distanceTo(center)
  const showers=smoothstep(Math.sin(time*.083-.96),-.42,.46)
  r=damp(r,state.mode?showers*(1-smoothstep(range,200,540)):0,.4,dt)
  state.blast=Math.max(0,state.blast-dt*1.1)
  state.burn=Math.max(0,state.burn-dt)
  town.step(dt,state,force)
  if(region){
   if(time>=(state.probe??0)){
    state.wet=region.overWater(center,state.radius*.56)
    state.probe=time+.2
   }
   if(state.variant&&state.variant!=='Dynamic'){
    state.wet=state.variant==='Water'
    state.burn=state.variant==='Fire'?3:0
   }
   if(state.wet)state.burn=0
   state.spray=damp(state.spray,state.wet&&state.mode?1:0,state.wet?2:.32,dt)
   state.fire=damp(state.fire,state.mode?smoothstep(state.burn,0,2):0,state.wet?2:1.35,dt)
   state.kind=state.spray>.22?'Waterspout':state.fire>.15?'Fire vortex':state.variant==='Wedge'?'Wedge':'Tornado'
  }
  f=state.mode===2?smoothstep(state.age,2,17):1-smoothstep(state.collapse,2.35,6.5)

  gust=r*(9+3*Math.sin(time*.89)+2*Math.cos(time*2.17))
  car.wet=r;car.release=Math.max(0,(car.release||0)-dt)
  if(r>.02||f>.01){
   const w=wind(car.body.translation())
   if(!car.anchored)car.body.applyImpulseAtPoint(w.clone().multiplyScalar((car.release?.25:car.braking?.61:1.24)*w.length()*dt),new V().copy(car.body.translation()).add(new V(0,1.21,0)),true)
   for(const {b} of debris)force(b,.08+.43*f,dt)
  }
 }
 state.update=(dt,cam,car,sound)=>{
  if(state.ignition&&state.ignition!==state.heard){
   state.heard=state.ignition
   const distance=state.ignition.distanceTo(cam.position)
   if(distance<670){
    sound.play('impact_2',.46/(1+distance*.008),.49,distance/343)
    sound.play('thunder1',.39/(1+distance*.009),.71,distance/343+.07)
   }
  }
  spin?.(dt,gust)
  const day=Math.sin(time*Math.PI/155+.21+(mission-1)*1.31)
  const night=day<-.12
  if(!region&&night!==lights.flags.night)lights.toggle('KeyN')
  const sunlight=smoothstep(day,-.4,.4)
  const cover=Math.max(r,(1-smoothstep(cam.position.distanceTo(center),170,730))*smoothstep(state.age,2,17)*(state.mode?1:f))
  const w=wind(cam.position)
  litter.visible=f>.52
  if(litter.visible){
   litter.position.copy(center)
   for(let i=0;i<litter.count;i++){
    const y=((i*.713+time*.152)%1)**2*40
    const radius=state.width*.74*(5+i%17+Math.sin(i+time)*3)*smoothstep(f,.52,.91)
    const a=i*5.21+time*(1.13+(i%8)*.14)-y*.083
    dummy.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius)
    dummy.rotation.set(a*5,i+time*6,a)
    dummy.updateMatrix();litter.setMatrixAt(i,dummy.matrix)
   }
   litter.instanceMatrix.needsUpdate=true
   litter.frustumCulled=false
  }
  state.growth=smoothstep(state.age,0,10)*(state.mode===2?1:f)
  const pulse=state.collapse?Math.exp(-Math.abs(state.collapse-1.62)*5):strike(time,cover,cam,sound)
  Object.assign(state,{cover,rain:r,pulse,gust,formation:f,time,wind:w})
  if(!region){
   const dusk=(1-smoothstep(Math.abs(day),0,.68))*.98
   sky.material.uniforms.solar.value.set(-.23,.56-.52*dusk,1).normalize()
   sky.material.uniforms.bolt.value.copy(state.strike)
   sky.material.uniforms.dusk.value=dusk
   sun.color.set(night?0x91b3ff:0xfff1d9).lerp(new T.Color(0xffb263),night?0:dusk)
   sun.intensity=(.29+3.95*sunlight)*(1-.81*cover)+pulse*2
   hemi.intensity=(.105+.83*sunlight)*(1-.32*cover)+pulse*3
   scene.environmentIntensity=(night?.026:.48)*(1-.5*r)
   scene.fog.density=.0018+.0027*r
   scene.fog.color.set(night?0x2e3d52:0xdce9f0).lerp(new T.Color(0xf2b995),night?0:dusk).lerp(new T.Color(night?0x1d2b37:0x809598),cover)
   const u=sky.material.uniforms
   u.storm.value=cover;u.elapsed.value=time;u.flash.value=pulse
   for(const m of road){m.material.roughness=.85-r*.28;if(m.material.map)m.material.color.setScalar(1-cover*.45)}
   scene.userData.gold=night?0:dusk*(1-cover*.96)
   trees(time,center,gust,f,(night?.07:1-cover*.45)+pulse,cam);vortex(center,time,f,(night?.084:1)+pulse*2)
  }
  let band=0
  for(let i=0;i<debris.length;i++){
   const {b,size}=debris[i]
   cratePose.position.copy(b.translation());cratePose.quaternion.copy(b.rotation())
   cratePose.scale.set(size,size*.69,size);cratePose.updateMatrix()
   crates.setMatrixAt(i,cratePose.matrix)
   if(i%4===0)for(const x of [-.32,.32]){
    strapPose.makeScale(.038/size,.71/.69,1.01).setPosition(x,0,0)
    straps.setMatrixAt(band++,strapWorld.multiplyMatrices(cratePose.matrix,strapPose))
   }
  }
  for(const batch of [crates,straps]){
   batch.instanceMatrix.needsUpdate=true
   batch.computeBoundingSphere()
  }
  water(dt,cam,w,r,r>.05?state.wipers:0,car,sound)
  if(sound.loops.mud){
   if(!sound.loops.rain){
    const buffer=sound.loops.mud.source.buffer
    sound.loop('rain',buffer,2300,.75);sound.loop('roar',buffer,98,.76)
   }
   const swell=.77+.17*Math.sin(time*.52)+.06*Math.sin(time*1.82)
   sound.set('roof',r*swell*(sound.cabin?.26:.06))
   sound.set('rain',r*swell*(sound.cabin?.003:.014))
   sound.set('roar',Math.min(.32,w.length()*.0036)*swell*state.spin,.76+.12*Math.sin(time*.37))
  }
 }
 return state
}
