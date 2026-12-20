import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {elevation} from './basin'
const V=T.Vector3
// Rural water pumps, utility lines and field boundaries.
export function landmarks(scene,world){
 const rotors=[],fixed=[],wires=[]
 function piece(geo,col,x,y,z,list=fixed){
  geo.translate(x,y,z)
  const rgb=new T.Color(col),colors=[]
  for(let i=0;i<geo.attributes.position.count;i++)colors.push(...rgb)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));list.push(geo)
 }
 function tube(a,b,r,col){
  const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a)
  const geom=new T.CylinderGeometry(r,r,axis.length(),7)
  geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()))
  piece(geom,col,...mid)
 }
 function paint(list){
  const obj=new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.21}))
  obj.receiveShadow=true;obj.castShadow=true;scene.add(obj)
  return obj
 }
 for(const [x,z] of [[19,39],[-55,282],[88,572],[-210,650],[433,-118],[256,768],[-65,-221]]){
  const y=elevation(x,z),hub=new V(x,y+10,z)
  for(const a of [-1,1])for(const b of [-1,1]){
   const foot=new V(x+a*1.51,y-.54,z+b*1.51)
   tube(foot,hub,.071,0x675c50)
   for(let j=0;j<4;j++){
    const v=foot.clone().lerp(hub,j*.22),u=foot.clone().lerp(hub,(j+1)*.22)
    u.x=2*x-u.x;tube(v,u,.028,0x524738)
   }
  }
  world.createCollider(R.ColliderDesc.cuboid(.89,5,.89).setTranslation(x,y+5,z))
  const blades=[]
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8
   piece(new T.BoxGeometry(.31,1.43,.054).rotateY(.34).translate(0,1.53,0).rotateZ(a),i%3?0x989b94:0x9e6451,0,0,0,blades)
   piece(new T.BoxGeometry(.048,1.56,.055).translate(0,.8,0).rotateZ(a),0x3a3835,0,0,0,blades)
  }
  piece(new T.TorusGeometry(1.89,.043,5,48),0x494342,0,0,.06,blades)
  piece(new T.CylinderGeometry(.23,.3,.54,16).rotateX(Math.PI/2),0x903e2b,0,0,0,blades)
  const rotor=paint(blades)
  rotor.position.copy(hub);rotor.rotation.y=x>0?-.49:.43;rotors.push(rotor)
 }
 for(let i=-39;i<=39;i++){
  const x=-13,z=i*51+22,y=elevation(x,z)
  piece(new T.CylinderGeometry(.096,.163,8.2,9),0x584331,x,y+4,z)
  piece(new T.BoxGeometry(3.4,.16,.18),0x624d38,x,y+7.45,z)
  world.createCollider(R.ColliderDesc.cylinder(4,.14).setTranslation(x,y+4,z))
  for(const dx of [-1.47,-.39,1.47]){
   piece(new T.CylinderGeometry(.08,.08,.37,7),0x37413f,x+dx,y+7.67,z)
   if(i===39)continue
   const pt=t=>new V(x+dx,y+7.84-3.5*t*(1-t),z+51*t)
   for(let j=0;j<15;j++)wires.push(pt(j/15),pt((j+1)/15))
  }
 }
 paint(fixed)
 scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(wires),new T.LineBasicMaterial({color:0x22221b,transparent:true,opacity:.78})))
 return (dt,gust)=>rotors.forEach((o,i)=>o.rotation.z+=dt*(.38+Math.abs(gust)*.12+i*.045))
}
