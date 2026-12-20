// Pack the CC0 Poly Haven glTF sources as interleaved indexed meshes.
import fs from 'node:fs'
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js'
await opt.ready
const catalog=[]
for(const id of ['tree_small_02','island_tree_02','shrub_02','grass_medium_01','rock_07','flower_gazania']){
 const dir='raw/'+id+'/',j=JSON.parse(fs.readFileSync(dir+id+'.gltf'))
 const buf=fs.readFileSync(dir+j.buffers[0].uri)
 function read(index){
  const a=j.accessors[index],v=j.bufferViews[a.bufferView]
  const T=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
  return new T(buf.buffer,buf.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC2:2})[a.type])
 }
 for(const p of j.meshes[0].primitives){
  const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0)
  const material=j.materials[p.material]
  const texture=j.images[j.textures[material.pbrMetallicRoughness.baseColorTexture.index].source].uri.slice(9,-12)
  const leaf=texture.includes('leaves'),tree=id.includes('tree')
  let indices=read(p.indices)
  const data=[],idx=[]
  if(leaf){
   // Preserve canopy distribution, replacing individual leaf meshes with textured sprays.
   let seed=371
   const random=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
   for(let i=0;i<3200;i++){
    const k=3*indices[Math.floor(random()*indices.length)]
    const a=random()*6.28,b=random()*1.9-.95,s=.083+random()*.113
    const co=Math.cos(a),si=Math.sin(a),tilt=Math.sin(b),up=Math.cos(b)
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     data.push(pos[k]+s*(co*x-si*tilt*y),pos[k+1]+s*up*y,pos[k+2]+s*(si*x+co*tilt*y),-si*up,Math.abs(tilt),co*up,(x+1)/2,(1-y)/2)
    }
    const v=i*4;idx.push(v,v+1,v+2,v,v+2,v+3)
   }
  }else{
   const target=tree?(texture.includes('branch')?5300:3200):id==='rock_07'?1200:2200
   if(indices.length>target*3){
    const result=opt.simplify(indices,pos,3,target*3,.04,['Permissive'])[0]
    indices=result.length>target*5?opt.simplifySloppy(indices,pos,3,null,target*3,.04)[0]:result
   }
   const lookup=new Map()
   for(const k of indices){
    if(!lookup.has(k)){
     lookup.set(k,data.length/8)
     data.push(...pos.subarray(k*3,k*3+3),...norm.subarray(k*3,k*3+3),uv[k*2],uv[k*2+1])
    }
    idx.push(lookup.get(k))
   }
  }
  console.log(texture,idx.length/3)
  fs.writeFileSync('public/valley/'+texture+'.bin',Buffer.concat([Buffer.from(new Float32Array(data).buffer),Buffer.from(new Uint32Array(idx).buffer)]))
  catalog.push({id,texture,length:data.length,mask:!!material.alphaMode})
 }
}
fs.writeFileSync('public/valley/meshes.json',JSON.stringify(catalog))
