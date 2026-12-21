import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const V=T.Vector3
export function lightning(scene,storm){
 const group=new T.Group(),light=new T.PointLight(0xc6daff,0,230,1.5)
 scene.add(group,light)
 let next=6,start=-10,duration=0,index=0
 function build(){
  for(const child of [...group.children]){child.geometry.dispose();child.material.dispose();group.remove(child)}
  const parts=[]
  function arc(a,b,r,depth){
   if(depth){
    const m=a.clone().lerp(b,.5).addScaledVector(new V(Math.random()-.5,Math.random()*.4-.2,Math.random()-.5),a.distanceTo(b)*.52)
    arc(a,m,r,depth-1);arc(m,b,r*.968,depth-1)
    if(depth>2&&Math.random()<.4)arc(m,m.clone().add(new V(Math.random()-.5,-.47,Math.random()-.5).multiplyScalar(a.distanceTo(b)*.85)),r*.51,depth-2)
    return
   }
   const d=b.clone().sub(a)
   const geo=new T.CylinderGeometry(r,r,d.length()+r,5)
   geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()))
   geo.translate(...a.clone().lerp(b,.5));parts.push(geo)
  }
  const root=storm.strike
  root.set(storm.center.x+(Math.random()<.5?-1:1)*(31+Math.random()*74),storm.center.y+87,storm.center.z+Math.random()*60-20)
  const ground=root.clone().add(new V(Math.random()*54-27,-87,Math.random()*50-25))
  arc(root,ground,.225,7)
  for(let i=0;i<3;i++)arc(root,root.clone().add(new V(Math.random()*120-60,-Math.random()*24,Math.random()*70-35)),.106,5)
  const bolt=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color:0xeefaff,fog:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  group.add(bolt);light.position.copy(ground);light.position.y=21
  return ground
 }
 return (time,r,cam,sound)=>{
  if(time>next&&r>.48){
   next=time+5+Math.random()*10;start=time;duration=.29+Math.random()*.36
   const ground=build(),dist=ground.distanceTo(cam.position)
   sound.play('thunder'+index,Math.min(.53,56/(dist+35)),.78+Math.random()*.43,dist/343,Math.max(-.65,Math.min(.65,(cam.position.x-ground.x)/dist)))
   index=(index+1+Math.floor(Math.random()*2))%3
  }
  const age=time-start
  const pulse=age>duration?0:Math.exp(-age*16)+.73*Math.exp(-Math.abs(age-duration*.58)*44)+.43*Math.exp(-Math.abs(age-duration*.83)*55)
  group.visible=pulse>.035
  if(group.visible)group.children[0].material.opacity=Math.min(1,pulse*3)
  light.intensity=pulse*4200
  return pulse
 }
}
