import {loadPlants} from './grove'
import {clouds} from './clouds'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {buildSUV} from './suv'
import {displays} from './displays'
import {ground,elevation} from './basin'
import {weather} from './weather'
import {lighting} from './lighting'

export async function setup(world){
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  document.body.prepend(renderer.domElement)
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0xdce9f0,.004)
  const pm=new T.PMREMGenerator(renderer)
  scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture
  scene.environmentIntensity=.48
  pm.dispose()
  const sky=new T.Mesh(new T.SphereGeometry(750,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false}))
  const hemi=new T.HemisphereLight()
  scene.add(sky,hemi)
  const sun=new T.DirectionalLight(0xfff1d9,2.5)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-28,right:28,bottom:-28,top:28,near:1,far:100})
  sun.shadow.normalBias=.012
  sun.shadow.bias=-.00015
  sun.shadow.radius=2
  scene.add(sun,sun.target)
  const fixtures=[]
  function box(x,y,z,w,h,d,color,angle=0){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.rotation.x=angle
    mesh.castShadow=y>=0
    mesh.receiveShadow=true
    scene.add(mesh)
    if(h<2)fixtures.push(mesh)
    world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z).setRotation(mesh.quaternion))
    return mesh
  }
  const floor=ground(scene,world)
  for(const s of [-1,1]){
    box(s*2040,12,0,2,60,4096,0x454c3c)
    box(0,12,s*2040,4096,60,2,0x454c3c)
  }
  const model=buildSUV()
  // Ground contact under the chassis and tire footprints.
  const shadow=new T.Mesh(new T.PlaneGeometry(3.85,6.5),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:.6}},
    vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;uniform float strength;
     void main(){
      vec2 d=abs(st);
      float body=1.-smoothstep(.32,1.,length(d*vec2(1.21,1.)));
      float wheels=1.-smoothstep(.03,.22,length((d-vec2(.52,.455))*vec2(1.,1.36)));
      gl_FragColor=vec4(.012,.009,.005,strength*max(wheels,body));
     }`
  }))
  shadow.rotation.x=-Math.PI/2;shadow.renderOrder=1;scene.add(shadow)
  scene.add(model)
  const lights=lighting(scene,model,sky,sun,hemi)
  const update=displays(model,renderer,scene)
  // Sample three regions of one wide rear camera at 16 Hz.
  const rear=new T.PerspectiveCamera(43,3.6,.1,900)
  const rt=new T.WebGLRenderTarget(576,160)
  const mirrors=[]
  function mirror(parent,x,y,z,w,h,u,span){
    const shape=new T.Shape()
    const a=w/2,b=h/2,r=.012
    shape.moveTo(-a+r,-b)
    shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r)
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b)
    shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r)
    shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b)
    const geo=new T.ShapeGeometry(shape)
    const uv=geo.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,u+span*uv.getX(i)/w,.5+uv.getY(i)/h)
    const screen=new T.Mesh(geo,new T.MeshBasicMaterial({map:rt.texture,side:T.BackSide}))
    parent.add(screen)
    screen.position.set(x,y,z)
    mirrors.push(screen)
  }
  mirror(model,0,1.86,.483,.238,.066,.5,.53)
  for(const s of [-1,1])mirror(model.getObjectByName(s>0?'DOOR_FRONT_L':'DOOR_FRONT_R'),s*.25,.4,-.286,.176,.106,.5+s*.29,.37)
  let last=-Infinity
  function render(camera,cockpit){
    for(const m of mirrors)m.visible=cockpit
    if(cockpit&&performance.now()-last>1000/16){
      last=performance.now()
      rear.quaternion.copy(model.quaternion)
      rear.rotateX(-.12)
      rear.position.set(0,1.78,-2.7).applyQuaternion(model.quaternion).add(model.position)
      model.visible=false
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(rt)
      renderer.render(scene,rear)
      renderer.setRenderTarget(null)
      renderer.shadowMap.autoUpdate=true
      model.visible=true
    }
    shadow.position.copy(model.position)
    shadow.position.y+=.033
    shadow.quaternion.copy(model.quaternion);shadow.rotateX(-Math.PI/2)
    shadow.material.uniforms.strength.value=Math.max(0,.76-Math.abs(model.position.y-elevation(model.position.x,model.position.z))*1.4)
    sky.position.copy(camera.position)
    sun.target.position.copy(camera.position)
    sun.position.copy(camera.position).add(lights.flags.night?new T.Vector3(2.24,6.24,40):new T.Vector3(23,34,15))
    paintSky(camera)
    renderer.render(scene,camera)
    sky.material.uniforms.mainView.value=false
  }
  const storm=weather(scene,world,model,box,floor,sky,sun,hemi,lights,await loadPlants())
  const paintSky=clouds(renderer,sky,storm)
  for(const shadow of [true,false]){
    const items=fixtures.filter(m=>m.castShadow===shadow)
    const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),items.length)
    items.forEach((m,i)=>{
      const {width,height,depth}=m.geometry.parameters
      m.scale.set(width,height,depth);m.updateMatrix()
      batch.setMatrixAt(i,m.matrix);batch.setColorAt(i,m.material.color);scene.remove(m)
    })
    batch.castShadow=shadow;batch.receiveShadow=true;scene.add(batch)
  }
  return {renderer,render,model,update,lights,storm}
}






