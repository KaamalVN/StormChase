import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5388}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}})
 let n=0
 p.on('pageerror',e=>console.log(e.stack.slice(0,700)))
 p.on('console',m=>{if(n++<18)console.log(m.text().slice(0,550))})
 await p.goto(server.resolvedUrls.local[0]+'?test')
 await p.waitForFunction(()=>window.demo||location.search==='?webgl',null,{timeout:90000})
 if(!await p.evaluate(()=>window.demo?.renderer.isWebGPURenderer))throw Error('fallback')
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await click('Free roam');await click('Explore')
 await p.waitForFunction(()=>demo.storm.age>.5)
 await p.evaluate(()=>{
  const {storm,car}=demo
  const step=demo.world.step.bind(demo.world)
  demo.world.step=(...args)=>{
    const start=performance.now()
    step(...args)
    window.physicsMs+=performance.now()-start
  }
  storm.selectType('Fire')
  const center=car.model.position.clone()
  const forward=center.clone().set(0,0,1).applyQuaternion(car.model.quaternion)
  storm.predict=()=>center.clone().addScaledVector(forward,window.range)
  window.range=40
  storm.age=21
 })
 const measure=async (range,kind,name)=>{
  await p.evaluate(([r,k])=>{window.range=r;demo.storm.selectType(k)},[range,kind])
  const timing=await p.evaluate(async()=>{
   const frames=[];window.physicsMs=0
   let last=performance.now()
   for(let i=0;i<87;i++){
    await new Promise(requestAnimationFrame)
    const t=performance.now()
    if(i>=27)frames.push(t-last)
    last=t
   }
   return {physicsMs:Math.round(window.physicsMs/87),trees:demo.storm.felled,
    fps:Math.round(60000/frames.reduce((a,b)=>a+b)),p95Ms:Math.round(frames.sort((a,b)=>a-b)[56])}
  })
  console.log(name,timing)
  await p.screenshot({path:(process.argv[2]||'new')+name+'.jpg',quality:89})
 }
 if(process.argv.includes('--profile')){
  const c=await p.context().newCDPSession(p)
  await c.send('Profiler.enable')
  await c.send('Profiler.start')
  await measure(9,'Fire','profile')
  const {profile}=await c.send('Profiler.stop')
  const names={}
  for(const {callFrame:f,hitCount:h} of profile.nodes){
    const id=f.functionName+' '+f.url.split('/').pop().slice(0,26)+':'+f.lineNumber
    names[id]=(names[id]||0)+h
  }
  console.log(Object.entries(names).sort((a,b)=>b[1]-a[1]).slice(0,18))
 }else{
  await measure(40,'Fire','fire')
  await measure(9,'Fire','core')
  await measure(90,'Normal','normal')

  await measure(66,'Water','water')
  await measure(87,'Wedge','wedge')
 }
}finally{await browser.close();await server.close()}
