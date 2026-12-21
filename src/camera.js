import * as T from 'three'
import {cast} from './physics'
const V=T.Vector3,{clamp,damp}=T.MathUtils
export class View {
  camera=new T.PerspectiveCamera(76,1,.025,1100)
  constructor(){this.camera.layers.enable(1);this.reset()}
  reset(){
    this.orbit=false
    this.yaw=-.112;this.pitch=-.205
    this.heading=undefined
    this.distance=6.8
    this.lastSpeed=0;this.sway=0
  }
  update(dt,input,state){
    const {player,car,inside,moving}=state
    const c=this.camera, target=inside?this:player
    if(!moving){
      target.yaw-=input.dx*.0021
      target.pitch=clamp(target.pitch-input.dy*.0021,this.orbit?-1.26:-1.49,this.orbit?.18:1.49)
      if(inside&&!this.orbit)target.yaw=clamp(target.yaw,-2.15,2.15)
    }
    input.dx=input.dy=0
    const outside=new T.Quaternion().setFromEuler(new T.Euler(player.pitch,player.yaw,0,'YXZ'))
    if(!inside&&!moving){
      c.position.copy(player.eye);c.quaternion.copy(outside)
      return
    }
    if(this.orbit){
      const center=state.local(0,2.24,0)
      const forward=new V(0,0,1).applyQuaternion(car.model.quaternion)
      const angle=Math.atan2(forward.x,forward.z)
      this.heading??=angle
      const delta=angle-this.heading
      this.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-13*dt))
      const yaw=this.heading+this.yaw
      const dir=new V(0,0,-1).applyEuler(new T.Euler(-this.pitch,yaw,0,'YXZ'))
      const hit=cast(state.world,center,dir,6.8,car.body)
      const limit=hit?Math.max(.3,hit.timeOfImpact-.24):6.8
      this.distance=Math.min(limit,damp(this.distance,limit,5,dt))
      // Dampen suspension impulses without smoothing the wheel contact or physics.
    const prevY=c.position.y
    c.position.copy(center).addScaledVector(dir,this.distance)
    if(!hit&&Math.abs(prevY-c.position.y)<.65)c.position.y=damp(prevY,c.position.y,14,dt)
      c.lookAt(center)
      return
    }
    this.sway=damp(this.sway,clamp((car.speed-this.lastSpeed)/dt,-9,9)*.004,6,dt)
    this.lastSpeed=car.speed
    c.position.copy(state.local(.48,1.641,-.239-this.sway))
    c.quaternion.copy(car.model.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(this.pitch,Math.PI+this.yaw,0,'YXZ')))
    if(moving){
      const b=state.blend
      const path=new T.CatmullRomCurve3([player.eye,state.local(1.94,1.65,-.25),state.local(1.42,1.59,-.18),state.local(1.02,1.56,.21),c.position.clone()])
      path.getPoint(b,c.position)
      c.quaternion.slerp(outside,1-b)
    }
  }
}



