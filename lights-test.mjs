import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5194}});await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1920,height:1080}})
page.on('pageerror',e=>console.log(e.message.slice(0,300)))
page.on('console',e=>console.log(e.text().slice(0,200)))
await page.goto('http://127.0.0.1:5194/?test')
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
for(const [key,name] of [['n','night'],['h','beams'],['l','dome'],['n','daylight']]){
 await page.keyboard.press(key);await wait(450);await check(name)
}
await page.keyboard.press('n')
await page.keyboard.press('v');await wait(600);await check('lit')
await page.keyboard.press('v')
}finally{await browser.close(); await server.close()}



