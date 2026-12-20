import * as T from 'three'
function canvasPanel(model,id,w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=4
 model.getObjectByName(id).material.map=tex
 const ctx=canvas.getContext('2d')
 ctx.textAlign='center';ctx.textBaseline='middle'
 return {ctx,tex}
}
function label(c,value,x,y,size,color='#f5ffff'){
 c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(value,x,y)
}
function dial(c,x,n,max,unit){
 c.save();c.translate(x,180)
 const angle=t=>Math.PI*(.77+t*1.46)
 const line=(theta,r1,r2,width,color)=>{
  c.save();c.rotate(theta);c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(r1,0);c.lineTo(r2,0);c.stroke();c.restore()
 }
 c.strokeStyle='#536173';c.lineWidth=7;c.beginPath();c.arc(0,0,154,0,Math.PI*2);c.stroke()
 for(let i=0;i<=40;i++){
  const a=angle(i/40)
  line(a,i%5?134:123,144,i%5?2:5,i>34?'#ff6146':'#d9edff')
  if(i%5===0)label(c,max*i/40,99*Math.cos(a),99*Math.sin(a),24)
 }
 label(c,unit,0,77,20,'#9cc6d7')
 line(angle(Math.min(1,n/max)),-18,125,7,'#ff5733')
 c.fillStyle='#b7c4cf';c.beginPath();c.arc(0,0,13,0,7);c.fill()
 c.restore()
}
export function displays(model,renderer,scene){
 const cluster=canvasPanel(model,'CLUSTER',960,370),trip=canvasPanel(model,'TRIP',640,330)
 const camera=new T.PerspectiveCamera(62,5/3,.1,950)
 const rt=new T.WebGLRenderTarget(480,288)
 const monitor=model.getObjectByName('MAST_FEED')
 monitor.material.map=rt.texture
 const cups=model.getObjectByName('ANEMOMETER')
 let feed=-1000,last=-1000,odo=0,rpm=800
 return function update(car,dt,close){
  const speed=Math.abs(car.speed)*3.6
  odo+=speed*dt/3.6
  cups.rotation.y+=dt*speed*.19
  const now=performance.now()
  if(!close||now-last<50)return
  last=now
  const gear=speed<1?'P':car.speed<0?'R':'D'+(1+[25,50,80,115,145].filter(t=>speed>t).length)
  rpm+=.28*(Math.min(6900,780+speed*132/[1,1,1.78,2.62,3.51,4.42,5.27][+gear[1]||1])-rpm)
  const c=cluster.ctx
  c.fillStyle='#070c11';c.fillRect(0,0,960,370)
  dial(c,176,(car.rpm??rpm)/1000,8,'RPM × 1000')
  dial(c,784,speed,160,'km/h')
  label(c,gear,480,71,45,'#ffbc52')
  label(c,Math.round(speed),480,175,115)
  label(c,'km/h',480,252,29)
  label(c,Math.floor(odo)+' m',480,315,27,'#94cbef')
  cluster.tex.needsUpdate=true
  const t=trip.ctx
  t.fillStyle='#091621';t.fillRect(0,0,640,330)
  const f=new T.Vector3(0,0,1).applyQuaternion(model.quaternion)
  const heading=(360-Math.atan2(f.x,f.z)*180/Math.PI)%360
  label(t,'TRIP COMPUTER',320,49,37,'#80d8ef')
  t.fillStyle='#345268';t.fillRect(30,85,580,3)
  label(t,Math.round(heading)%360+'° '+['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8],320,165,79)
  label(t,(odo/1000).toFixed(2)+' km    ·    '+Math.round(speed)+' km/h',320,269,43)
  trip.tex.needsUpdate=true
  if(monitor.material.map!==rt.texture||now-feed<83)return;feed=now
  camera.position.set(0,2.89,-1.42).applyQuaternion(model.quaternion).add(model.position)
  camera.quaternion.copy(model.quaternion)
  camera.rotateY(Math.PI+now*.00031);camera.rotateX(-.32)
  model.visible=false;renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate=true;model.visible=true
 }
}


