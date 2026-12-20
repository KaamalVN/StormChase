import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5311}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:900,height:506}})
p.on('pageerror',e=>console.log(e.stack.slice(0,500)))
p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(-500))})
await p.goto(server.resolvedUrls.local[0]+'?test')
const click=n=>p.getByRole('button',{name:n,exact:true}).click()
const snap=async n=>{await p.waitForTimeout(450);await p.screenshot({path:n+'.jpg'})}
await p.waitForFunction(()=>window.demo)
await snap('title')
await click('Settings');await click('Sound');await click('Back');await click('Back')
await click('Free roam');await click('Explore')
await p.waitForFunction(()=>demo.input.locked)
await snap('prairie')
await p.keyboard.press('v');await snap('radar')
await p.keyboard.press('v')
const info=()=>p.evaluate(()=>[demo.car.model.position.toArray(),demo.storm.age,demo.hunt.distance,demo.hunt.locked,demo.hunt.total,demo.hunt.health,demo.storm.destroyed])
await p.waitForFunction(()=>demo.storm.age>6)
for(let i=0;i<3;i++){
 if(i)await p.keyboard.press('f')
 const z=await p.evaluate(()=>demo.car.model.position.z)
 await p.keyboard.down('w')
 await p.waitForFunction(target=>demo.car.model.position.z>=target,i?z+41:189)
 console.log(await info());await p.keyboard.up('w')
 await p.keyboard.press('f')
 await p.waitForFunction(()=>demo.hunt.locked)
 console.log(await info())
 await snap('anchors'+i)
 await p.waitForFunction(i=>demo.hunt.total>i,i,{timeout:22000})
 console.log(await info())
}
await p.waitForFunction(()=>demo.hunt.pulse>1.6)
await snap('discharge')
await p.waitForFunction(()=>demo.hunt.pulse>3.4)
await snap('wave')
await p.waitForFunction(()=>demo.hunt.cleared===1)
await snap('renewed')
console.log(await info())
}finally{await browser.close();await server.close()}

