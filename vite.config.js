import {defineConfig} from 'vite'
export default defineConfig({
  build:{rolldownOptions:{input:['index.html','valley/index.html']}},
  plugins:[{name:'valley-license',generateBundle(){
    this.emitFile({type:'asset',fileName:'valley/LICENSE.txt',source:license})
  }}]
})
import {readFileSync} from 'node:fs'
const license=readFileSync('valley/engine/LICENSE','utf8')
