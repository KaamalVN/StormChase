import * as T from 'three'

// Density is evaluated in moving cylindrical coordinates around a bent spine.
export function funnel(scene){
 const bytes=crypto.getRandomValues(new Uint8Array(256*256))
 const noise=new T.DataTexture(bytes,256,256,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const uniforms={clock:{value:0},formation:{value:0},light:{value:1},noiseTex:{value:noise}}
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms,
 vertexShader:`varying vec3 pos; void main(){pos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 pos;
 uniform float clock,formation,light;
 uniform sampler2D noiseTex;
 float n(vec2 p){return texture2D(noiseTex,p/256.).r;}
 void main(){
  vec3 eye=cameraPosition-modelMatrix[3].xyz;
  vec3 rd=normalize(pos-eye);
  vec3 entry=(-sign(rd)*vec3(59.,40.,59.)-eye)/rd;
  float start=max(0.,max(max(entry.x,entry.y),entry.z));
    bool inside=all(lessThan(abs(eye),vec3(59.,40.,59.)));
  if(inside==gl_FrontFacing)discard;
  vec3 farT=(sign(rd)*vec3(59.,40.,59.)-eye)/rd;
  float span=min(min(farT.x,farT.y),farT.z)-start;
  float stepLen=span/48.;
  float front=-1.;
  float t=start+stepLen*n(gl_FragCoord.xy);
  vec4 sum=vec4(0.);
  for(int i=0;i<48;i++){
   vec3 p=eye+rd*t;
   t+=stepLen;
   float h=(p.y+40.)/62.;
   float top=smoothstep(.39,.92,h);
   vec2 q=p.xz-vec2(sin(h*6.+clock*.53)*4.+h*7.,cos(h*8.-clock*.69)*3.)*(1.-top);
   float r=length(q);
   float width=5.7+8.*h+top*32.+1.15*sin(clock*.81+h*8.);
   float dust=exp(-h*11.)*smoothstep(.63,.96,formation);
   if(r>width*1.65+16.*dust)continue;
   float a=atan(q.y,q.x)-clock*(1.9-1.63*h)-h*6.;
   vec2 uv=vec2(a*5.093,h*15.-clock*1.43);
   float f=n(uv)*.44+n(uv*2.+r*.32)*.24+n(uv*4.+r*.77)*.16+n(p.xz*.53-clock)*.16;
   float cloud=smoothstep(1.-formation-.12,1.-formation+.09,h+f*.08);
   float d=(1.-smoothstep(.42,1.38,r/width+.62-f*1.24))*cloud;
   d+=dust*(1.-smoothstep(4.,20.,r))*f*2.6;
   d*=1.-smoothstep(.89,1.,h);
   float alpha=1.-exp(-d*stepLen*.19);
   if(front<0.&&alpha>.035) front=t-stepLen*.5;
   float shade=.34+.59*f+.29*q.x/max(1.,r)+.16*top;
   vec3 color=mix(vec3(.102,.143,.158),vec3(.28,.204,.14),dust)*shade*light;
   sum+=vec4(color*alpha,alpha)*(1.-sum.a);
   if(sum.a>.985)break;
  }
  if(sum.a<.002)discard;
  vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+rd*max(.1,front<0.?start:front),1.);
  gl_FragDepth=clip.z/clip.w*.5+.5;
  gl_FragColor=vec4(mix(sum.rgb/sum.a,vec3(.26,.32,.34)*light,smoothstep(90.,450.,start)),sum.a);
  #include <colorspace_fragment>
 }`.replace('varying vec3 pos;', 'uniform mat4 modelMatrix,projectionMatrix; varying vec3 pos;')
 })
 mat.forceSinglePass=true;const obj=new T.Mesh(new T.BoxGeometry(118,80,118),mat)
 obj.renderOrder=-5
 scene.add(obj)
 return (center,t,f,l)=>{
  obj.visible=f>0;obj.position.copy(center);obj.position.y+=40
  uniforms.clock.value=t;uniforms.formation.value=f;uniforms.light.value=l
 }
}



