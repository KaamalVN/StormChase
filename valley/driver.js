import * as T from 'three/webgpu'
import {buildSUV} from '../src/suv'
import {displays} from '../src/displays'
import {lamp,red} from '../src/rig'
import {START_Z,OPENING_STRETCH,TREE_STRIDE,TREE,CHUNK_LEN} from './engine/world/config'

export function driver({world,origin,scene,camera,tod,lighting,renderer,streamer}){
 const model=buildSUV(),part=n=>model.getObjectByName(n)
 scene.add(model)
 const dash=displays(model,renderer,scene)
 const map=document.createElement('canvas')
 map.width=384;map.height=230
 const pen=map.getContext('2d'),tex=new T.CanvasTexture(map)
 tex.colorSpace=T.SRGBColorSpace
 part('MAST_FEED').material.map=tex
 // Use the streamer's existing cells as a broad phase for trunk collisions.
 const chunks=new Map()
 streamer.onChunk({add:d=>chunks.set(d.index,d.trees),remove:i=>chunks.delete(i)})
 function blocked(x,z){
  for(let i=Math.floor((z-2)/CHUNK_LEN);i<=Math.floor((z+2)/CHUNK_LEN);i++){
   const trees=chunks.get(i),local=z-i*CHUNK_LEN
   if(!trees)continue
   for(const {box,ranges} of trees.cells){
    if(x<box[0]-2||x>box[3]+2||local<box[2]-2||local>box[5]+2)continue
    for(let j=0;j<TREE.BUSH*2;j+=2){
     for(let n=ranges[j];n<ranges[j]+ranges[j+1];n++){
      const k=n*TREE_STRIDE
      if((x-trees.data[k])**2+(local-trees.data[k+2])**2<1.9)return true
     }
    }
   }
  }
  return false
 }
 const keys=new Set(),speed=document.querySelector('#speed')
 const {height,waterLevelAt}=world.terrain,{clamp,damp}=T.MathUtils
 const car={speed:0,inside:false,update}
 let x,z,yaw,steer,orbit,pitch
 function reset(){
  z=START_Z;x=world.track.X(z)+OPENING_STRETCH.lane
  yaw=Math.atan(world.track.slopeX(z));steer=orbit=car.speed=0;pitch=.235
 }
 reset()
 addEventListener('keydown',e=>{
  keys.add(e.code)
  if(e.repeat)return
  if(e.code==='KeyR')reset()
  if(e.code==='KeyV'){
   car.inside=!car.inside;orbit=0;pitch=car.inside?.09:.18
   camera.fov=car.inside?76:59;camera.updateProjectionMatrix();lighting.cameraChanged()
  }
  if(e.code==='KeyT')tod.set(tod.t<.35?.49:tod.t<.7?.96:.08)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>keys.clear())
 addEventListener('pointermove',e=>{
  if(!(e.buttons&1))return
  orbit-=e.movementX*.004;pitch=clamp(pitch+e.movementY*.004,-.4,1.25)
 })
 const beam=new T.SpotLight(0xffefce,0,85,.48,.6,1.7)
 beam.position.set(0,1.04,2.62);beam.target.position.set(0,0,22)
 model.add(beam,beam.target)
 const eye=new T.Vector3(),target=new T.Vector3()
 function update(dt){
  const down=k=>Number(keys.has(k)),gas=down('KeyW')-down('KeyS')
  const braking=down('Space')||car.speed*gas<0
  steer=damp(steer,(down('KeyA')-down('KeyD'))*.55/(1+.004*car.speed**2),8,dt)
  const accel=braking?12:gas?5:1.7
  car.speed+=clamp((down('Space')?0:gas>0?31:gas<0?-10:0)-car.speed,-dt*accel,dt*accel)
  const distance=car.speed*dt
  yaw+=distance*Math.tan(steer)/3.1
  const s=Math.sin(yaw),c=Math.cos(yaw),nx=x+s*distance,nz=z+c*distance
  const level=waterLevelAt(nx,nz),h=height(nx,nz)
  if(blocked(nx,nz)||(level!=null&&h<level)||Math.abs(nx-world.track.X(nz))>430||Math.abs(h-height(x,z))>Math.abs(distance)*.74+.02)car.speed=0
  else{x=nx;z=nz}
  origin.update(z)
  const ground=(a,b)=>height(x+s*a+c*b,z+c*a-s*b)
  const front=ground(1.55,0),rear=ground(-1.55,0)
  model.position.set(x,(front+rear)*.5+.014,z-origin.z)
  model.rotation.set(-Math.atan((front-rear)/3.1),yaw,Math.atan((ground(0,1)-ground(0,-1))/2),'YXZ')
  for(const id of ['FL','FR','RL','RR']){
   part('WHEEL_'+id).rotation.x+=distance/.476
   if(id[0]==='F')part('STEER_'+id).rotation.y=steer
  }
  part('STEERING_WHEEL').rotation.z=-steer*5
  beam.intensity=2400*tod.params.lamps
  lamp.emissiveIntensity=.3+3*tod.params.lamps
  red.emissive.set(braking?0xff1202:0x950d02);red.emissiveIntensity=braking?2:tod.params.lamps
  speed.textContent=Math.round(Math.abs(car.speed)*3.6)
  dash(car,dt,car.inside)
  if(car.inside){
   camera.position.set(.48,1.641,-.239).applyQuaternion(model.quaternion).add(model.position)
   camera.quaternion.copy(model.quaternion);camera.rotateY(Math.PI+orbit);camera.rotateX(-pitch)
   pen.fillStyle='#10222a';pen.fillRect(0,0,384,230)
   pen.strokeStyle='#eac283';pen.lineWidth=6;pen.beginPath()
   for(let i=-80;i<170;i+=4)pen.lineTo(192-(world.track.X(z+i)-x),154-i)
   pen.stroke();pen.fillStyle='#fff';pen.font='bold 17px monospace';pen.fillText('N ↑    VALLEY LINE',15,26)
   pen.translate(192,154);pen.rotate(-yaw);pen.fillText('▲',-5,5);pen.resetTransform();tex.needsUpdate=true
  }else{
   target.copy(model.position);target.y+=1.55
   camera.position.set(-Math.sin(yaw+orbit)*7.8*Math.cos(pitch),7.8*Math.sin(pitch),-Math.cos(yaw+orbit)*7.8*Math.cos(pitch)).add(target)
   camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z+origin.z)+.65)
   camera.lookAt(target)
  }
  camera.updateMatrixWorld()
  eye.copy(camera.position);eye.z+=origin.z
  return eye
 }
 return car
}
