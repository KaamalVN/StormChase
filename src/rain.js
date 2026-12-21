import * as T from 'three'
export function rain(scene,model){
 const n=5000,points=new Float32Array(n*6)
 const g=new T.BufferGeometry(),attr=new T.BufferAttribute(points,3)
 g.setAttribute('position',attr)
 const drops=new T.LineSegments(g,new T.LineBasicMaterial({color:0xc5deeb,transparent:true,depthWrite:false,opacity:.28}))
 drops.frustumCulled=false;drops.renderOrder=4;scene.add(drops)
 for(let i=0;i<points.length;i++)points[i]=Math.random()*28-14
 const c=document.createElement('canvas')
 c.width=1024;c.height=496
 const ctx=c.getContext('2d')
 const tex=new T.CanvasTexture(c);tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
 const pane=new T.Mesh(new T.PlaneGeometry(1.67,.809),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}))
 pane.position.set(0,1.67,.839);pane.rotation.x=-.485;pane.renderOrder=7;model.add(pane)
 const wipers=[-.56,.18].map(x=>model.getObjectByName('WIPER_'+x))
 const axis=new T.Vector3(0,.466,.885)
 const local=new T.Vector3(),inv=new T.Quaternion()
 let phase=0,angle=0,acc=0
 return (dt,cam,wind,r,mode,car,sound)=>{
  drops.visible=r>.01;drops.material.opacity=.125*r
  const eye=cam.position
  for(let i=0;i<points.length;i+=6){
   for(let j=0;j<3;j++){
    const v=j===1?-13:j===0?wind.x:wind.z
    const base=j===1?eye.y:j===0?eye.x:eye.z
    const a=points[i+j]=base+T.MathUtils.euclideanModulo(points[i+j]+v*dt-base+14,28)-14
    points[i+j+3]=a+v*.022
   }
   if(points[i+1]<model.position.y-2)points[i+4]=points[i+1]
   if(Math.abs(points[i]-model.position.x)<3&&Math.abs(points[i+2]-model.position.z)<3){
    local.fromArray(points,i).sub(model.position).applyQuaternion(inv.copy(model.quaternion).invert())
    if(Math.abs(local.x)<.99&&local.y<2.15&&local.z<1.1&&local.z>-2.36)points[i+4]=points[i+1]
   }
   if(points[i+1]===points[i+4]){points[i+3]=points[i];points[i+5]=points[i+2]}
  }
  attr.needsUpdate=true
  acc+=dt
  if(acc<.025)return
  dt=acc;acc=0
  local.copy(wind).applyQuaternion(inv.copy(model.quaternion).invert())
  const old=angle
  if(mode||phase){
   const prev=phase
   phase+=dt*(mode===2?6.8:3.88)
   if(phase>=Math.PI*2)phase=mode?phase%(Math.PI*2):0
   if(phase<prev||prev<Math.PI&&phase>=Math.PI)sound.play('generic_light',.011,.53)
  }
  if(sound.loops.mud){
   if(!sound.loops.blade)sound.loop('blade',sound.loops.mud.source.buffer,760,2)
   sound.set('blade',mode?.018*Math.abs(Math.sin(phase)):0,.81+.16*Math.sin(phase))
  }
  angle=.91*(1-Math.cos(phase))
  for(const w of wipers)w.setRotationFromAxisAngle(axis,angle)
  ctx.globalCompositeOperation='destination-out'
  ctx.fillStyle='rgba(0,0,0,'+(r?.031:.06)+')';ctx.fillRect(0,0,1024,496)
  ctx.globalCompositeOperation='source-over'
  for(let i=0;i<dt*r*(340+Math.abs(car.speed)*32);i++){
   const x=Math.random()*1024,y=Math.random()*496,s=1+Math.random()**3*5
   ctx.fillStyle='rgba(11,28,42,.36)';ctx.beginPath();ctx.ellipse(x,y,s,s*1.3,0,0,7);ctx.fill()
   ctx.fillStyle='rgba(210,239,255,.52)';ctx.beginPath();ctx.arc(x-s*.23,y+s*.45,s*.57,0,7);ctx.fill()
   ctx.fillStyle='rgba(255,255,255,.66)';ctx.fillRect(x,y-s,s*.61,s*.39)
   if(s>5){
    ctx.strokeStyle='rgba(196,220,228,.18)';ctx.lineWidth=s*.6
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-local.x*.32,y-22+(car.speed-local.z)*.68);ctx.stroke()
   }
  }
  if(old!==angle){
   ctx.globalCompositeOperation='destination-out';ctx.strokeStyle='#000';ctx.lineWidth=44
   for(const x of [169,622])for(let i=0;i<=12;i++){
    const a=old+(angle-old)*i/12
    ctx.beginPath()
    for(const v of [-59,379])ctx.lineTo(x+v*Math.cos(a)-37*Math.sin(a),486-v*Math.sin(a)-37*Math.cos(a))
    ctx.stroke()
   }
  }
  tex.needsUpdate=true
 }
}

