import {grove,surfaceMap} from './grove'
import {elevation} from './basin'
import {meadow} from './meadow'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'

function foliage(tree,variant){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=tree?768:256
 const c=canvas.getContext('2d')
 if(variant>=6){
  c.fillStyle='#34271e';c.fillRect(375,48,16,720)
  for(let j=0;j<420;j++){
   const y=22+Math.random()*640,side=j%2?1:-1
   const span=side*(21+y*.46)*(.32+.68*Math.random())
   c.strokeStyle=['#243325','#435135','#586234','#20291e'][j%4]
   c.lineWidth=3
   c.beginPath();c.moveTo(384,y)
   for(let k=1;k<=45;k++){
    const u=k/45,x=384+u*span,h=y+Math.abs(span)*(.49*u-.26*u*u)
    c.lineTo(x,h);c.lineTo(x+side*Math.random()*19,h-Math.random()*32*(1.2-u));c.moveTo(x,h)
   }
   c.stroke()
  }
 }else if(tree){
  c.scale(.75,.75)
  function limb(x,y,len,a,depth){
   const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len
   c.strokeStyle=depth>4?'#554437':'#473829'
   c.lineWidth=Math.max(1,len*(.07+variant*.012));c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   if(depth<3)for(let j=0;j<44;j++){
    c.fillStyle=['#39451c','#536623','#748536','#899745'][j%4]
    c.beginPath();c.ellipse(u+Math.random()*59-30,v+Math.random()*50-25,3+Math.random()*5,3,Math.random()*Math.PI,0,7);c.fill()
   }
   if(depth)for(const s of [-1,1,0])limb(u,v,len*(.59+Math.random()*.16),a*(.46+variant*.091)+s*(.16+variant*.048+Math.random()*.54),depth-1)
  }
  limb(512,1024,185+Math.random()*77,Math.random()*.38-.19,6)
  if(variant%2)limb(512,1024,171,-.25,5)
 }else for(let j=0;j<100+variant*31;j++){
  const x=Math.random()*190+33,h=25+Math.random()*(115+variant*22)
  c.fillStyle=['#66702c','#b8ac5d','#828137','#525e29'][j%4]
  c.beginPath();c.moveTo(x,256);c.quadraticCurveTo(x,256-h*.7,x+Math.random()*78-39,256-h);c.lineTo(x+1.4+variant*.6,256);c.fill()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 return map
}
export function prairie(scene,world,box,floor,plants){
 const nearTrees=[]
 const loader=new T.TextureLoader()
 for(const type of ['diff','nor_gl']){
  const tex=loader.load(import.meta.env.BASE_URL+'grass_'+type+'.jpg')
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(680,680);tex.anisotropy=8
  if(type==='diff'){tex.colorSpace=T.SRGBColorSpace;floor.material.map=tex}
  else floor.material.normalMap=tex
 }
 floor.geometry.translate(0,-.032,0);floor.material.color.set(0xbdbc8c)
 const soil=surfaceMap('dry_mud_field_001','diff',540)
 floor.material.onBeforeCompile=s=>{
  s.uniforms.soil={value:soil}
  s.fragmentShader='uniform sampler2D soil;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float mixSoil=.28+.16*sin(vMapUv.x*.36+sin(vMapUv.y*.42))+.14*cos(vMapUv.y*.67-vMapUv.x*.27);
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(soil,vMapUv*.81).rgb*.57,mixSoil);
    vec2 m=vMapUv*6.024;
    float swale=sin(m.x*.038+sin(m.y*.05)*1.9)+cos(m.y*.075+m.x*.024)+.44*sin(dot(m,vec2(.47,.16)));
    vec3 straw=mix(vec3(.49,.94,.31),vec3(1.07,1.22,.56),smoothstep(-1.7,1.85,swale));
    float luma=dot(diffuseColor.rgb,vec3(.3,.6,.1));
    diffuseColor.rgb=mix(diffuseColor.rgb,luma*straw,.88);
    diffuseColor.rgb*=(.86+.25*sin(m.y*.023)*cos(m.x*.018))*(.74+.43*texture2D(map,vMapUv*.095).g);
  `)
 }
 const pavement=new T.Mesh(new T.PlaneGeometry(9,4080,2,2040),new T.MeshStandardMaterial({color:0x41474b,polygonOffset:false,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 for(const key of ['diff','nor_gl']){
  const tex=surfaceMap('muddy_tracks',key)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,820);tex.anisotropy=8
  if(key==='diff'){tex.colorSpace=T.SRGBColorSpace;pavement.material.map=tex}
  else {pavement.material.normalMap=tex;pavement.material.normalScale.setScalar(.47)}
 }
 pavement.material.color.set(0xffffff);pavement.material.roughnessMap=surfaceMap("muddy_tracks","arm");pavement.material.roughnessMap.repeat.set(2,820)
 pavement.material.transparent=true
 pavement.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
   #include <map_fragment>
   float lateral=abs(vMapUv.x*.5-.5);
   float edge=lateral+.028*sin(vMapUv.y*22.)+.025*sin(vMapUv.y*4.)+.05*(diffuseColor.g-.4);
   diffuseColor.a*=1.-smoothstep(.34,.49,edge);
   float rut=exp(-pow(abs(lateral-.115)*21.,2.));
   float dampness=smoothstep(.48,.84,.51+.25*sin(vMapUv.y*3.7)+.15*sin(vMapUv.y*14.+vMapUv.x*11.)+diffuseColor.r*.45);
   float puddle=smoothstep(.51,.88,rut*dampness);
   diffuseColor.rgb*=.83-.39*rut;
  `).replace('#include <opaque_fragment>',`
   vec3 reflection=mix(vec3(.42,.49,.51),vec3(.065,.085,.11),smoothstep(.0,.56,abs(normalize(vViewPosition).y)));
   outgoingLight=mix(outgoingLight,reflection*min(1.,length(reflectedLight.indirectDiffuse)*42.),puddle*.82);
   #include <opaque_fragment>
  `)
 }
 pavement.rotation.x=-Math.PI/2;pavement.position.y=.002;pavement.receiveShadow=true;scene.add(pavement)
 const time={value:0},storm={value:new T.Vector3()},gust={value:0},strength={value:0}
 const dummy=new T.Object3D()
 const illumination={value:1}
 const gold={value:0}
 meadow(scene,{gold,time,storm,gust,strength,illumination,mist:{value:scene.fog.color}})
 for(const tree of [true])for(let variant=0;variant<9;variant++){
  const mat=new T.MeshStandardMaterial({map:foliage(tree,variant),alphaTest:.34,side:T.DoubleSide,roughness:.96})
    mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>', 'if(abs(dot(normalize(vNormal),normalize(vViewPosition)))<.17)discard;\n#include <alphatest_fragment>')
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(.12,.97,.14));')
   Object.assign(s.uniforms,{time,storm,gust,strength})
   s.vertexShader='uniform float time,gust,strength;uniform vec3 storm;\n'+s.vertexShader.replace('#include <project_vertex>',`
    vec4 wp=instanceMatrix*vec4(transformed,1.);
    if(distance(cameraPosition.xz,instanceMatrix[3].xz)<${variant>=6?'0.':'78.'}){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 q=wp.xz-storm.xz;
    float wave=sin(time*3.+wp.x*.29+wp.z*.15)+.4*sin(time*6.+wp.x*.8);
    vec2 wind=vec2(gust,.2*gust)+strength*vec2(-q.y-q.x*.45,q.x-q.y*.45)*1100./(dot(q,q)+83.);
    wp.xz+=wind/(1.+length(wind)*.023)*(.77+.19*wave)*uv.y*uv.y*${tree?'.068':'.017'};
    wp.y-=min(.34,length(wind)*.005)*uv.y*uv.y*5.;
    vec4 mvPosition=viewMatrix*wp;
    gl_Position=projectionMatrix*mvPosition;`)
  }
  const count=variant>=6?1350:465
  const field=new T.InstancedMesh(new T.PlaneGeometry(1,1,1,tree?7:2).translate(0,.5,0),mat,count*(tree?3:2))
  for(let i=0;i<count;i++){
   const s=Math.random()<.5?1:-1
   const cluster=i%149
   const x=variant>=6?(cluster%2?1:-1)*(58+Math.abs(Math.sin(cluster*13.75))*(cluster%5?1480:180)+Math.random()*59):i===0?(variant%2?1:-1)*(9+variant*1.8):i<8?s*(17+Math.random()*66):s*(tree?20+Math.abs(Math.sin(cluster*12.78+variant))*(cluster%3?1860:158)+Math.random()*48:4.72+Math.random()**2*72)
   const z=variant>=6?(cluster<9?104+cluster*41:Math.cos(cluster*6.05)*1890)+Math.random()*66:i===0?9+variant*11:i<8?Math.random()*440-33:tree?Math.cos(cluster*5.24+variant)*1920+Math.random()*60:Math.random()*260-54
   const patch=(1+Math.sin(x*.56+z*.18)*Math.cos(z*.27-x*.14))*.5
   const h=variant>=6?7+Math.random()*17:i===0?11:tree?(variant<2?2+Math.random()*5:6+Math.random()*13):(.16+Math.random()*.58)*(.45+patch)
   const tint=new T.Color().setHSL(.18+.058*Math.sin(variant+patch*2),.28,.45+.39*patch)
   dummy.position.set(x,elevation(x,z)-.2,z);dummy.scale.set(h*(variant>=6?.26+Math.random()*.29:tree?.54+Math.random()*.65:1.45),h,1)
   const id=variant%2?'island_tree_02':'tree_small_02'
   if(variant<6)nearTrees.push({id,x,z,scale:h/(variant%2?3.39:4.53),yaw:Math.random()*6.28})
   const planes=3
   const yaw=Math.random()*Math.PI
   for(let j=0;j<planes;j++){
    dummy.rotation.y=yaw+j*Math.PI/planes;dummy.updateMatrix()
    field.setMatrixAt(i*planes+j,dummy.matrix);field.setColorAt(i*planes+j,tint)
   }
   if(tree)world.createCollider(R.ColliderDesc.cylinder(h*.19,h*.016).setTranslation(x,elevation(x,z)+h*.19,z))
  }
  if(!tree)field.layers.set(1);field.castShadow=false;field.receiveShadow=true;scene.add(field)
 }
 for(const x of [-10,10])for(let z=66;z<205;z+=6){
  box(x,.65,z,.15,1.3,.15,0x715435).castShadow=false
  for(const y of [.54,1.08])box(x,y,z+3,.08,.13,6,0x937451).castShadow=false
 }
 const refresh=grove(scene,plants,nearTrees,{time,storm,gust,strength})
 return (t,center,speed,f,lum,cam)=>{gold.value=scene.userData.gold;refresh(cam);illumination.value=lum;time.value=t;storm.value.copy(center);gust.value=speed;strength.value=f}
}





