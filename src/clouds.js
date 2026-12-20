import * as T from 'three'

// Integrate extinction through the rotating updraft and surrounding anvils.
// A separate low-resolution pass keeps the volume out of mirror render costs.
export function clouds(renderer,sky,storm){
 const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>Math.random()*255),64,64,64)
 noise.format=T.RedFormat;noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
 noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const target=new T.WebGLRenderTarget(640,360,{depthBuffer:false})
 const u=sky.material.uniforms
 u.volume={value:target.texture};u.viewport={value:new T.Vector2()};u.mainView={value:false}
 const shader=new T.ShaderMaterial({
 uniforms:{volumeNoise:{value:noise},origin:{value:new T.Vector3()},rays:{value:new T.Matrix4()},
   clock:u.elapsed,night:u.night,flash:u.flash,eyeStorm:{value:storm.center},strike:{value:storm.strike},growth:{value:0}},
 vertexShader:'varying vec2 coords;void main(){coords=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 precision highp sampler3D;
 uniform sampler3D volumeNoise;
 uniform vec3 origin,eyeStorm,strike;
 uniform mat4 rays;
 uniform bool night;
 uniform float clock,flash,growth;
 varying vec2 coords;
 float noise3(vec3 p){return texture(volumeNoise,p/64.).r;}
 float field(vec3 p){
   vec2 q=p.xz-eyeStorm.xz;
   float r=length(q);
   float a=clock*.235+2.6*log(1.+r*.023)+p.y*.013;
   vec2 swirl=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
   vec3 v=vec3(swirl.x,p.y-clock*1.7,swirl.y);
   float wall=exp(-r*r*.000125);
   float ring=exp(-pow(abs(r-108.)/36.,2.));
   float base=104.-wall*(28.+growth*34.)-ring*20.;
   float n=noise3(v*.029)*.55+noise3(v*.068)*.25+noise3(v*.15)*.13+noise3(v*.39)*.07;
   return smoothstep(-.12,.24,(p.y-base)*.023+(n-.5)*1.85)*(.15+n*.83);
 }
 void main(){
   vec3 ray=normalize((rays*vec4(coords,1.,1.)).xyz);
   if(ray.y<.026){gl_FragColor=vec4(0.);return;}
   float nearT=max(0.,(14.-origin.y)/ray.y);
   float farT=min(980.,(157.-origin.y)/ray.y);
   float dl=(farT-nearT)/54.;
   float t=nearT+dl*fract(sin(dot(floor(gl_FragCoord.xy),vec2(41.213,73.128)))*4375.23);
   vec4 sum=vec4(0.);
   for(int i=0;i<54;i++){
    vec3 p=origin+ray*t;t+=dl;
    float density=field(p);
    if(density<.003)continue;
    float tr=exp(-density*dl*.107);
    float rim=1.-field(p+vec3(13.,8.,-8.));
    vec3 col=mix(vec3(.007,.015,.021),vec3(.21,.29,.32),rim*rim);
    col*=night?.046:1.;
    col+=flash*vec3(.51,.65,1.)*3.*exp(-length(p-strike)*.018);
    float haze=smoothstep(170.,820.,t);
    col=mix(col,vec3(.26,.36,.38)*(night?.064:1.),haze);
    sum+=vec4(col,1.)*(1.-tr)*(1.-sum.a);
    if(sum.a>.99)break;
   }
   gl_FragColor=sum*smoothstep(.04,.15,ray.y);
 }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader)
 quad.frustumCulled=false
 const lens=new T.Camera()
 return camera=>{
  u.mainView.value=u.storm.value>.01
  if(!u.mainView.value)return
  renderer.getDrawingBufferSize(u.viewport.value)
  camera.updateMatrixWorld()
  shader.uniforms.origin.value.copy(camera.position)
  shader.uniforms.growth.value=storm.growth
  shader.uniforms.rays.value.makeRotationFromQuaternion(camera.quaternion).multiply(camera.projectionMatrixInverse)
  renderer.setRenderTarget(target);renderer.render(quad,lens);renderer.setRenderTarget(null)
 }
}
