import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {cast,dt,pose} from './physics.js'
const V=T.Vector3, {clamp,damp}=T.MathUtils
const radius=.476, mass=2250, axis=new V(0,.3,-1).normalize()
export class Vehicle {
  speed=0
  steer=0
  constructor(world,model){
    this.world=world
    this.model=model
    const part=name=>model.getObjectByName(name)
    this.door=part('DOOR_FRONT_L')
    this.rim=part('STEERING_WHEEL')
    this.wheels=['FL','FR','RL','RR'].map(id=>({
      hub:part('SUSP_'+id),spin:part('WHEEL_'+id),turn:part('STEER_'+id)
    }))
    const b=this.body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.04,0)
      .setCcdEnabled(true).setAngularDamping(.55).setCanSleep(false))
    // Inertia in kg m² about the loaded SUV's center of mass.
    b.setAdditionalMassProperties(mass,new V(0,.74,0),new V(4200,4900,1500),new T.Quaternion(),true)
    for(const [x,y,z,h,offset] of [[1.04,.43,2.35,.85,0],[.91,.39,1.58,1.67,-.59],[.41,.35,.18,1.31,-2.49]]){
      world.createCollider(R.ColliderDesc.cuboid(x,y,z).setTranslation(0,h,offset).setDensity(0).setFriction(.36),b)
    }
    // Rounded, inset tire guards catch side impacts without fighting the springs.
    for(const {hub} of this.wheels){
      const {x,z}=hub.position
      world.createCollider(R.ColliderDesc.ball(.285).setTranslation(x*.91,.54,z).setDensity(0).setFriction(.1),b)
    }
    b.recomputeMassPropertiesFromColliders()
  }
  step(keys,active){
    const b=this.body,{p,q}=pose(b)
    const up=new V(0,1,0).applyQuaternion(q),forward=new V(0,0,1).applyQuaternion(q)
    const vel=new V().copy(b.linvel())
    const level=this.water?.(p.x,p.z)
    if(level!=null&&p.y<level){
      const depth=clamp(level-p.y,0,1.5)
      b.applyImpulse(vel.clone().multiplyScalar(-mass*dt*depth*2.3).addScaledVector(new V(0,1,0),mass*dt*depth*10),true)
    }
    const speed=this.speed=vel.dot(forward)
    const pedal=active?(+keys.has('KeyW')-keys.has('KeyS')):0
    const brake=pedal*speed<-.35
    const hand=keys.has('Space')&&active
    const park=this.braking||!active||(!pedal&&Math.abs(speed)<.25)
    const steering=active?(+keys.has('KeyA')-keys.has('KeyD')):0
    this.steer=damp(this.steer,steering*(.045+.51/(1+(speed/7.6)**2)),7,dt)
    this.rim.setRotationFromAxisAngle(axis,this.steer*10)
    b.applyImpulse(vel.multiplyScalar(-dt*(16+1.05*vel.length())),true)
    const impulses=[]
    for(const w of this.wheels){
      const {x,z}=w.hub.position
      const angle=w.turn?this.steer:0
      if(w.turn)w.turn.rotation.y=angle
      const top=new V(x,.85,z).applyQuaternion(q).add(p)
      const down=up.clone().negate()
      const hit=cast(this.world,top,down,1.05,b)
      const support=hit?Math.max(.78,up.dot(hit.normal)):1
      const travel=hit?hit.timeOfImpact-radius*(1/support-1):1.05
      w.hub.position.y=clamp(.85-travel+radius,.275,.71)
      w.point=null
      if(!hit)continue
      const n=new V().copy(hit.normal)
      if(n.dot(up)<.45)continue
      const point=top.addScaledVector(down,hit.timeOfImpact)
      const v=new V().copy(b.velocityAtPoint(point))
      // Static compression of 12 cm with asymmetric rebound damping.
      const vertical=v.dot(n)
      const load=clamp((.97-travel)*46000-vertical*(vertical>0?5600:3800),0,26000)
      const f=forward.clone().applyAxisAngle(up,angle).projectOnPlane(n).normalize()
      const side=n.clone().cross(f)
      const longitudinal=v.dot(f)
      const locked=hand&&!w.turn
      w.point=point
      w.slip=locked?Math.abs(longitudinal):Math.abs(v.dot(side))
      this.bump=Math.max(this.bump||0,-vertical)
      let drive=pedal*(pedal<0?1800:2650)*clamp(1-(speed/(pedal<0?9:46))**2,0,1)
      if(brake||park||locked)drive=clamp(-longitudinal*12500,-5350,5350)
      else drive-=80*Math.tanh(longitudinal*3)
      const lateral=-v.dot(side)*Math.min(15000,168000/Math.max(1,Math.abs(longitudinal)))
      const tire=f.multiplyScalar(drive).addScaledVector(side,lateral).clampLength(0,load*(locked?.42:1.04)*(1-.22*(this.wet||0)))
      impulses.push([n.multiplyScalar(load*dt),point])
      // Effective roll center above the contact patch.
      impulses.push([tire.multiplyScalar(dt),point.clone().addScaledVector(up,.32)])
      if(!locked)w.spin.rotation.x+=longitudinal*dt/radius
    }
    // Sample all four patches before changing the chassis velocity.
    for(const [force,point] of impulses)b.applyImpulseAtPoint(force,point,true)
  }
  sync(){
    this.model.position.copy(this.body.translation())
    this.model.quaternion.copy(this.body.rotation())
  }
}




