import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5208}});await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:960,height:540}})
page.on('pageerror',e=>console.log(e.message.slice(0,300)))
page.on('console',e=>console.log(e.text().slice(0,200)))
await page.goto('http://127.0.0.1:5208/?test')
await page.waitForFunction(()=>window.demo!==undefined,null,{timeout:12000})
await page.mouse.click(400,225)
const check=async name=>{
console.log(name,await page.evaluate(()=>{
const {player,car,state,input,renderer}=demo
return [input.locked,player.eye.toArray(),car.model.position.toArray(),car.speed,state.near,state.inside,car.door.rotation.y,car.wheels[0].spin.rotation.x,renderer.info.render.calls].flat().map(v=>typeof v==='number'?+v.toFixed(2):v)
}))
if(name){
  await page.screenshot({path:name+'.jpg'})
  console.log('FPS',await page.evaluate(async()=>{
    const start=performance.now()
    for(let i=0;i<60;i++)await new Promise(requestAnimationFrame)
    return 60000/(performance.now()-start)
  }))
}
}
const wait=ms=>page.waitForTimeout(ms)
const hold=async(k,ms)=>{await page.keyboard.down(k);await wait(ms);await page.keyboard.up(k)}
await page.waitForFunction(()=>demo.sound.loops.idle)
await page.evaluate(()=>{
 const a=demo.sound, dest=a.ctx.createMediaStreamDestination()
 a.master.connect(dest)
 window.rec=new MediaRecorder(dest.stream)
 window.parts=[]
 rec.ondataavailable=e=>parts.push(e.data)
 rec.start()
 window.seen=new Set()
 window.peak=0
 setInterval(()=>{
 const b=new Float32Array(2048)
 a.analyser.getFloatTimeDomainData(b)
 peak=Math.max(peak,...b)
 for(const k in a.surface)if(a.surface[k])seen.add(k)
 },35)
})
await page.keyboard.down('w')
await page.waitForFunction(()=>demo.state.near)
await page.keyboard.up('w');await wait(250)
await page.keyboard.press('e')
await page.waitForFunction(()=>demo.state.inside)
await wait(3200)
await wait(280)
await wait(600)
await page.keyboard.down('w')
await wait(3200);await page.keyboard.press('v')
await page.waitForFunction(()=>demo.car.model.position.z>94)
await page.keyboard.up('w')
await hold('s',1900)
await page.keyboard.press('m');await wait(420)
console.log(await page.evaluate(()=>[...seen,peak,demo.sound.master.gain.value]))
const data=await page.evaluate(()=>new Promise(resolve=>{
 rec.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(parts).arrayBuffer())))
 rec.stop()
}))
const fs=await import('node:fs')
fs.writeFileSync('drive.webm',Buffer.from(data))
}finally{await browser.close();await server.close()}

