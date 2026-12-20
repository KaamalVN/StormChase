import {Vector3 as V,MathUtils} from 'three'
import {cast} from './physics'
export class Interaction {
  inside=false
  moving=false
  constructor(world,player,car){
    Object.assign(this,{world,player,car})
  }
  local(x,y,z){
    return new V(x,y,z).applyQuaternion(this.car.model.quaternion).add(this.car.model.position)
  }
  get near(){
    const pos=this.car.model.worldToLocal(this.player.eye.clone())
    return pos.x>1&&pos.distanceTo(new V(1,1.53,.28))<1.65
  }
  get stopped(){
    return new V().copy(this.car.body.linvel()).length()<.28
  }
  exitPoint(){
    for(const x of [1.84,2.18,1.53])for(const z of [-.48,-.83,.05]){
      const start=this.local(x,1.6,z)
      const hit=cast(this.world,start,new V(0,-1,0),2.2,this.car.body)
      if(!hit||hit.normal.y<.8||hit.timeOfImpact<1.1)continue
      start.y+=.91-hit.timeOfImpact
      if(!this.world.intersectionWithShape(start,{x:0,y:0,z:0,w:1},this.player.shape))return start
    }
  }
  use(view){
    if(this.moving||!this.stopped||(!this.inside&&!this.near))return
    if(this.inside){
      const point=this.exitPoint()
      if(!point)return
      this.player.place(point)
      this.player.yaw=Math.atan2(this.car.model.position.x-point.x,this.car.model.position.z-point.z)+Math.PI
      this.player.pitch=-.14
    }
    this.player.collider.setEnabled(false)
    view.reset()
    this.blend=this.inside?1:0
    this.moving=true
    this.time=0
  }
  update(dt){
    if(!this.moving)return
    this.time+=dt
    const t=this.time
    this.car.door.rotation.y=-1.12*MathUtils.smoothstep(t,0,.43)*(1-MathUtils.smoothstep(t,1.08,1.52))
    const blend=MathUtils.smoothstep(t,.29,1.13)
    this.blend=this.inside?1-blend:blend
    if(t>=1.52){
      this.moving=false
      this.inside=!this.inside
      this.player.collider.setEnabled(!this.inside)
    }
  }
}

