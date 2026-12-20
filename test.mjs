import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5191}});await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1920,height:1080}})
page.on('pageerror',e=>console.log(e.message.slice(0,300)))
page.on('console',e=>console.log(e.text().slice(0,200)))
await page.goto('http://127.0.0.1:5191/?test')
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
await wait(500);await check('start')
await page.keyboard.down('w')
await page.waitForFunction(()=>demo.state.near)
await page.keyboard.up('w')
await wait(400)
await check('walk')
await page.keyboard.press('e')
await wait(640);await check()
await page.waitForFunction(()=>demo.state.inside);await check('seat')
await hold('w',2000);await check('moving')
console.log('Instrument check',await page.evaluate(()=>{
 const {car}=demo
 const dial=car.model.getObjectByName('CLUSTER').material.map
 const monitor=car.model.getObjectByName('MAST_FEED').material.map
 if(!monitor.isRenderTargetTexture||dial.version<2||car.speed<1)throw Error('Instrument update failed')
 return [dial.version,monitor.image.width,car.speed*3.6]
}))
await page.keyboard.press('v')
await hold('a',720);await check('chase')
await hold('s',3300);await check()
await page.keyboard.down('Space')
await page.waitForFunction(()=>demo.state.stopped)
await page.keyboard.up('Space');await check()
await page.keyboard.press('e')
await page.waitForFunction(()=>!demo.state.inside);await check('exit')
await hold('Space',330);await check()
await wait(1000);await check()
console.log(await page.evaluate(async()=>{
const a=performance.now()
for(let i=0;i<40;i++)await new Promise(requestAnimationFrame)
return 40000/(performance.now()-a)
}))
}finally{await browser.close(); await server.close()}



