import * as THREE from 'three/webgpu'
import {createRenderer,createPipeline,pixelRatioFor} from './engine/render/pipeline'
import {createNoiseTextures} from './engine/render/noise-textures'
import {createAtmosphere} from './engine/render/atmosphere'
import {createLighting} from './engine/render/lighting'
import {createTimeOfDay} from './engine/render/timeofday'
import {createOrigin} from './engine/render/origin'
import {createTerrainMaterial,horizonVisibility} from './engine/render/terrain-material'
import {createTerrainChunks} from './engine/render/terrain-chunks'
import {LAYER,g} from './engine/render/globals'
import {createWorld} from './engine/world/world'
import {createStreamer} from './engine/world/streamer'
import {START_Z} from './engine/world/config'
import {create as structures} from './engine/structures'
import {create as vegetation} from './engine/vegetation'
import {create as water} from './engine/water'
import {driver} from './driver'

const loading=document.querySelector('#loading'),stage=document.querySelector('#stage')
function fail(e){
 console.error(e)
 loading.style.display='grid'
 stage.textContent=e.message+' · Try Chrome or Edge with hardware acceleration enabled.'
}
async function start(){
 const renderer=await createRenderer()
 document.body.append(renderer.domElement)
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(59,1,.06,14000)
 camera.layers.enable(LAYER.NO_REFLECT)
 function resize(){
  renderer.setPixelRatio(pixelRatioFor(innerWidth,innerHeight))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
 }
 resize()
 stage.textContent='Preparing the valley'
 const textures=createNoiseTextures(),atmosphere=createAtmosphere({renderer,scene,textures})
 const lighting=createLighting({scene,camera,renderer,atmosphere})
 const post=createPipeline({renderer,scene,camera}),tod=createTimeOfDay({start:.105,speed:1})
 addEventListener('resize',()=>{resize();lighting.cameraChanged()})
 atmosphere.apply(tod.params);lighting.apply(tod.params)
 const world=createWorld(),origin=createOrigin(),streamer=createStreamer(world)
 const material=createTerrainMaterial({textures,atmosphere})
 const terrain=createTerrainChunks({scene,origin,material,trackY:world.track.Y})
 streamer.onChunk(terrain)
 const ctx={THREE,renderer,scene,camera,post,world,origin,streamer,atmosphere,lighting,textures,tod,LAYER,g,horizonVisibility,params:new URLSearchParams(location.search)}
 const modules=[]
 for(const [name,make] of Object.entries({structures,vegetation,water})){
  stage.textContent='Preparing '+name
  const m=await make(ctx)
  modules.push(m)
  if(m.addChunk)streamer.onChunk({add:d=>m.addChunk(d),remove:i=>m.removeChunk(i)})
  if(m.addSegment)streamer.onSegment({add:(s,w)=>m.addSegment(s,w),remove:s=>m.removeSegment(s)})
 }
 const jeep=driver(ctx)
 streamer.setFocus(START_Z)
 stage.textContent='Growing fields and forests'
 while(!streamer.isReady(START_Z,500,950)){
  streamer.apply(6)
  await new Promise(r=>setTimeout(r,16))
 }
 stage.textContent='Compiling shaders'
 let last=0,time=0,first=true,dawn=false
 renderer.setAnimationLoop(()=>{
  try{
   const now=performance.now(),dt=last?Math.min(.08,(now-last)/1000):0
   last=now;time+=dt
   if(dawn){
    tod.set(tod.t-dt/100)
    if(tod.t===0)dawn=false
   }else{
    tod.update(dt)
    if(tod.wantsNewDay)dawn=true
   }
   const cameraTrue=jeep.update(dt)
   streamer.setFocus(cameraTrue.z);streamer.apply(1)
   terrain.follow(cameraTrue.z,origin.z)
   atmosphere.apply(tod.params)
   atmosphere.uniforms.valleyBase.value=world.track.Y(cameraTrue.z)-33
   lighting.apply(tod.params)
   renderer.toneMappingExposure=tod.params.exposure
   const frame={time,dt,camera,cameraTrue,originZ:origin.z,params:tod.params,shotId:'drive',tunnelFactor:0,cut:0,jumped:first,interior:jeep.inside}
   for(const m of modules){if(first)m.onJump?.(frame);m.update?.(frame)}
   atmosphere.follow(cameraTrue,camera,renderer.domElement.height)
   atmosphere.update(dt,tod.params,first)
   lighting.beforeRender();post.render()
   if(first){loading.style.display='none';first=false}
  }catch(e){renderer.setAnimationLoop(null);fail(e)}
 })
}
start().catch(fail)
