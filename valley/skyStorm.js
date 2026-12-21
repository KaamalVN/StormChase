import * as T from 'three/webgpu'
import {wgslFn,attribute,varying,vec4,positionWorld,cameraPosition,texture3D} from 'three/tsl'
import {g} from './engine/render/globals'

// March the rotating cloud base in storm-relative coordinates. Explicit LOD
// lets opaque portions of the cloud stop early without derivative artifacts.
const wall=wgslFn(`
fn stormWall(ray:vec3f, eye:vec3f, light:vec3f, state:vec4f, volume:texture_3d<f32>, smp:sampler)->vec4f{
 if(ray.y<=.02){return vec4f(0.);}
 let t=state.x;
 let dy=max(ray.y,0.02);
 var dist=max(0.,(22.-eye.y)/dy);
 let stepSize=max(0.,min(1100.,(162.-eye.y)/dy)-dist)/32.;
 var acc=vec4f(0.);
 for(var i=0;i<32;i++){
  let p=eye+ray*dist;
  dist+=stepSize;
  let r=length(p.xz);
  let base=104.-exp(-r*r*.000125)*(28.+state.y*34.)-20.*exp(-pow(abs(r-108.)/36.,2.));
  // Even the densest possible sample is transparent this far below the cloud.
  if(p.y<base-45.5){continue;}
  let a=t*.21+1.13*log(1.+r*.023)+p.y*.004;
  let rot=mat2x2f(cos(a),-sin(a),sin(a),cos(a))*p.xz;
  let v=vec3f(rot,p.y-t*1.7)/64.;

  let n=textureSampleLevel(volume,smp,v*.029,0.).r*.55+textureSampleLevel(volume,smp,v*.068,0.).r*.28+textureSampleLevel(volume,smp,v*.19,0.).r*.17;
  let d=smoothstep(-.12,.24,(p.y-base)*.023+(n-.5)*1.85)*(.15+n*.83);
  let rim=clamp((base-p.y)*.028+.36,0.,1.);
  var col=mix(vec3f(.009,.016,.026),vec3f(.24,.33,.36),rim*rim)*state.z;
  col+=vec3f(.6,.76,1.)*state.w*3.*exp(-length(p-light)*.018);
  col=mix(col,vec3f(.19,.25,.3)*state.z,smoothstep(150.,850.,dist));
  acc+=vec4f(col,1.)*(1.-exp(-d*stepSize*.11))*(1.-acc.a);
  if(acc.a>.99){break;}
 }
 return vec4f(acc.rgb/max(.001,acc.a),acc.a*smoothstep(.02,.14,ray.y));
}`)

export function skyStorm(scene){
 const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>Math.random()*256),64,64,64)
 noise.format=T.RedFormat;noise.wrapS=noise.wrapR=noise.wrapT=T.RepeatWrapping
 noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
 const tex=texture3D(noise),center=g(new T.Vector3()),bolt=g(new T.Vector3()),state=g(new T.Vector4()),cover=g(0)
 const sky=new T.MeshBasicNodeMaterial({side:T.BackSide,transparent:true,depthWrite:false,fog:false})
 sky.fragmentNode=wall(positionWorld.sub(cameraPosition).normalize(),cameraPosition.sub(center),bolt,state,tex,tex).mul(gain())
 function gain(){return vec4(1,1,1,cover)}
 const dome=new T.Mesh(new T.SphereGeometry(1800,36,22),sky)
 dome.renderOrder=-20;scene.add(dome)
 // Layered density surfaces bound the cost independently of projected particle size.
 const params=g(new T.Vector4()),flow=g(new T.Vector2())
 const coord=attribute('vortexCoord','vec3')
 const mat=new T.MeshBasicNodeMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,fog:false})
 mat.forceSinglePass=true
 mat.positionNode=shape(coord,state,params,flow)
 mat.fragmentNode=density(varying(coord),positionWorld.sub(cameraPosition),state,params,flow,tex,tex)
 const mesh=new T.Mesh(shells(),mat)
 mesh.frustumCulled=false;mesh.renderOrder=-8;scene.add(mesh)
 const blaze=new T.PointLight(0xff741a,0,94,1.65),flash=new T.PointLight(0xffb342,0,110,1.6)
 scene.add(blaze,flash)
 const sparkMat=new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 const sparks=new T.InstancedMesh(new T.PlaneGeometry(),sparkMat,260)
 sparks.frustumCulled=false;sparks.renderOrder=-6;scene.add(sparks)
 const obj=new T.Object3D(),color=new T.Color()
 return (s,cam,night)=>{
  const t=s.time,light=1-.89*night
  dome.visible=s.cover>.003;dome.position.copy(cam.position)
  center.value.copy(s.center);bolt.value.copy(s.strike).sub(s.center)
  state.value.set(t,s.growth,light,s.pulse);cover.value=s.cover
  blaze.position.copy(s.center);blaze.position.y+=7
  blaze.intensity=s.formation*s.fire*(530+70*Math.sin(t*38))
  flash.intensity=11500*s.blast**3
  if(s.ignition)flash.position.copy(s.ignition)
  sparks.visible=s.blast+s.fire+s.spray>.03&&s.formation>.05
  mesh.visible=s.formation>.01
  if(!mesh.visible)return
  mesh.position.copy(s.center)
  params.value.set(s.level,s.formation,s.fire,s.spray)
  flow.value.set(t*s.spin,cam.position.distanceTo(s.center))
  sparkMat.opacity=s.formation
  if(sparks.visible){
   for(let i=0;i<sparks.count;i++){
    const h=(i*.618+t*(.31+.1*Math.sin(i)))%1,a=i*2.4+t*3.6-h*5
    const burst=i<78&&s.blast>0
    if(burst){
     const k=(1-s.blast)*13
     obj.position.set(k*Math.sin(i),k*(1+Math.sin(i*41)),k*Math.cos(i)).add(s.ignition)
     obj.scale.set(.12,.65,1).multiplyScalar(s.blast)
     color.setRGB(5,1.2+s.blast,.12)
    }else{
     const radius=(6+5*h)*s.width*(.96+.5*Math.sin(i))
     obj.position.copy(s.center)
     obj.position.x+=Math.cos(a)*radius;obj.position.z+=Math.sin(a)*radius
     obj.position.y+=h*(s.fire*46+s.spray*27)
     const w=(1-h)*(s.fire+s.spray)*(i%3?.036:.074)
     obj.scale.set(w,w*(5+2*Math.sin(i)),1)
     color.setRGB(6*s.fire+.18*s.spray,1.3*s.fire+.43*s.spray,.015*s.fire+.6*s.spray)
    }
    obj.quaternion.copy(cam.quaternion);obj.rotateZ(.76*Math.sin(a))
    obj.scale.multiplyScalar(T.MathUtils.smoothstep(obj.position.distanceTo(cam.position),2,9))
    obj.updateMatrix();sparks.setMatrixAt(i,obj.matrix);sparks.setColorAt(i,color)
   }
   sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true
  }

 }
}

// One indexed draw. Duplicate the angular seam for continuous interpolation.
// The shader wraps it through sin/cos before sampling the noise field.
function shells(){
 const geo=new T.BufferGeometry(),coords=[],indices=[]
 const cols=96,rows=76
 for(let layer=0;layer<4;layer++){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const a=coords.length/3,b=a+cols+1
   coords.push(i*2*Math.PI/cols,j/rows,layer/3)
   if(i<cols&&j<rows)indices.push(a,b,a+1,b,b+1,a+1)
  }
 }
 const buffer=new T.Float32BufferAttribute(coords,3)
 geo.setAttribute('position',buffer)
 geo.setAttribute('vortexCoord',buffer)
 geo.setIndex(indices)
 return geo
}

const shape=wgslFn(`
fn vortexShape(q:vec3f,state:vec4f,params:vec4f,flow:vec2f)->vec3f{
 let h=q.y;
 let skin=q.z;
 let t=flow.x;
 let rot=q.x-t*.91+h*3.7;
 let crown=smoothstep(.39,1.,h);
 let foot=1.-smoothstep(.012,.19,h+.018*sin(rot*4.));
 let bend=(6.-params.x)*.38*(1.-crown);
 let offset=vec2f(3.1*sin(h*7.+t*.52)+h*9.,2.6*cos(h*9.-t*.65))*bend;
 let wedge=smoothstep(3.,5.,params.x);
 let width=4.+params.x*2.1+9.*h+7.*wedge*(1.-h)+33.*crown;
 let eddy=sin(rot*3.+sin(h*19.+t))*.065+sin(rot*7.-t+h*7.)*.041+sin(rot*13.+h*18.)*.028;
 let radius=(width*(.62+.64*skin+eddy)+foot*(2.+skin*13.))*smoothstep(.75,1.12,params.y+h);
 let p=offset+radius*vec2f(cos(q.x),sin(q.x));
 return vec3f(p.x,76.*h-3.,p.y);
}`)

const density=wgslFn(`
fn vortexDensity(q:vec3f,ray:vec3f,state:vec4f,params:vec4f,flow:vec2f,volume:texture_3d<f32>,smp:sampler)->vec4f{
 let h=q.y;
 let skin=q.z;
 let t=flow.x;
 // Block the far side through dense smoke. Reveal it continuously inside the eye.
 let eye=1.-smoothstep(14.+params.x*3.,30.+params.x*4.,flow.y);
 let facing=-dot(ray.xz,vec2f(cos(q.x),sin(q.x)))/max(length(ray.xz),.001);
 let side=mix(smoothstep(-.34,.17,facing),1.,eye);
 let proximity=smoothstep(2.,12.,length(ray));
 if(side*proximity<=0.){return vec4f(0.);}
 let a=q.x-t*.91+h*3.7+sin(h*12.-t)*.18;
 let ring=vec2f(cos(a),sin(a));
 let p=vec3f(ring*(2.4+.91*skin+1.3*h),h*14.-t*1.91)/64.;
 let curl=textureSampleLevel(volume,smp,p*1.23,0.).r-.5;
 let v=p+vec3f(.023,-.024,.026)*curl;
 let n=textureSampleLevel(volume,smp,v*2.6,0.).r*.48+
       textureSampleLevel(volume,smp,v*5.8,0.).r*.29+
       textureSampleLevel(volume,smp,v*13.,0.).r*.15+
       textureSampleLevel(volume,smp,v*31.,0.).r*.08;
 let cloud=n+curl*.39;
 let dirt=1.-smoothstep(.04,.22,h+curl*.09);
 let sun=.5+.5*cos(q.x+.57);
 let lit=(state.z+state.w*2.)*(.35+.86*sun+.55*skin);
 let shade=smoothstep(.06,1.03,cloud);
 let ash=mix(vec3f(.009,.015,.021),vec3f(.125,.166,.185),shade*shade);
 var rgb=mix(ash,vec3f(.16,.108,.073)*(.3+shade),dirt)*lit;
 let mist=mix(vec3f(.035,.09,.12),vec3f(.48,.66,.71),shade*shade+.23*dirt);
 rgb=mix(rgb,mist*lit,params.w*(1.-smoothstep(.23,.81,h)));
 let heat=clamp(1.07-h*1.55-skin*.52+curl*.97+(n-.5)*1.62,0.,1.);
 let fire=vec3f(2.55,.16,.004)*pow(heat,4.)+vec3f(1.55,1.05,.13)*pow(heat,13.);
 rgb=mix(rgb,ash*.48*lit+fire,params.z*(1.-smoothstep(.45,.88,h)));
 let falloff=smoothstep(.78,1.,params.y+h)*(1.-smoothstep(.68,1.,h));
 let mask=smoothstep(-.34+.86*skin,.18+.72*skin,cloud+.065*dirt);
 let alpha=side*mask*falloff*smoothstep(0.,.36,params.y)*proximity;
 return vec4f(rgb,alpha);
}`)
