import {neutralizer} from './neutralizer'
import {surface} from './course'
import {Vector3,MathUtils} from 'three'
const {clamp,damp}=MathUtils
const files='key.wav stop.wav idle.wav exhaust.wav pull.wav rev.wav high.wav coast.wav roof.wav thunder0.wav thunder1.wav thunder2.wav impact_1.wav impact_2.wav honk_1.wav metal_light.ogg metal_heavy.ogg soft_heavy.ogg mining.ogg plate_medium.ogg generic_light.ogg'.split(' ')


export class JeepAudio{
 samples={}
 loops={}
 muted=false
 running=false
 gear=1
 rpm=0
 time=0
 nextStone=0
 lastBump=0
 lastShift=0
 constructor(canvas){
  canvas.addEventListener('click',()=>{
   if(!this.ctx)this.start()
   this.ctx.resume()
  })
  document.addEventListener('visibilitychange',()=>{
   if(this.ctx)document.hidden?this.ctx.suspend():this.ctx.resume()
  })
 }
 async start(){
  const c=this.ctx=new AudioContext()
  const limiter=c.createDynamicsCompressor()
  limiter.threshold.value=-13;limiter.ratio.value=5;limiter.knee.value=9
  this.master=c.createGain()
  this.master.gain.value=.74
  this.filter=c.createBiquadFilter()
  this.pan=c.createStereoPanner()
  this.analyser=c.createAnalyser()
  this.ambient=c.createGain()
  this.ambient.connect(limiter)
  this.panGain=c.createGain()
  this.filter.connect(this.pan).connect(this.panGain).connect(limiter).connect(this.master).connect(this.analyser).connect(c.destination)
  this.device=neutralizer(c,this.filter)
  const noise=c.createBuffer(1,3*c.sampleRate,c.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  for(const [id,f,q] of [['road',540,.85],['grit',2700,1],['wind',290,.7],['skid',1350,9],['mud',125,1.6],['starter',480,4]]){
   this.loop(id,noise,f,q)
  }
  for(const id of ['gear','rubber']){
   const osc=c.createOscillator(),g=c.createGain()
   g.gain.value=0;osc.connect(g).connect(this.filter);osc.start()
   this.loops[id]={g,source:osc}
  }
  await Promise.all(files.map(async f=>{
   const res=await fetch(import.meta.env.BASE_URL+'audio/'+f)
   this.samples[f.split('.')[0]]=await c.decodeAudioData(await res.arrayBuffer())
  }))
  for(const id of ['idle','exhaust','pull','rev','high','coast','roof'])this.loop(id,this.samples[id])
 }
 loop(id,buffer,f,q){
  const c=this.ctx,source=c.createBufferSource(),g=c.createGain()
  source.buffer=buffer;source.loop=true;g.gain.value=0
  if(f){
   const eq=c.createBiquadFilter()
   eq.type='bandpass';eq.frequency.value=f;eq.Q.value=q
   source.connect(eq).connect(g)
  }else source.connect(g)
  g.connect(['roof','roar'].includes(id)?this.ambient:this.filter);source.start(0,Math.random()*buffer.duration)
  this.loops[id]={source,g}
 }
 set(id,gain,rate=1){
  const l=this.loops[id]
  if(!l)return
  const t=this.ctx.currentTime
  l.g.gain.setTargetAtTime(gain,t,.044)
  ;(l.source.playbackRate??l.source.frequency).setTargetAtTime(rate,t,.033)
 }
 play(id,volume,rate=1,delay=0,pan=0){
  const c=this.ctx
  if(!this.samples[id])return
  const s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner()
  s.buffer=this.samples[id];s.playbackRate.value=rate*(.97+.06*Math.random())
  g.gain.value=volume;p.pan.value=pan
  if(['metal_light','metal_heavy','plate_medium','mining'].includes(id)){
   g.gain.setValueAtTime(volume,c.currentTime+delay)
   g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+delay+.17)
  }
  s.connect(g).connect(p).connect(id.startsWith('thunder')?this.ambient:this.filter);s.start(c.currentTime+delay)
 }
 key(key,state){
  if(!this.ctx)return
  if(key==='KeyM'){
   this.muted=!this.muted
   this.master.gain.setTargetAtTime(this.muted?0:this.volume??.74,this.ctx.currentTime,.02)
  }
  if(['KeyH','KeyL','KeyN'].includes(key))this.play('generic_light',.28,1.7)
  if(!state.inside||state.moving)return
  if(key==='KeyB')this.play('honk_1',.43,.81)
  if(key==='Space')this.play('generic_light',.4,.64)
 }
 update(dt,state,view,input){
  if(!this.ctx)return
  const {inside,moving,car}=state,now=this.time+=dt
  const speed=Math.abs(car.speed),keys=input.keys
  const cabin=inside&&!view.orbit&&!moving
  this.cabin=cabin
  const relative=view.camera.worldToLocal(car.model.position.clone().add(new Vector3(0,1,0)))
  const dist=relative.length()
  this.pan.pan.setTargetAtTime(inside?0:clamp(relative.x/Math.max(1,dist),-.9,.9),this.ctx.currentTime,.05)
  this.filter.frequency.setTargetAtTime(cabin?1950:11600,this.ctx.currentTime,.085)
  if(moving&&!this.moving){
   this.play('generic_light',.48,.72,0,-.52)
   this.play('soft_heavy',.37,1.18,.12,-.4)
   this.closed=false
  }
  if(moving&&!this.closed&&state.time>1.41){
   this.closed=true
   this.play('soft_heavy',.48,.74,0,-.43)
   this.play('impact_1',.18,1.17,.018,-.43)
   this.play('generic_light',.21,1.6,.07,-.43)
  }
  this.moving=moving
  if(inside&&!this.running){
   this.running=true;this.ignition=now
   this.play('key',.68)
  }
  if(!inside&&this.running){this.running=false;this.play('stop',.42)}
  const up=keys.has('KeyW'),down=keys.has('KeyS')
  const load=inside&&!moving&&((up&&car.speed>=-.35)||(down&&car.speed<=.35))
  const reverse=car.speed<-.35
  const k=speed*3.6
  const gear=reverse?0:1+[25,50,80,115,145].filter(t=>k>t).length
  if(gear!==this.gear&&now-this.lastShift>.33){
   this.gear=gear;this.lastShift=now
   this.play('soft_heavy',.23,1.42);this.play('generic_light',.04,1.13,.045)
  }
  const shift=now-this.lastShift<.125
  const crank=inside&&now-this.ignition<1.53&&!load
  const target=inside?(crank?395:Math.min(6500,780+k*132/[1.3,1,1.78,2.62,3.51,4.42,5.27][this.gear]+(load?390:0))):0
  this.rpm=damp(this.rpm,target,6,dt)
  car.rpm=this.rpm
  const rpm=this.rpm
  const power=inside&&!crank?(shift?.56:1)*(cabin?.8:1):0
  const gas=load?1:.37
  const blend=(a,b)=>MathUtils.smoothstep(rpm,a,b)
  const low=blend(820,1600),mid=blend(1630,2650),high=blend(2920,4050)
  this.set('idle',power*(1-low)*(cabin?.57:.21),.94+rpm*.00008)
  this.set('exhaust',power*(1-low)*(cabin?.16:.42),clamp(rpm/850,.78,1.55))
  this.set('pull',power*gas*low*(1-mid)*.53,clamp(rpm/1760,.62,1.56))
  this.set('rev',power*gas*mid*(1-high)*.63,clamp(rpm/3150,.68,1.45))
  this.set('high',power*gas*high*.64,clamp(rpm/4480,.68,1.52))
  this.set('coast',power*low*(load?.056:.32),.69+rpm*.000136)
  this.set('gear',Math.min(.009,speed*(reverse?.004:.0006)),95+speed*(reverse?103:26))
  const roll=Math.min(1,speed/14)**.65
  const mix={grid:0,gravel:0,dirt:0,asphalt:0,steel:0}
  let slip=0,contact=0
  for(const w of car.wheels)if(w.point){
   const {x,z}=w.point
   const rib=Math.floor((z-124.8)/1.5)
   if(Math.abs(x)<3.5&&rib>=0&&rib<6&&rib!==w.rib&&speed>.4){
    this.play('soft_heavy',roll*.36,.72)
    this.play('generic_light',roll*.14,.63)
   }
   w.rib=rib
   mix[surface(x-(car.roadX?.(z)??0),z)]+=.25;contact+=.25
   slip=Math.max(slip,w.slip)
  }
  this.surface=mix

  this.set('road',roll*.125*(.24*mix.grid+.5*mix.asphalt+.12*mix.steel+.21*mix.gravel),.61+speed*.027)
  this.set('wind',Math.min(.086,speed**1.65*.0002)*(cabin?.57:1),.72+speed*.011)
  this.set('grit',roll*.125*(.46*mix.gravel+.05*mix.dirt+.13*mix.steel),.74+speed*.017)
  this.set('mud',roll*.125*(1.26*mix.dirt+.32*mix.gravel+.2*mix.steel),.78+speed*.012)
  if(now>this.nextStone&&speed>.45&&(mix.gravel||mix.dirt||mix.steel)){
   const steel=mix.steel>0
   this.play(steel?'plate_medium':mix.gravel?'mining':'soft_heavy',roll*.125*(steel?.27:.35),.74+Math.random()*.86,0,Math.random()*1.5-.75)
   this.nextStone=now+(steel?2:.42+Math.random()*1.6)/speed
  }
  const skid=clamp((slip-.62)/2.6,0,1)*roll*.125*(mix.grid+mix.asphalt+mix.steel)
  this.set('skid',skid*.19,.82+.12*Math.sin(now*24))
  this.set('rubber',skid*.012,660+speed*7+34*Math.sin(now*29))
  const impact=Math.abs(speed-(this.speed??speed))
  if(now-this.lastBump>.18){
   if(impact>1.6){this.play('impact_1',Math.min(.96,impact*.13),.91);this.play('impact_2',.43,.74,.06);this.lastBump=now}
   else if(car.bump>1.1&&contact){this.play('soft_heavy',Math.min(.72,car.bump*.17),.82);this.play('plate_medium',.12,1.24,.04);this.lastBump=now}
  }
  this.speed=speed;car.bump=0
 }
}


