import R from '@dimforge/rapier3d-compat'
import {Vector3,Quaternion} from 'three'
import {START_Z,TREE,TREE_STRIDE} from './engine/world/config'
import {path,mission} from '../src/hunt'

export function regionFor(map,physics,streamer){
 const roadX=map.track.X,height=map.terrain.height,start=START_Z
 let base=start,repeat=false,phase=0,rate=5,amplitude=21
 const felled=new Set()
 function damage(storm,breakTree){
  const radius=storm.radius*1.38,center=storm.center
  for(const [index,chunk] of chunks){
   if(Math.abs(index*200+100-center.z)>radius+100)continue
   for(const t of chunk.trunks){
    if(t.down||(t.x-center.x)**2+(t.z-center.z)**2>radius**2)continue
    t.down=true;felled.add(t.key)
    chunk.trees.uproot?.(t.k)
    if(t.body){physics.removeCollider(t.body,true);t.body=null}
    breakTree(t)
    storm.felled++
   }
  }
 }
 function overWater(p,r){
  for(let i=-1;i<8;i++){
   const x=p.x+(i<0?0:r*Math.cos(i*.785398)),z=p.z+(i<0?0:r*Math.sin(i*.785398))
   const level=map.terrain.waterLevelAt(x,z)
   if(level!=null&&height(x,z)<level-.08)return true
  }
  return false
 }
 const chunks=new Map(),ruins=new Set()
 function populate(home,homes){
  streamer.onChunk({
   add({index,z0,terrain,trees}){
    const colliders=[]
    const add=desc=>colliders.push(physics.createCollider(desc))
    // Use the exact vertices and triangle diagonals drawn by the worker.
    const indices=new Uint32Array(terrain.parts.reduce((n,p)=>n+p.indices.length,0))
    let at=0
    for(const part of terrain.parts){indices.set(part.indices,at);at+=part.indices.length}
    add(R.ColliderDesc.trimesh(terrain.position,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES).setTranslation(0,0,z0))
    const lots=[]
    for(let i=0;i<4;i++){
     const z=z0+24+i*49,seed=Math.abs(index*13+i*17)
     const x=roadX(z)+(seed%2?1:-1)*(15+seed%11)
     if(Math.abs(height(x+4,z)-height(x-4,z))>3||map.terrain.waterLevelAt(x,z)!=null)continue
     lots.push({x,z})
     if(ruins.has(z))continue
     const fuel=index===9?i===1:i===0&&index%2===1
     home(x,z,fuel?7:(index*5+i*2+1001)%7)
     homes.at(-1).chunk=index
    }
    const trunks=[]
    for(const {ranges} of trees.cells)for(let j=0;j<TREE.BUSH*2;j+=2){
     for(let n=ranges[j];n<ranges[j]+ranges[j+1];n++){
      const k=n*TREE_STRIDE,d=trees.data,x=d[k],z=z0+d[k+2]
      const key=index+":"+k
      if(felled.has(key)||map.terrain.waterLevelAt(x,z)!=null||Math.abs(x-roadX(z))<6||lots.some(p=>Math.abs(p.x-x)<7&&Math.abs(p.z-z)<7)){
       d[k+3]=0;continue
      }
      trunks.push({x,k,key,y:d[k+1],z,r:.17+d[k+3]*.21})
     }
    }
    chunks.set(index,{colliders,trunks,trees})
   },
   remove(index){
    const chunk=chunks.get(index)
    for(const c of chunk.colliders)physics.removeCollider(c,true)
    for(const t of chunk.trunks)if(t.body)physics.removeCollider(t.body,true)
    chunks.delete(index)
    for(let i=homes.length-1;i>=0;i--){
     const h=homes[i]
     if(h.chunk!==index)continue
     if(h.dead)ruins.add(h.z)
     else physics.removeCollider(h.collider,true)
     for(const part of h.parts){part.removeFromParent();part.geometry.dispose()}
     homes.splice(i,1)
    }
   }
  })
 }
 let last=new Vector3(Infinity,0,0)
 function nearby(p){
  if(last.distanceToSquared(p)<25)return
  last.copy(p)
  for(const [i,chunk] of chunks){
   if(Math.abs(i*200+100-p.z)>225&&!chunk.active)continue
   chunk.active=Math.abs(i*200+100-p.z)<=225
   for(const t of chunk.trunks){
    if(t.down)continue
    const d=(p.x-t.x)**2+(p.z-t.z)**2
    if(d<75**2&&!t.body)t.body=physics.createCollider(R.ColliderDesc.cylinder(4,t.r).setTranslation(t.x,t.y+3.7,t.z))
    if(d>95**2&&t.body){physics.removeCollider(t.body,true);t.body=null}
   }
  }
 }
 function recover(p){
  const x=roadX(p.z)
  const level=map.terrain.waterLevelAt(p.x,p.z)
  if(Math.abs(p.x-x)<440&&p.y>height(p.x,p.z)-.7&&(level==null||level<height(p.x,p.z)))return new Vector3(p.x,height(p.x,p.z),p.z)
  return new Vector3(x,height(x,p.z),p.z)
 }
 function spawn(car){
  const p=recover({x:roadX(start),y:0,z:start})
  p.y+=.018
  car.body.setTranslation(p,true)
  car.body.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.atan(map.track.slopeX(start))),true)
  car.roadX=roadX;car.water=map.terrain.waterLevelAt;car.sync();nearby(p)
  physics.step()
 }
 return {start,height,roadX,pond:map.terrain.pond,populate,spawn,nearby,recover,
  damage,overWater,
  restart(p){
   repeat=true;base=p.z+1500+Math.random()*450
   phase=Math.random()*6.283;rate=3.8+Math.random()*2.7;amplitude=24+Math.random()*32
  },
  path(t){
   if(repeat){
    const z=base+rate*Math.min(t,210)+Math.sin(t*.026)*38+Math.sin(Math.max(0,t-210)*.025)*rate*40
    return new Vector3(roadX(z)+amplitude*Math.sin(phase+t*.034)+13*Math.sin(t*.089),0,z)
   }
   const q=path(t)
   const z=base+(t<245?q.z:path(245).z+Math.sin((t-245)*.025)*185)
   const drift=mission===1?Math.min(21,Math.max(-21,q.x)):Math.sin(q.x/130)*64
   return new Vector3(roadX(z)+drift,0,z)
  }}
}
