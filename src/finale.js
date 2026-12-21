import * as T from 'three'
import {elevation} from './basin'

export function finale(model,storm){
 const scene=model.parent
 const light=new T.PointLight(0x9efaff,0,56,1.4)
 const beam=new T.Group()
 const rings=[]
 scene.add(light,beam)
 for(const [r,opacity] of [[.085,1],[.22,.32],[.65,.09]]){
  const ray=new T.Mesh(new T.CylinderGeometry(r*2,r,1,24),new T.MeshBasicMaterial({color:0x9eefff,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
  beam.add(ray)
 }
 for(let i=0;i<4;i++){
  const ring=new T.Mesh(new T.TorusGeometry(1,.009,6,128),new T.MeshBasicMaterial({color:0xbfffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  ring.rotation.x=Math.PI/2;scene.add(ring);rings.push(ring)
 }
 const origin=new T.Vector3(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
 const ease=T.MathUtils.smoothstep
 return (camera,t)=>{
  document.body.classList.toggle('cinematic',!!t)
  if(!t){
   beam.visible=false;light.intensity=0
   for(const ring of rings)ring.visible=false
   if(camera.fov!==76){camera.fov=76;camera.updateProjectionMatrix()}
   return
  }
  origin.set(0,2.69,-.33).applyQuaternion(model.quaternion).add(model.position)
  const target=storm.center.clone();target.y+=25
  direction.subVectors(target,origin)
  const length=direction.length()
  direction.normalize()
  const energy=ease(t,.5,1.45)*(1-ease(t,3.5,5))
  light.position.copy(origin);light.position.y+=1
  light.intensity=energy*(170+45*Math.sin(t*23))
  beam.visible=energy>.001
  beam.quaternion.setFromUnitVectors(up,direction)
  beam.scale.set(energy,length*energy,energy)
  beam.position.copy(origin).addScaledVector(direction,length*energy/2)
  rings.forEach((o,i)=>{
   const age=t-1.5-i*.46
   o.visible=age>=0&&age<3.2
   if(!o.visible)return
   o.position.copy(target);o.position.y+=age*6-13+i*6
   o.scale.setScalar(1+age*22);o.material.opacity=.84*(1-ease(age,.25,3.2))
  })
  const wide=ease(t,.21,5.8)
  const angle=Math.atan2(direction.x,direction.z)+.72-t*.223
  const radius=7+wide*83
  camera.position.set(origin.x-Math.sin(angle)*radius,origin.y+.5+wide*28,origin.z-Math.cos(angle)*radius)
  camera.position.y=Math.max(camera.position.y,(storm.height||elevation)(camera.position.x,camera.position.z)+3)
  camera.lookAt(origin.clone().lerp(target,.05+.93*wide))
  camera.fov=54+wide*5;camera.updateProjectionMatrix()
 }
}
