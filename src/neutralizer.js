// Pitch follows actual capacitor charge, so leaving the core interrupts the sweep.
export function neutralizer(ctx,output){
 const bus=ctx.createGain()
 bus.gain.value=0;bus.connect(output)
 const voices=[['sine',.36],['triangle',.23],['sine',.15],['sine',.092],['sine',.055]].map(([type,v])=>{
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type;g.gain.value=v;o.connect(g).connect(bus);o.start()
  return o.frequency
 })
 function sweep(from,to,span,volume){
  const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain()
  o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+span)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.025)
  g.gain.exponentialRampToValueAtTime(.0001,t+span)
  o.connect(g).connect(output);o.start(t);o.stop(t+span)
 }
 let next=0,released=false,active=false
 return h=>{
  const t=ctx.currentTime
  if(h.pulse&&!released){
   sweep(165,32,2.35,.43);sweep(1650,126,1.7,.1);sweep(760,54,1.55,.13)
  }
  released=!!h.pulse
  if(!h.charging||h.site>=1||h.pulse){
   if(active)bus.gain.setTargetAtTime(0,t,.05)
   active=false;return
  }
  active=true
  const p=h.site,q=(h.total+p)/3
  const fundamental=55*Math.pow(2,1.75*p+q*.78)
  const tones=[47+34*q,fundamental,fundamental*2.01,fundamental*3.99+3,fundamental*6.05]
  voices.forEach((f,i)=>f.setTargetAtTime(tones[i],t,.045))
  bus.gain.setTargetAtTime(.14+.18*q+.14*p,t,.04)
  if(t>=next){
   const span=.36-.24*p
   sweep(fundamental*1.6,fundamental*3.25,span,.085)
   sweep(94+q*65,40,span,.12)
   next=t+span
  }
 }
}
