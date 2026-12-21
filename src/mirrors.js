import * as T from 'three'
export function mirrorsFor(model,renderer,scene){
  // Sample three regions of one wide rear camera at 16 Hz.
  const rear=new T.PerspectiveCamera(43,3.6,.1,14000)
  const rt=new T.RenderTarget(576,160)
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
    for(let i=0;i<uv.count;i++)uv.setXY(i,u+span*uv.getX(i)/w,.5+(renderer.isWebGPURenderer?-1:1)*uv.getY(i)/h)
    const screen=new T.Mesh(geo,new T.MeshBasicMaterial({map:rt.texture,side:T.BackSide}))
    parent.add(screen)
    screen.position.set(x,y,z)
    mirrors.push(screen)
  }
  mirror(model,0,1.86,.483,.238,.066,.5,.53)
  for(const s of [-1,1])mirror(model.getObjectByName(s>0?'DOOR_FRONT_L':'DOOR_FRONT_R'),s*.25,.4,-.286,.176,.106,.5+s*.29,.37)
  let last=-Infinity
  return function render(camera,cockpit){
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
  }
}
