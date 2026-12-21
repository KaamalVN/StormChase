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

import {create as vegetation} from './engine/vegetation'
import {create as water} from './engine/water'
import {regionFor} from './region'
import {buildSUV} from '../src/suv'
import {displays} from '../src/displays'
import {weather} from '../src/weather'
import {mirrorsFor} from '../src/mirrors'
import {lighting as vehicleLights} from '../src/lighting'
import {skyStorm} from './skyStorm'

export async function setup(physics,camera){
 const stage=document.querySelector('#options button')
 const renderer=await createRenderer()
 document.body.append(renderer.domElement)
 const scene=new THREE.Scene();camera.near=.045;camera.far=14000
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
 const post=createPipeline({renderer,scene,camera}),tod=createTimeOfDay({start:.075,speed:.74})
 addEventListener('resize',()=>{resize();lighting.cameraChanged()})
 atmosphere.apply(tod.params);lighting.apply(tod.params)
 const world=createWorld(),origin=createOrigin(),streamer=createStreamer(world)
 const material=createTerrainMaterial({textures,atmosphere})
 const terrain=createTerrainChunks({scene,origin,material,trackY:world.track.Y})
 streamer.onChunk(terrain)
 const ctx={THREE,renderer,scene,camera,post,world,origin,streamer,atmosphere,lighting,textures,tod,LAYER,g,horizonVisibility,params:new URLSearchParams(location.search)}
 const region=regionFor(world,physics,streamer)
 const model=buildSUV()
 scene.add(model)
 const lights=vehicleLights(scene,model,null,lighting.sun,lighting.hemi)
 const storm=weather(scene,physics,model,null,null,null,null,null,lights,null,region)
 const sky=skyStorm(scene)
 const update=displays(model,renderer,scene),mirrors=mirrorsFor(model,renderer,scene)
 const modules=[]
 for(const [name,make] of Object.entries({vegetation,water})){
  stage.textContent='Preparing '+name
  const m=await make(ctx)
  modules.push(m)
  if(m.addChunk)streamer.onChunk({add:d=>m.addChunk(d),remove:i=>m.removeChunk(i)})
  if(m.addSegment)streamer.onSegment({add:(s,w)=>m.addSegment(s,w),remove:s=>m.removeSegment(s)})
 }
 streamer.setFocus(START_Z)
 stage.textContent='Growing fields and forests'
 while(!streamer.isReady(START_Z,500,950)){
  streamer.apply(6)
  await new Promise(r=>setTimeout(r,16))
 }
 const frame={camera,cameraTrue:camera.position,originZ:0,time:0,shotId:'drive',tunnelFactor:0,cut:0,windDir:new THREE.Vector2()}
 let first=true,dawn=false
 const gray=new THREE.Color(0x526774)
 region.skipTime=()=>{dawn=false;tod.set(tod.t<.36?.49:tod.t<.7?.94:.07)}
 const atmosphereKeys=['skyZenith','skyMid','skyHorizonSun','skyHorizonAway','fogSun','fogAway','cloudLit','cloudShade','hemiSky']
 function render(cam,cockpit,dt){
  if(dawn){
   tod.set(Math.max(0,tod.t-dt/360))
   if(!tod.t)dawn=false
  }else{
   tod.update(dt)
   if(tod.wantsNewDay)dawn=true
  }
  const {cover,rain,pulse,wind}=storm
  const p={...tod.params}
  const night=p.lamps>.6
  if(lights.flags.night!==night)lights.toggle('KeyN')
  for(const k of atmosphereKeys)p[k]=p[k].clone().lerp(gray,cover*.85).multiplyScalar(1-cover*(.37+.54*p.lamps))
  p.hemiSky.lerp(new THREE.Color(0xa1b2c0),cover*(1-.74*p.lamps))
  p.hemiGround.lerp(new THREE.Color(0x687079),cover*(1-.83*p.lamps))
  p.glow*=1-cover
  // Full cloud cover extinguishes the direct beam. Preserve its residual energy as diffuse fill.
  p.hemiIntensity+=p.sunIntensity*cover*.01
  p.sunIntensity*=1-cover
  p.hemiIntensity+=pulse*2+cover*(.87-.61*p.lamps)
  p.fogDensity+=.0013*cover
  p.cloudAmount+=cover*.5
  atmosphere.apply(p)
  atmosphere.uniforms.sunVisible.value*=1-cover
  atmosphere.uniforms.valleyBase.value=world.track.Y(cam.position.z)-33
  atmosphere.uniforms.hazeScale.value=1+rain
  lighting.apply(p)
  scene.environmentIntensity*=1-cover*.31
  renderer.toneMappingExposure=p.exposure
  streamer.setFocus(cam.position.z);streamer.apply(1)
  terrain.follow(cam.position.z,0)
  Object.assign(frame,{dt,time:storm.time,params:p,interior:cockpit,jumped:first,wind:1+Math.min(4,wind.length()*.15)})
  frame.windDir.lerp(new THREE.Vector2(6+wind.x,3+wind.z).normalize(),1-Math.exp(-dt*2.5)).normalize()
  for(const m of modules){if(first)m.onJump?.(frame);m.update?.(frame)}
  cam.updateMatrixWorld()
  atmosphere.follow(cam.position,cam,renderer.domElement.height)
  atmosphere.update(dt,p,first)
  sky(storm,cam,p.lamps)
  mirrors(cam,cockpit)
  if(p.sunIntensity>0)lighting.beforeRender()
  post.render()
  first=false
 }
 return {region,model,renderer,lights,storm,update,render}
}
