import {createWorld,dt} from './src/physics.js'
import {Vehicle} from './src/vehicle.js'
import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import assert from 'node:assert/strict'
for(const scenario of ['ramp','wall','turn']){
 const world=await createWorld()
 const model=new T.Group()
 for(const a of [-1,1])for(const b of [-1,1]){
 const hub=new T.Group()
 hub.name='SUSP_'+(a>0?'F':'R')+(b>0?'L':'R')
 hub.position.set(b,.476,1.48*a)
 model.add(hub)
 }
 const part=model.getObjectByName.bind(model)
 model.getObjectByName=n=>n.startsWith('STEER_R')?undefined:part(n)||new T.Group()
 const car=new Vehicle(world,model)
 world.createCollider(R.ColliderDesc.cuboid(600,1,600).setTranslation(0,-1,0))
 if(scenario==='wall')world.createCollider(R.ColliderDesc.cuboid(3,.55,.6).setTranslation(0,.55,110))
 if(scenario==='ramp')world.createCollider(R.ColliderDesc.cuboid(3.5,.25,5).setTranslation(0,5*Math.sin(.14)-.25,30).setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.14)))
 let peak=0,height=0,lean=1
 const keys=new Set(['KeyW'])
 for(let i=0;i<1600;i++){
 if(i===1100&&scenario==='turn')keys.add('KeyA')
 car.step(keys,true);world.step();car.sync()
 height=Math.max(height,model.position.y)
 peak=Math.max(peak,car.speed)
 lean=Math.min(lean,new T.Vector3(0,1,0).applyQuaternion(model.quaternion).y)
 }
 console.log(scenario,peak,height,lean,model.position.toArray())
 assert(lean>.75)
 if(scenario==='wall')assert(model.position.z<110)
 if(scenario==='ramp')assert(height>1&&Math.abs(model.position.y)<.1)
 if(scenario==='turn')assert(peak>30&&Math.abs(model.position.x)>10)
 world.free()
}

