import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5291}});await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('pageerror',e=>console.log(e.message.slice(0,300)))
page.on('console',e=>console.log(e.text().slice(0,200)))
await page.goto('http://127.0.0.1:5291/?test')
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
    for(let i=0;i<12;i++)await new Promise(requestAnimationFrame)
    return 12000/(performance.now()-start)
  }))
}
}
const wait=ms=>page.waitForTimeout(ms)
const hold=async(k,ms)=>{await page.keyboard.down(k);await wait(ms);await page.keyboard.up(k)}
await page.evaluate(()=>{
 const {state,view,player,car}=demo
 player.collider.setEnabled(false);state.inside=true;view.orbit=true;view.pitch=-.046;view.yaw=0
})
await page.waitForFunction(()=>demo.view.camera.position.z<0)
await wait(17300)
await page.screenshot({path:'supercell.jpg'})
await page.waitForFunction(()=>demo.car.model.parent.children.some(o=>o.isPointLight&&o.intensity>1800),null,{timeout:25000})
await page.screenshot({path:'flash.jpg'})
}finally{await browser.close();await server.close()}
