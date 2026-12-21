import {finale} from './finale'
import {menu,settings} from './menu'
import {createHunt} from './hunt'

import {createWorld,dt} from './physics'
import {Player} from './player'
import {Vehicle} from './vehicle'
import {View} from './camera'
import {Interaction} from './interaction'
import {Input} from './input'
import {JeepAudio} from './audio'

const world=await createWorld()
const view=new View()
async function boot(){
 if(!new URLSearchParams(location.search).has('webgl')&&navigator.gpu){
  try{
   const gpu=await import('../valley/game')
   return await gpu.setup(world,view.camera)
  }catch(e){
   console.error(e)
   location.replace('?webgl')
   return new Promise(()=>{})
  }
 }
 return (await import('./scene')).setup(world)
}
const {model,renderer,render,update,lights,storm,region}=await boot()
const car=new Vehicle(world,model),player=new Player(world)
if(region){region.spawn(car);player.terrain=true}
const state=new Interaction(world,player,car)
const sound=new JeepAudio(renderer.domElement)
const hunt=createHunt(state,view,storm,sound)
const sequence=finale(model,storm)
const input=new Input(renderer.domElement,key=>{
  if(hunt.pulse)return
  sound.key(key,state)
  storm.key(key)
  if(key==='KeyT')region?.skipTime()
  hunt.key(key)
  if(key!=='KeyN')lights.toggle(key)
  if(key==='KeyE'&&!hunt.locked&&!hunt.armed)state.use(view)
  if(key==='KeyV'&&state.inside&&!state.moving){
    const orbit=!view.orbit
    view.reset()
    view.orbit=orbit
    if(orbit){view.pitch=-.125;view.yaw=0}
  }
})
function resize(){
  renderer.setSize(innerWidth,innerHeight)
  view.camera.aspect=innerWidth/innerHeight
  view.camera.updateProjectionMatrix()
}
window.onresize=resize
resize()
menu(renderer,state,view,sound,hunt)
let last=performance.now(),bank=0
function frame(now){
  const elapsed=Math.max(.0001,Math.min(.1,(now-last)/1000))
  last=now
  if(!input.locked||hunt.end){requestAnimationFrame(frame);return}
  bank+=elapsed
  while(bank>=dt){
    car.anchored=hunt.locked;car.braking=hunt.armed
    region?.nearby(model.position)
    storm.step(dt,car)
    if(!hunt.locked)car.step(input.keys,state.inside&&!state.moving&&input.locked&&!hunt.armed)
    world.step()
    car.sync()
    hunt.step(dt)
    state.update(dt)
    if(!state.inside&&!state.moving)player.step(input.keys)
    bank-=dt
  }
  input.dx*=settings.sensitivity;input.dy*=settings.sensitivity
  if(!hunt.pulse)view.update(elapsed,input,state)
  else input.dx=input.dy=0
  sequence(view.camera,hunt.pulse)
  sound.update(elapsed,state,view,input)
  storm.update(elapsed,view.camera,car,sound)
  hunt.draw()
  lights.sync(state.inside&&(input.keys.has('Space')||input.keys.has(car.speed>0?'KeyS':'KeyW')&&Math.abs(car.speed)>.35))
  update(car,elapsed,state.inside&&!view.orbit||view.camera.position.distanceTo(model.position)<3)
  render(view.camera,!hunt.pulse&&state.inside&&!view.orbit&&!state.moving,elapsed)
  requestAnimationFrame(frame)
}
if(import.meta.env.DEV&&location.search==='?test')window.demo={hunt,storm,sound,world,car,player,view,state,input,renderer}
requestAnimationFrame(frame)



