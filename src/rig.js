import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const V=T.Vector3,pi=Math.PI
function finish(color,roughness=.55,metalness=.08,file){
 const m=new T.MeshStandardMaterial({color,roughness,metalness})
 if(file){
  const loader=new T.TextureLoader()
  m.normalMap=loader.load(import.meta.env.BASE_URL+file+'.jpg')
  m.normalScale.setScalar(.78)
  m.roughnessMap=loader.load(import.meta.env.BASE_URL+file+'_rough.jpg')
  m.roughness=.94
  m.map=loader.load(import.meta.env.BASE_URL+file+'_diff.jpg',tex=>{
   const c=document.createElement('canvas')
   c.width=c.height=1024
   const ctx=c.getContext('2d')
   ctx.filter='grayscale(1) contrast(145%) brightness(130%)'
   ctx.drawImage(tex.image,0,0)
   tex.image=c;tex.needsUpdate=true
  })
  for(const t of [m.map,m.normalMap,m.roughnessMap]){
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
  }
 }
 return m
}
export const sand=finish(0xb99c78,.32,.34),black=finish(0x151619),rubber=finish(0x202124,.94),
 trim=finish(0x303136,.54),steel=finish(0x9ca0a4,.28,.84),alloy=finish(0x43454a,.38,.68),
 leather=finish(0x48474a,.67,.03,'leather_red_02'),fabric=finish(0x61636a,.9,0,'fabric_pattern_07'),
 voidM=finish(0x06080a,.98),red=finish(0x9e1012,.23),amber=finish(0xff971a,.25),
 lamp=new T.MeshStandardMaterial({color:0xf5ffff,emissive:0xa6bbcc}),
 glass=new T.MeshStandardMaterial({color:0x527183,roughness:.12,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false})
export function group(parent,name,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g
}
export function mesh(p,geo,m,x,y,z){
 const a=new T.Mesh(geo,m);a.position.set(x,y,z);p.add(a);return a
}
export function box(p,m,x,y,z,w,h,d,r=0){
 return mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function cyl(p,m,x,y,z,r,h,axis='y',n=32){
 const o=mesh(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z)
 if(axis==='z')o.rotation.x=pi/2
 if(axis==='x')o.rotation.z=pi/2
 return o
}
export function ring(p,m,x,y,z,r,t,axis='z',n=56){
 const o=mesh(p,new T.TorusGeometry(r,t,10,n),m,x,y,z)
 if(axis==='x')o.rotation.y=pi/2
 if(axis==='y')o.rotation.x=pi/2
 return o
}
export function bar(p,m,a,b,r){
 const v=new V(...a),u=new V(...b),c=v.clone().lerp(u,.5)
 const o=cyl(p,m,...c,r,v.distanceTo(u),'y',12)
 o.quaternion.setFromUnitVectors(new V(0,1,0),u.sub(v).normalize())
 return o
}
// Profile coordinates run along the vehicle and vertically.
export function panel(p,m,x,pts,d,r=.009){
 const shape=new T.Shape(pts.map(([z,y])=>new T.Vector2(-z,y)))
 const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:r,bevelThickness:r,bevelSegments:3})
 g.translate(0,0,-d/2);g.rotateY(pi/2)
 return mesh(p,g,m,x,0,0)
}
// Bake static details per pivot and finish, leaving the articulation tree intact.
export function batch(g){
 const sets=new Map()
 for(const a of [...g.children]){
  if(a.isGroup){batch(a);continue}
  if(!a.isMesh||a.userData.live)continue
  a.updateMatrix()
  const geo=a.geometry.index?a.geometry.toNonIndexed():a.geometry
  geo.applyMatrix4(a.matrix)
  if(a.material.normalMap){
   const {position:v,normal:n,uv}=geo.attributes
   const scale=a.material===leather?2.4:1.8
   for(let i=0;i<v.count;i+=3){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
    for(let j=i;j<i+3;j++)uv.setXY(j,scale*(x>y&&x>z?v.getZ(j):v.getX(j)),scale*(y>x&&y>z?v.getZ(j):v.getY(j)))
   }
  }
  if(!sets.has(a.material))sets.set(a.material,[])
  sets.get(a.material).push(geo);g.remove(a)
 }
 for(const [mat,parts] of sets){
  const obj=mesh(g,mergeGeometries(parts),mat,0,0,0)
  obj.castShadow=mat!==glass;obj.receiveShadow=true
 }
}
