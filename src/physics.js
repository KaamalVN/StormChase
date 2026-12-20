import R from '@dimforge/rapier3d-compat'
import {Vector3 as V,Quaternion} from 'three'
export const dt = 1/120
export async function createWorld(){
  await R.init()
  const world=new R.World({x:0,y:-9.81,z:0})
  world.timestep=dt
  return world
}
export function cast(world,start,dir,len,exclude){
  return world.castRayAndGetNormal(new R.Ray(start,dir),len,true,undefined,undefined,undefined,exclude)
}
export function pose(body){
  return {p:new V().copy(body.translation()),q:new Quaternion().copy(body.rotation())}
}
