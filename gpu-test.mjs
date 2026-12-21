import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5388}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 let n=0
 p.on('pageerror',e=>console.log(e.stack.slice(0,700)))
 p.on('console',m=>{if(n++<18)console.log(m.text().slice(0,550))})
 await p.goto(server.resolvedUrls.local[0]+'?test')
 await p.waitForFunction(()=>window.demo||location.search==='?webgl',null,{timeout:90000})
 if(!await p.evaluate(()=>window.demo?.renderer.isWebGPURenderer))throw Error('fallback')
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 const snap=async n=>{await p.screenshot({path:n+'.jpg',timeout:60000});console.log(n,await p.evaluate(()=>[demo.storm.age,demo.car.model.position.toArray(),demo.car.speed,demo.hunt.distance,demo.storm.destroyed,demo.storm.felled,demo.storm.level,demo.storm.kind,demo.storm.fire,demo.storm.spray]))}
 const timed=process.argv.includes('--timed')
 if(timed){await click('Start hunt');await click('Deploy')}
 else {await click('Free roam');await click('Explore')}
 const age=async t=>p.waitForFunction(t=>demo.storm.age>t,t,{timeout:80000})
 if(process.argv.includes('--night')){
   await age(.5)
   await p.keyboard.press('t');await p.keyboard.press('t');await p.keyboard.press('h')
   await age(1.4);await snap('gpu-night')
   await p.keyboard.press('l');await p.keyboard.press('v');await age(2.5);await snap('gpu-dome')
   await p.keyboard.press('t');await p.keyboard.press('v');await age(16);await snap('gpu-storm')
   await p.keyboard.press('v');await age(17);await snap('gpu-rain');await p.keyboard.press('v');await age(25);await snap('gpu-water')
 }else{
 await age(.5);await snap('gpu-drive')
 await p.keyboard.press('v');await age(1.2);await snap('gpu-cab')
 await p.keyboard.press('e')
 const wait=fn=>p.waitForFunction(fn,null,{timeout:90000})
 await wait(()=>!demo.state.inside)
 await p.keyboard.press('e');await wait(()=>demo.state.inside&&!demo.state.moving)
 await p.keyboard.press('v')
 // Drive using ordinary inputs, with a steering correction toward the road centre.
 await p.evaluate(()=>{
  const {car,input,hunt,storm}=demo
  window.ride={samples:0,peak:0,air:0}
  function follow(){
   const p=car.model.position,q=car.model.quaternion
   const err=Math.atan2(car.roadX(p.z+18)-p.x,18)-2*Math.atan2(q.y,q.w)-car.body.angvel().y*.19
   if(window.driving)car.speed>21?input.keys.delete('KeyW'):input.keys.add('KeyW')
   for(const [key,active] of [['KeyA',err>.032],['KeyD',err<-.032]])active?input.keys.add(key):input.keys.delete(key)
   ride.samples++
   ride.peak=Math.max(ride.peak,Math.abs(car.body.linvel().y))
   if(car.wheels.some(w=>!w.point))ride.air++
   requestAnimationFrame(follow)
  }
  follow()
 })
 for(let i=0;i<3;i++){
  if(i)await p.keyboard.press('f')
  const target=await p.evaluate(i=>i?demo.car.model.position.z+44:1675+223,i)
  await p.evaluate(()=>window.driving=true);await p.keyboard.down('w')
  await p.waitForFunction(z=>demo.car.model.position.z>=z,target,{timeout:90000})
  await p.evaluate(()=>window.driving=false);await p.keyboard.up('w')
  await p.keyboard.press('f')
  await wait(()=>demo.hunt.locked)
  await snap('intercept'+i)
  await p.waitForFunction(i=>demo.hunt.total>i,i,{timeout:50000})
 }
 await wait(()=>demo.hunt.pulse>2);await snap('gpu-finale')
 console.log(await p.evaluate(()=>[window.ride,demo.sound.ctx?.state,Object.keys(demo.sound.loops).length]))
 if(timed){
  await wait(()=>demo.hunt.won)
  await click('Next hunt');await click('Deploy')
  await wait(()=>demo.input.locked)
  await snap('gpu-next')
 }else{ await wait(()=>demo.hunt.cleared===1);await snap('gpu-renew')
  if(!await p.evaluate(()=>demo.hunt.distance>=1450&&demo.hunt.distance<2050&&demo.storm.level!==2))throw Error('storm spacing or level') }

 }
}finally{await browser.close();await server.close()}
