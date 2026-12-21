import * as T from 'three'

// A tapered ribbon per stem. Height and pigment follow shared soil patches.
export function meadow(scene,uniforms){
 const count=293000
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.32,.55,0,.32,.55,0,0,1,0],3))
 geo.setIndex([0,1,2,2,1,3,2,3,4])
 const roots=[],traits=[]
 for(let i=0;i<count;i++){
  const x=Math.random()*94-47
  const z=Math.random()*94-47
  const patch=.5+.26*Math.sin(x*.65+z*.21)+.21*Math.cos(z*.55-x*.32)
  roots.push(x,z,(.26+Math.random()*.69)*(.59+patch),Math.random()*6.28)
  traits.push(.009+Math.random()*.036,Math.random(),patch)
 }
 geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(roots),4))
 geo.setAttribute('trait',new T.InstancedBufferAttribute(new Float32Array(traits),3))
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`
 attribute vec4 seed;
 attribute vec3 trait;
 uniform float time,gust,strength,gold;
 uniform vec3 storm;
 varying vec3 pigment;
 varying float fog;
 void main(){
   vec4 root=seed;
   root.xy+=floor((cameraPosition.xz-root.xy+47.)/94.)*94.;
   if(abs(root.x)<3.28+.3*sin(root.y*.63)+.47*trait.y){gl_Position=vec4(2.,2.,2.,1.);return;}
   float x=root.x,z=root.y;
   root.z*=.4+.6*smoothstep(3.3,5.4,abs(x));
   float h=smoothstep(12.,195.,abs(x))*(14.+7.*sin(x*.014+z*.008)+6.*cos(z*.018-x*.004)+3.*cos(z*.031+x*.038));
   root.z*=1.-smoothstep(28.,47.,length(root.xy-cameraPosition.xz));
   vec2 q=root.xy-storm.xz;
   vec2 w=vec2(gust,gust*.2)+strength*vec2(-q.y-q.x*.5,q.x-q.y*.5)*1100./(dot(q,q)+83.);
   float y=position.y;
   float wave=.73+.18*sin(time*3.+root.x*.52+root.y*.26)+.11*sin(time*5.+root.w);
   vec2 bend=w*wave/(16.+length(w));
   vec2 axis=vec2(cos(root.w),sin(root.w));
   vec2 xz=root.xy+axis*position.x*trait.x+(bend+axis*trait.y*.62)*root.z*y*y;
   vec3 p=vec3(xz.x,h+root.z*y*(1.-length(bend)*y*.53)-.044,xz.y);
   pigment=mix(vec3(.114,.146,.044),vec3(.34,.324,.111),smoothstep(.25,1.24,trait.y+trait.z*.42))*(.16+y*.88)*(.75+.35*trait.z);
   float clump=.5+.25*sin(root.x*.42+root.y*.36)+.25*sin(root.y*.19-root.x*.37);
   pigment*=mix(vec3(1.),vec3(1.85,1.02,.5),gold*(.45+.55*clump));
   pigment+=vec3(.54,.27,.054)*gold*y*y*trait.y;
   pigment*=.62+.55*clump;
   fog=smoothstep(12.,136.,distance(cameraPosition,p));
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 varying vec3 pigment;
 varying float fog;
 uniform float illumination;
 uniform vec3 mist;
 void main(){
  gl_FragColor=vec4(mix(pigment*illumination,mist,fog*.72),1.);
  #include <colorspace_fragment>
 }`})
 const field=new T.Mesh(geo,mat)
 field.frustumCulled=false;field.layers.set(1);scene.add(field)
}
