import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5302}})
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
await p.evaluate(()=>localStorage.setItem('hunt-progress','3'))
await click('Select hunt')
await p.getByText(/03.*Black Ridge/i).click()
await click('Deploy')
await p.waitForFunction(()=>demo.input.locked)
await p.keyboard.press('v')
await p.waitForTimeout(2000)
await snap('ridge')
await p.evaluate(()=>demo.hunt.remaining=.25)
await p.waitForFunction(()=>demo.hunt.end)
await snap('loss')
console.log(await p.locator('h2').innerText())
}finally{await browser.close();await server.close()}
