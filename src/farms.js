import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surfaceMap} from './grove'
const wood='weathered_plank_siding',iron='rusty_corrugated_iron'
const finishes=[new T.MeshStandardMaterial({vertexColors:true}),...[wood,iron].map(name=>new T.MeshStandardMaterial({
 map:surfaceMap(name),normalMap:surfaceMap(name,'nor_gl'),roughnessMap:surfaceMap(name,'arm'),
 normalScale:new T.Vector2(.64,.64),metalness:name===iron?.27:0,vertexColors:true,side:T.DoubleSide
}))]
const cream=0xf5e6c9,metal=0x55575a,glass=0x263642
export function buildings(scene,x,y,z,index){
 const type=index%8,barn=type===1||type===5
 const lists=[[],[],[]],parts=[]
 let half=[4.8,3.1,5.6]
 const color=[0xe9dcc1,0xcd4f32,0xb6c6b4,0xe6d3b0,0x81938e,0x973927,0xaabbb2][type]
 function add(g,m,tint,X,Y,Z,roll=0,pitch=0,yaw=0){
  const uv=g.attributes.uv,p=g.attributes.position,n=g.attributes.normal
  const colors=[],rgb=new T.Color(tint)
  for(let i=0;i<p.count;i++){
   colors.push(...rgb)
   if(m&&g.type==='BoxGeometry'){
    const side=Math.abs(n.getX(i))>.8,up=Math.abs(n.getY(i))>.8
    const a=(side?p.getZ(i):p.getX(i))/3,b=(up?p.getZ(i):p.getY(i))/3
    uv.setXY(i,m===1?a:b,m===1?b:a)
   }
   if(m&&g.type==='CylinderGeometry')uv.setXY(i,uv.getX(i)*5,uv.getY(i)*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.rotateZ(roll).rotateX(pitch).rotateY(yaw).translate(X,Y,Z)
  lists[m].push(g)
 }
 function box(m,t,X,Y,Z,w,h,d,...angles){add(new T.BoxGeometry(w,h,d),m,t,X,Y,Z,...angles)}
 function cyl(m,t,X,Y,Z,r,h,r2=r){add(new T.CylinderGeometry(r2,r,h,24),m,t,X,Y,Z)}
 function rail(a,b,r,t){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a))
  const g=new T.CylinderGeometry(r,r,v.length(),7)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
  add(g,0,t,...a.map((k,i)=>(k+b[i])/2))
 }
 if(type===7){
  half=[5,3.7,3.1]
  box(0,0x787472,0,.06,0,10,.55,6)
  for(const X of [-2.42,2.42]){
   cyl(0,0xe8dcca,X,3.4,0,2.15,6.4)
   cyl(2,metal,X,6.88,0,2.22,.61,.48)
   cyl(0,0xa93319,X,5.1,0,2.17,.74)
   for(const h of [.6,2,4,6.56])cyl(0,metal,X,h,0,2.18,.076)
   for(const a of [-.24,.24])cyl(0,metal,X+a,3.6,2.21,.04,6.9)
   for(let h=.5;h<7;h+=.39)box(0,metal,X,h,2.21,.54,.04,.06)
   for(const side of [-1,1])box(0,0xd63314,X,3.25,side*2.17,.95,.95,.05,Math.PI/4)
  }
 }else if(type===2){
  half=[4.7,5.6,2.3]
  for(const s of [-1,1]){
   const X=2.29*s,H=8+s*1.6
   cyl(2,0xd4d7ce,X,H/2-.4,0,2.17,H+1)
   cyl(2,0x8b928e,X,H+.96,0,2.32,1.74,.14)
   for(let i=0;i<H;i+=1.05)cyl(0,metal,X,i,0,2.21,.045)
   for(const l of [-.23,.23])cyl(0,metal,X+l,H*.5,2.26,.032,H)
   for(let i=.4;i<H;i+=.35)box(0,metal,X,i,2.27,.52,.035,.04)
  }
 }else if(type===3){
  half=[2.6,9,2.6]
  for(const s of [-1,1])for(const t of [-1,1]){
   rail([s*2.65,-1,t*2.65],[s*1.83,12,t*1.83],.14,metal)
   for(let j=0;j<3;j++){
    const a=2.59-j*.265,b=a-.265
    rail([s*a,j*4,t*a],[-s*b,j*4+4,t*b],.045,metal)
    rail([s*a,j*4,t*a],[s*b,j*4+4,-t*b],.045,metal)
   }
  }
  cyl(2,cream,0,13.6,0,3.32,4.5)
  cyl(2,0x9b4e32,0,16.75,0,3.53,1.95,.25)
  cyl(0,metal,0,11.4,0,3.68,.19)
  cyl(0,0xaf4d34,0,13.9,0,3.36,.48)
  cyl(0,metal,0,6,0,.32,12)
 }else if(type===6){
  half=[5.6,2.9,4.1]
  box(1,0xbab4a1,0,1.7,0,11,5.4,8)
  box(2,metal,0,4.55,0,12,.22,9)
  for(const X of [-3.48,0,3.48]){
   box(2,cream,X,1.88,4.04,3.15,3.75,.14)
   for(let j=0;j<4;j++)box(0,glass,X-.98+j*.66,2.73,4.14,.52,.45,.09)
   box(0,metal,X,4,4.28,.94,.13,.54)
  }
 }else{
  const H=barn?5.6:3.58,d=barn?7:5,w=barn?5:4
  half=[w+.1,H*.65,d+.2]
  box(0,0x635e56,0,-.47,0,w*2+.3,1.86,d*2+.3)
  box(1,color,0,(H+.4)*.5,0,w*2,H-.4,2*d)
  const rise=w*.56
  for(const s of [-1,1]){
   box(2,barn?0x7e8580:0x50565a,s*w*.55,H+rise*.46,0,w*1.29,.16,2*d+1.1,-s*.51)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([-w,0,0,w,0,0,0,rise,0],3))
   g.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,1,1],2));g.computeVertexNormals();g.setIndex([0,1,2])
   add(g,1,color,0,H,s*d)
   const front=s*(d+.06)
   box(1,barn?0x752416:0x59382a,0,barn?2.33:1.56,front,barn?4:1.32,barn?4.25:2.37,.15)
   if(barn){
    for(const j of [-1,1])box(0,cream,0,2.35,front+s*.09,5.68,.122,.1,j*.8)
    box(0,cream,0,4.55,front,4.42,.21,.24)
   }else{
    box(0,0x897361,0,.27,s*(d+1),7,.46,2.23)
    box(2,0x767472,0,3.08,s*(d+1),7.5,.14,2.44,0,s*.12)
    for(const j of [-3.25,-1.12,1.12,3.25])box(0,cream,j,1.71,s*(d+1.88),.13,2.65,.13)
   }
   for(const j of [-1,1]){
    box(0,cream,s*w,H/2,j*d,.15,H,.15)
    for(const face of [0,1]){
     if(face&&barn)continue
     const X=face?j*2.45:s*(w+.04),Z=face?front:j*d*.55
     for(const [off,width,height,t] of [[0,1.62,1.67,cream],[.058,1.43,1.48,glass],[.114,.077,1.51,cream],[.115,1.54,.072,cream]]){
      box(0,t,X+(face?0:s*off),H*.56,Z+(face?s*off:0),face?width:.098,height,face?.098:width)
     }
    }
   }
  }
  if(!barn)box(1,0x7e4933,2.32,H+1.08,1.22,.7,3.2,.88)
 }
 for(let i=0;i<3;i++)if(lists[i].length){
  const obj=new T.Mesh(mergeGeometries(lists[i]),finishes[i])
  obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;scene.add(obj);parts.push(obj)
 }
 return {parts,half}
}
