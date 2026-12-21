import R from '@dimforge/rapier3d-compat'
import {Vector3 as V} from 'three'
import {dt} from './physics'
export class Player {
  velocity=new V()
  yaw=1.01
  pitch=-.09
  constructor(world){
    this.controller=world.createCharacterController(.012)
    this.controller.enableSnapToGround(.16)
    this.controller.enableAutostep(.21,.22,false)
    this.shape=new R.Capsule(.59,.29)
    this.collider=world.createCollider(new R.ColliderDesc(this.shape).setTranslation(5.1,.91,3.2))
    this.eye=new V()
  }
  place(center){
    this.collider.setTranslation(center)
    this.velocity.set(0,0,0)
    this.eye.copy(center).y+=.78
  }
  step(keys){
    const c=this.controller,v=this.velocity
    const goal=new V(+keys.has('KeyD')-keys.has('KeyA'),0,+keys.has('KeyS')-keys.has('KeyW'))
      .applyAxisAngle(new V(0,1,0),this.yaw).setLength(keys.has('ShiftLeft')?6:3.15)
    goal.y=v.y
    v.lerp(goal,1-Math.exp(-dt*(c.computedGrounded()?13:3)))
    if(c.computedGrounded())v.y=keys.has('Space')?5:-.3
    v.y-=13*dt
    c.computeColliderMovement(this.collider,v.clone().multiplyScalar(dt))
    const move=c.computedMovement()
    if(v.y>0&&move.y<v.y*dt-.001)v.y=0
    const next=new V().copy(this.collider.translation()).add(move)
    // Avoid sinking at shallow contacts with the large ground slab.
    if(!this.terrain)next.y=Math.max(.892,next.y)
    this.collider.setTranslation(next)
    this.eye.copy(this.collider.translation()).y+=.78
  }
}
