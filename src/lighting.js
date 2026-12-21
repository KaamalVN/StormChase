import * as T from 'three'
import {lamp,red,box,trim} from './rig'

// Project a broad low beam with a feathered cutoff just below the horizon.
function pattern(){
 const c=document.createElement('canvas')
 c.width=c.height=256
 const ctx=c.getContext('2d'),image=ctx.createImageData(256,256)
 for(let i=0;i<65536;i++){
  const x=(i%256-128)/128,y=((i>>8)-128)/128
  const cutoff=T.MathUtils.smoothstep(y,-.082,-.025)
  const level=cutoff*(.07*Math.exp(-6*x*x-10*y*y)+.93*Math.exp(-6*x*x-105*(y+.033)**2))
  image.data.set([level*255,level*255,level*255,255],4*i)
 }
 ctx.putImageData(image,0,0)
 return new T.CanvasTexture(c)
}
export function lighting(scene,model,sky,sun,hemi){
 const flags={night:false,head:false,dome:false}
 if(sky){
 const moon=new T.TextureLoader().load(import.meta.env.BASE_URL+'moon.jpg')
 const clouds=new T.TextureLoader().load(import.meta.env.BASE_URL+'approaching_storm.jpg')
 clouds.wrapS=T.RepeatWrapping
 sky.material.uniforms={solar:{value:new T.Vector3()},haze:{value:scene.fog.color},bolt:{value:new T.Vector3()},dusk:{value:0},night:{value:false},moon:{value:moon},clouds:{value:clouds},storm:{value:0},elapsed:{value:0},flash:{value:0}}
 sky.material.vertexShader='varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
 sky.material.fragmentShader=`
 varying vec3 dir;
 uniform vec3 solar,haze,bolt;
 float ridge(vec2 p){
   return .48*sin(p.x*4.+p.y*3.)+.23*cos(p.y*13.-p.x*6.)+.12*sin(28.*p.x+p.y*19.)+.052*cos(p.x*73.-p.y*47.)+.025*sin(153.*p.y+119.*p.x);
 }
 uniform float dusk; uniform bool night;
 uniform sampler2D moon;
 uniform sampler2D clouds,volume;uniform vec2 viewport;uniform bool mainView;
 uniform float storm,elapsed,flash;
 void main(){
   vec3 d=normalize(dir);
   vec3 color=mix(vec3(.72,.82,.88),vec3(.082,.32,.64),smoothstep(-.13,.78,pow(max(d.y,0.),.65)));
   if(night){
     color=mix(vec3(.027,.047,.084),vec3(.001,.002,.009),smoothstep(0.,.59,d.y));
     vec3 m=normalize(vec3(.056,.156,1.));
     vec3 right=normalize(cross(m,vec3(0.,1.,0.)));
     vec2 xy=vec2(dot(d,right),dot(d,cross(right,m)));
     float r=length(d-m);
     color+=vec3(.54,.72,1.)*(.21*exp(-r*19.)+.46*exp(-r*80.));
     vec3 cell=floor(d*490.);
     float seed=fract(sin(dot(cell,vec3(21.41,51.97,78.33)))*4398.6);
     color+=smoothstep(.9984,1.,seed)*smoothstep(.025,.32,d.y)*.48;
     if(r<.026){
       vec2 p=xy/.026;
       vec2 uv=vec2(.52+atan(p.x,sqrt(max(.0001,1.-dot(p,p))))/6.283,.5+asin(clamp(p.y,-1.,1.))/3.14159);
       float albedo=texture2D(moon,uv).r;
       color=mix(vec3(.98,.975,.92)*(.13+albedo*1.36),color,smoothstep(.024,.026,r));
     }
   }
   vec2 st=vec2(.5+atan(d.z,d.x)/6.283+elapsed*.0017,.559+asin(max(d.y,0.))*.27);
   vec3 skyColor=texture2D(clouds,st).rgb;
   float v=dot(skyColor,vec3(.33));
   if(!night)color=mix(color,pow(skyColor,vec3(2.2))*vec3(1.21,1.14,1.05),.69);
   float radius=length(d-solar);
   float sunset=exp(-radius*4.);
   if(!night){
     vec3 twilight=mix(vec3(.94,.48,.28),vec3(.19,.26,.46),smoothstep(.0,.57,d.y));
     color=mix(color,twilight,dusk*.68);
   }
   color+=vec3(1.,.73,.35)*sunset*(night?0.:.51);
   
   vec3 stormColor=mix(vec3(.21,.30,.32),vec3(.029,.049,.065),smoothstep(.0,.44,d.y))*(.38+v*v*1.45);
   color=mix(color,stormColor*(night?.065:1.),storm)+flash*vec3(.59,.72,1.)*v;
   if(mainView){
    vec2 uvCloud=gl_FragCoord.xy/viewport;
    vec4 cloud=vec4(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     cloud+=texture2D(volume,uvCloud+vec2(float(i),float(j))/vec2(512.,288.))/9.;
    }
    color=color*(1.-cloud.a*storm)+cloud.rgb*storm;
   }
   if(!night)color+=vec3(1.,.73,.42)*sunset*storm*.52*exp(-abs(d.y-.1)*9.);
   float clearSun=night?0.:1.-storm;
   vec3 aureole=vec3(1.,.57,.22);
   color=mix(color,haze,.56*exp(-abs(d.y)*13.));
   color+=clearSun*(aureole*(1.22*sunset+2.3*exp(-radius*24.))+vec3(2.)*(1.-smoothstep(.009,.011,radius)));
   if(d.y<.26){
     for(int i=0;i<4;i++){
       float k=float(i);
       vec2 p=d.xz/max(.001,length(d.xz))*(1.6+.42*k)+cameraPosition.xz*(.00011+.00006*k)+k*17.;
       float h=.151-.032*k+(.074-.009*k)*ridge(p);
       h+=.0011*k*(sin(413.*p.x+286.*p.y+3.*sin(p.y*129.))+.66*cos(327.*p.y-228.*p.x));
       float m=1.-smoothstep(h-.002,h+.001,d.y);
       vec3 rock=mix(vec3(.147,.129,.174),vec3(.034,.059,.068),k/3.)*(night?.055:1.-.66*storm);
       vec3 valley=mix(rock,haze,.72-.14*k+.21*smoothstep(.0,.06,h-d.y));
       valley+=clearSun*aureole*sunset*(.8-.12*k);
       color=mix(color,valley,m*(1.-storm*.64));
     }
   }
   color+=flash*vec3(.44,.62,1.)*exp(-length(d-normalize(bolt-cameraPosition))*6.);
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`
 }
 const rig=new T.Group()
 scene.add(rig)
 const map=pattern()
 const beams=[-1,1].map(s=>{
  const beam=new T.SpotLight(0xfff4db,0,85,.595,.33,2)
  if(sky)beam.map=map
  beam.position.set(s*.637,1.052,2.426)
  beam.target.position.set(s*3.2,-.63,34)
  beam.castShadow=!!sky
  beam.shadow.mapSize.set(1024,1024)
  beam.shadow.camera.near=.15
  beam.shadow.bias=-.00015
  beam.shadow.normalBias=.012
  rig.add(beam,beam.target)
  return beam
 })
 const bulb=new T.SpotLight(0xffd3a0,0,2.4,1.32,.62,2)
 bulb.position.set(0,1.979,-.038)
 bulb.target.position.set(0,.78,.15)
 bulb.castShadow=!!sky
 bulb.shadow.camera.near=.025
 bulb.shadow.mapSize.set(512,512)
 bulb.shadow.normalBias=.003
 rig.add(bulb,bulb.target)
 const lens=new T.MeshStandardMaterial({color:0xe4dbca})
 box(model,trim,0,2.006,-.038,.25,.041,.132,.017)
 box(model,lens,0,1.984,-.038,.18,.012,.081,.006)
 function apply(){
  const {night,head,dome}=flags
  if(sky){
  sky.material.uniforms.night.value=night
  scene.environmentIntensity=night?.026:.48
  scene.fog.color.set(night?0x2e3d52:0xdce9f0)
  hemi.intensity=night?.105:1.32
  hemi.color.set(night?0xa0bcff:0xe2efff)
  hemi.groundColor.set(night?0x465571:0xb6a493)
  sun.color.set(night?0x91b3ff:0xfff1d9)
  sun.intensity=night?.29:2.5
  }
  for(const light of beams){light.intensity=head?(sky?8300:620):0;light.shadow.autoUpdate=head}
  lamp.emissive.set(head?0xfff5dc:0)
  lens.emissive.set(dome?0xffdeb0:0)
  bulb.shadow.autoUpdate=dome;bulb.intensity=dome?3.6:0
  for(const id of ['CLUSTER','TRIP','MAST_FEED'])model.getObjectByName(id).material.color.setScalar(night?(id==='MAST_FEED'?1.45:.68):1)
 }
 apply()
 return {flags,toggle(key){
   const name={KeyN:'night',KeyH:'head',KeyL:'dome'}[key]
   if(name){flags[name]=!flags[name];apply()}
 },sync(braking){
   rig.position.copy(model.position);rig.quaternion.copy(model.quaternion)
   red.emissive.set(braking?0xff1104:flags.head?0x900300:0)
 }}
}


