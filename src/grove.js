import * as T from 'three'
import {elevation} from './basin'
const loader=new T.TextureLoader()
export function surfaceMap(name,type='diff',repeat=1){
 const map=loader.load(import.meta.env.BASE_URL+'valley/'+name+'_'+type+'_1k.jpg')
 map.colorSpace=type==='diff'?T.SRGBColorSpace:T.NoColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.setScalar(repeat);map.anisotropy=4
 return map
}
export async function loadPlants(){
 const manifest=await (await fetch(import.meta.env.BASE_URL+'valley/meshes.json')).json()
 return Promise.all(manifest.map(async entry=>{
  const {texture,length,id,mask}=entry
  const file=await (await fetch(import.meta.env.BASE_URL+'valley/'+texture+'.bin')).arrayBuffer()
  const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(file,0,length),8)
  for(const [key,size,start] of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(key,new T.InterleavedBufferAttribute(data,size,start))
  g.setIndex(new T.BufferAttribute(new Uint32Array(file,length*4),1))
  const map=surfaceMap(texture),normalMap=surfaceMap(texture,'nor_gl')
  const alphaMap=mask?loader.load(import.meta.env.BASE_URL+'valley/'+id+'.png'):null
  for(const tex of [map,normalMap,alphaMap])if(tex)tex.flipY=false
  const mat=new T.MeshStandardMaterial({map,normalMap,alphaMap,alphaTest:mask?.42:0,side:T.DoubleSide,roughness:.89})
  return {g,mat,id}
 }))
}
// Keep detailed trunks, leaves and roadside plants in a moving near field.
export function grove(scene,plants,trees,uniforms){
 const groups=new Map(),dummy=new T.Object3D()
 for(const {id,g,mat} of plants){
  const tree=id.includes('tree'),rock=id==='rock_07'
  const count=tree?14:rock?25:id==='shrub_02'?54:165
  if(!rock){
   mat.customProgramCacheKey=()=>id
   mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='uniform float time, gust, strength;uniform vec3 storm;\n'+s.vertexShader.replace('#include <project_vertex>',`
     vec4 wp=instanceMatrix*vec4(transformed,1.);
     vec2 q=wp.xz-storm.xz;
     vec2 wind=vec2(gust,.2*gust)+strength*vec2(-q.y-q.x*.45,q.x-q.y*.45)*1100./(dot(q,q)+83.);
     float h=max(0.,wp.y-instanceMatrix[3].y);
     float sway=.64+.18*sin(time*3.+wp.x*.45+wp.z*.26)+.08*sin(time*7.+wp.x*3.);
     wp.xz+=wind/(15.+length(wind))*sway*h*min(1.,h*${tree?'.032':'1.65'});
     vec4 mvPosition=viewMatrix*wp;
     gl_Position=projectionMatrix*mvPosition;`)
   }
  }
  const batch=new T.InstancedMesh(g,mat,count)
  batch.receiveShadow=true;batch.castShadow=tree||rock
  batch.frustumCulled=false;batch.count=0
  if(!tree)batch.layers.set(1)
  scene.add(batch)
  if(!groups.has(id))groups.set(id,{batches:[],count,tree})
  groups.get(id).batches.push(batch)
 }
 let previous=new T.Vector3(Infinity,0,0)
 function scatter(x,z,id){
  const items=[]
  for(let i=Math.floor(x/24)-3;i<=Math.floor(x/24)+3;i++)for(let j=Math.floor(z/24)-3;j<=Math.floor(z/24)+3;j++){
   let seed=(i*29791+j*9091+id.charCodeAt(0)*953)|0
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const blooms=id==='flower_gazania',small=blooms||id==='grass_medium_01'
   for(let k=0;k<(small?10:4);k++){
    const u=(i+rand())*24,v=(j+rand())*24
    for(let n=0;n<(small?9:2);n++){
     const X=small&&k<5?Math.sign(u||1)*(4.2+rand()*4):u+rand()*5,Z=v+rand()*4
     const yaw=rand()*6.28,scale=(.58+rand()*.84)*(blooms?1.38:id==='shrub_02'?.75:1.55)
     if(Math.abs(X)<4.1)continue
     items.push({x:X,z:Z,scale,yaw})
    }
   }
  }
  return items
 }
 return camera=>{
  if(previous.distanceToSquared(camera.position)<9)return
  previous.copy(camera.position)
  const {x,z}=previous
  for(const [id,{tree,count,batches}] of groups){
   const candidates=tree?trees.filter(a=>a.id===id):scatter(x,z,id)
   const dist=a=>(x-a.x)**2+(z-a.z)**2
   const nearest=candidates.filter(a=>dist(a)<(tree?120:58)**2).sort((a,b)=>dist(a)-dist(b)).slice(0,count)
   for(const batch of batches){
    batch.count=nearest.length
    nearest.forEach((a,i)=>{
     dummy.position.set(a.x,elevation(a.x,a.z)-(tree?.14:.035),a.z)
     dummy.scale.setScalar(a.scale);dummy.rotation.y=a.yaw
     dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix)
     batch.setColorAt(i,new T.Color().setScalar(.72+.27*Math.sin(a.x*1.9)))
    })
    batch.instanceMatrix.needsUpdate=true
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true
   }
  }
 }
}
