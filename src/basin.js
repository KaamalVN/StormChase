import {buildings} from './farms'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const V=T.Vector3
export function elevation(x,z){
 return T.MathUtils.smoothstep(Math.abs(x),12,195)*(14+7*Math.sin(x*.014+z*.008)+6*Math.cos(z*.018-x*.004)+3*Math.cos(z*.031+x*.038))
}
export function ground(scene,world){
 const g=new T.PlaneGeometry(4096,4096,512,512).rotateX(-Math.PI/2)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,elevation(p.getX(i),p.getZ(i)))
 g.computeVertexNormals()
 const floor=new T.Mesh(g,new T.MeshStandardMaterial())
 floor.receiveShadow=true;scene.add(floor)
 world.createCollider(R.ColliderDesc.trimesh(p.array,g.index.array))
 return floor
}
export function settlement(scene,world){
 const homes=[],pieces=[]
 function home(x,z,index){
  const y=elevation(x,z)
  const {parts,half}=buildings(scene,x,y,z,index)
  const collider=world.createCollider(R.ColliderDesc.cuboid(...half).setTranslation(x,y+half[1]-.55,z))
  homes.push({x,z,parts,collider,dead:false})
 }
 home(-25,49,0);home(-34,68,1);home(54,121,3);home(63,104,2);home(31,-58,6)
 for(let i=0;i<126;i++){
  const z=i<4?200+i*51:Math.sin(i*53.42)*1790
  const x=i<4?[-15,21,-24,18][i]:(i%2?1:-1)*(37+(i%3?80:1220)*Math.abs(Math.cos(i*6.98)))
  if(homes.every(h=>Math.hypot(h.x-x,h.z-z)>25))home(x,z,i)
 }
 const timber=new T.MeshStandardMaterial({color:0x846347})
 const geo=new T.BoxGeometry(3,.18,.72)
 return {homes,step(dt,storm,force){
  if(storm.mode&&storm.age>13)for(const h of homes){
   if(h.dead||Math.hypot(h.x-storm.center.x,h.z-storm.center.z)>29)continue
   h.dead=true;storm.destroyed++
   h.parts.forEach(o=>o.visible=false)
   world.removeCollider(h.collider,true)
   for(let i=0;i<12;i++){
    const mesh=new T.Mesh(geo,timber);scene.add(mesh)
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(h.x+i%3*2-2,elevation(h.x,h.z)+i*.43+1,h.z+i%4*2-3))
    world.createCollider(R.ColliderDesc.cuboid(1.5,.09,.36).setDensity(19),body)
    body.setAngvel(new V(1,i*.37,2),true);pieces.push({mesh,body})
   }
  }
  for(const {body,mesh} of pieces){
   if(!body.isSleeping()||Math.hypot(mesh.position.x-storm.center.x,mesh.position.z-storm.center.z)<60)force(body,.58,dt)
   mesh.position.copy(body.translation());mesh.quaternion.copy(body.rotation())
  }
 }}
}
