import * as T from 'three'
import {group,box,cyl,ring,bar,panel,batch,mesh,pi,sand,black,trim,steel,alloy,voidM,rubber,lamp,red,amber,glass,leather} from './rig'
import {cabin} from './cabin'

function tire(p){
 const curve=[[.246,-.146],[.33,-.158],[.404,-.145],[.454,-.109],[.459,.103],[.45,.13],[.408,.149],[.32,.157],[.246,.145],[.246,-.146]]
 mesh(p,new T.LatheGeometry(curve.map(a=>new T.Vector2(...a)),64),rubber,0,0,0).rotation.z=-pi/2
 for(let i=0;i<48;i++){
  const a=i*pi/24,c=Math.cos(a),s=Math.sin(a)
  for(let j=-2;j<=2;j++){
   const shoulder=Math.abs(j)===2
   const b=box(p,black,j*.059,(shoulder?.44:.464)*c,(shoulder?.44:.464)*s,.054,shoulder?.052:.024,.047)
   b.rotation.set(a,(j<0?1:-1)*(i%2?.22:-.24),0)
  }
  box(p,rubber,.154,.39*c,.39*s,.012,.063,.039).rotation.x=a
 }
 for(const r of [.28,.36,.418])ring(p,rubber,.146,0,0,r,.005,'x')
 cyl(p,voidM,0,0,0,.25,.12,'x')
 cyl(p,alloy,.074,0,0,.207,.025,'x')
 ring(p,alloy,.145,0,0,.243,.018,'x')
 ring(p,steel,.159,0,0,.247,.004,'x')
 cyl(p,alloy,.134,0,0,.094,.062,'x')
 cyl(p,black,.17,0,0,.046,.012,'x')
 for(let i=0;i<5;i++){
  const a=i*pi*.4
  cyl(p,steel,.17,.071*Math.cos(a),.071*Math.sin(a),.012,.023,'x',6)
  for(const s of [-1,1]){
   const b=box(p,alloy,.14,.157*Math.cos(a+s*.128),.157*Math.sin(a+s*.128),.044,.186,.032,.009)
   b.rotation.x=a+s*.23
  }
 }
}
function nose(p){
 const hood=group(p,'HOOD',0,1.27,1.01)
 box(hood,sand,0,-.058,.625,1.64,.145,1.32,.064).rotation.x=.059
 box(hood,sand,0,.006,.57,1.19,.052,1.13,.025).rotation.x=.059
 for(const s of [-1,1]){
  box(hood,black,s*.664,-.001,.387,.115,.028,.29,.013).rotation.x=.059
  for(let i=0;i<7;i++)box(hood,alloy,s*.664,.014-i*.002,.282+i*.035,.106,.01,.012)
  box(hood,black,s*.79,-.094,1.187,.052,.13,.069,.013)
 }
 box(p,sand,0,.955,2.265,1.64,.506,.14,.067)
 for(let i=-3;i<=3;i++){
  const x=i*.139
  box(p,alloy,x,.957,2.331,.123,.438,.036,.017)
  box(p,voidM,x,.96,2.348,.098,.407,.027,.013)
  for(let j=-3;j<=3;j++)box(p,trim,x+j*.012,.96,2.363,.003,.38,.004)
  for(let j=-11;j<=11;j++)box(p,trim,x,.96+j*.017,2.364,.086,.003,.003)
 }
 for(const s of [-1,1]){
  const x=s*.637
  cyl(p,black,x,1.052,2.34,.134,.062,'z')
  ring(p,steel,x,1.052,2.378,.109,.009)
  cyl(p,alloy,x,1.052,2.376,.095,.012,'z')
  ring(p,lamp,x,1.052,2.386,.084,.005)
  cyl(p,lamp,x,1.052,2.389,.044,.022,'z')
  box(p,lamp,x,1.052,2.398,.18,.018,.01)
  box(p,black,s*.977,.939,2.123,.294,.113,.095,.021)
  box(p,amber,s*.977,.943,2.175,.264,.065,.018,.008)
  box(p,lamp,s*.96,.948,2.187,.21,.033,.01)
 }
}
export function buildSUV(){
 const p=group(null,'SUV_ROOT')
 box(p,black,0,.609,0,1.72,.215,4.42,.05)
 box(p,trim,0,.38,0,1.17,.21,4.19,.055)
 nose(p)
 for(const a of [-1,1]){
  const z=a*1.48
  cyl(p,black,0,.455,z,.068,1.94,'x')
  cyl(p,trim,0,.455,z,.148,.31,'x')
  box(p,black,0,.608,a*2.32,2.12,.261,.25,.06)
  box(p,trim,0,.59,a*2.431,1.39,.26,.105,.043)
  box(p,voidM,0,.596,a*2.49,.48,.12,.02,.01)
  for(const s of [-1,1]){
   box(p,black,s*.468,.595,a*2.485,.165,.2,.092,.025)
   ring(p,steel,s*.468,.543,a*2.558,.065,.015)
   cyl(p,steel,s*.468,.603,a*2.546,.019,.158,'x')
   if(a>0){
    cyl(p,voidM,s*.796,.62,2.451,.09,.021,'z')
    ring(p,steel,s*.796,.62,2.466,.065,.008)
    cyl(p,lamp,s*.796,.62,2.47,.047,.015,'z')
   }
   const id=(a>0?'F':'R')+(s>0?'L':'R')
   const hub=group(p,'SUSP_'+id,s,.476,z)
   const wheel=group(a>0?group(hub,'STEER_'+id):hub,'WHEEL_'+id)
   const rim=group(wheel,'RIM_'+id)
   rim.rotation.y=s>0?0:pi
   tire(rim)
   const arch=[[-.72,.55],[-.49,.993],[-.373,1.089],[-.29,1.106],[.34,1.106],[.46,1.06],[.666,.888],[.69,.78],[.56,.78],[.398,.957],[.31,.985],[-.3,.985],[-.4,.93],[-.603,.55]]
   panel(p,trim,s*.975,arch.map(([u,y])=>[z+a*u,y]),.33,.018)
   panel(p,black,s*.982,arch.map(([u,y])=>[z+a*u,y-.03]),.309)
  }
 }
 for(const s of [-1,1]){
  panel(p,sand,s*.812,[[.89,.83],[.89,1.34],[1.08,1.302],[2.23,1.21],[2.25,.825],[1.93,1.048],[1.04,1.048]],.14)
  panel(p,sand,s*.849,[[-2.28,.69],[-2.28,1.36],[-.92,1.36],[-.92,.92],[-1.09,1.04],[-1.87,1.04],[-2.09,.69]],.145)
  box(p,black,s*.947,.511,0,.24,.089,1.79,.031)
  box(p,alloy,s*1.063,.532,0,.016,.022,1.63)
  box(p,sand,s*.86,.603,0,.127,.116,1.7,.024)
  for(const y of [1.412,1.966])box(p,black,s*.875,y,-1.629,.116,.136,1.35,.032)
  for(const z of [-2.201,-1.036])box(p,black,s*.875,1.687,z,.116,.657,.18,.03)
  // Rear quarter glazing sits in an inset hardtop surround.
  box(p,glass,s*.923,1.69,-1.617,.014,.49,1.065,.007)
  box(p,trim,s*.922,1.675,-.12,.078,.716,.078,.014)
  bar(p,sand,[s*.884,1.301,1.04],[s*.839,2.039,.65],.051)
  panel(p,sand,s*.863,[[1.04,1.327],[.854,1.327],[.566,2.014],[.685,2.014]],.061)
  bar(p,black,[s*.799,1.466,.915],[s*.776,1.767,.755],.017)
  for(const [y,z] of [[1.466,.915],[1.767,.755]])bar(p,black,[s*.799,y,z],[s*.835,y,z+.08],.021)
  bar(p,black,[s*.833,1.301,1.04],[s*.79,2.039,.65],.035)
  for(const front of [true,false]){
   const d=group(p,'DOOR_'+(front?'FRONT_':'REAR_')+(s>0?'L':'R'),s*.9,1.15,front?.9:-.167)
   const end=front?-1.018:-.807
   const shape=front?[[-.012,-.47],[end,-.47],[end,.209],[-.012,.209]]:[[-.01,-.47],[-.553,-.47],[end,-.082],[end,.209],[-.01,.209]]
   panel(d,black,0,shape,.082,.012)
   panel(d,sand,s*.041,shape,.029,.007)
   panel(d,leather,-s*.056,shape,.036)
   const corners=[[end+.034,.204],[-.032,.204],[front?-.304:-.032,.839],[end+.034,.839]]
   panel(d,glass,0,corners,.003,.001)
   corners.forEach(([z,y],i)=>{
    const [v,h]=corners[(i+1)%4]
    bar(d,sand,[0,y,z],[0,h,v],.042)
    bar(d,black,[0,.514+(y-.514)*.88,(z+end*.06)*.89],[0,.514+(h-.514)*.88,(v+end*.06)*.89],.021)
   })
   box(d,black,s*.091,.066,end+.18,.065,.049,.23,.02)
   box(d,trim,-s*.107,-.04,-.428,.098,.084,.56,.03)
   box(d,black,-s*.094,.096,-.551,.041,.092,.211,.02)
   box(d,steel,-s*.112,.101,-.551,.034,.042,.163,.013)
   cyl(d,alloy,s*.076,.006,end+.113,.017,.036,'x')
   for(const y of [-.31,.049]){
    box(d,sand,s*.083,y,-.075,.052,.079,.131,.012)
    cyl(d,sand,s*.112,y,-.012,.02,.105)
    cyl(d,alloy,s*.115,y,-.096,.011,.012,'x',6)
   }
   if(front){
    bar(d,black,[0,.23,-.125],[s*.24,.326,-.185],.041)
    box(d,trim,s*.25,.4,-.21,.249,.192,.15,.047)
    box(d,black,s*.25,.4,-.277,.205,.137,.016,.008)
   }
  }
  box(p,red,s*.816,1.049,-2.34,.219,.248,.103,.032)
  box(p,lamp,s*.816,1.01,-2.399,.156,.034,.021)
  box(p,black,s*.816,1.05,-2.395,.177,.013,.018)
  for(const z of [-2,-.7,.35])box(p,trim,s*.682,2.159,z,.119,.12,.129,.02)
  for(const y of [2.188,2.26])bar(p,black,[s*.716,y,-2.12],[s*.716,y,.432],.022)
 }
 box(p,black,0,2.013,.663,1.766,.065,.108,.025)
 box(p,glass,0,1.67,.85,1.67,.809,.012).rotation.x=-.485
 box(p,black,0,2.077,-.795,1.87,.113,3.174,.052)
 for(let i=-3;i<=3;i++)box(p,trim,i*.211,2.135,-.795,.084,.028,2.77,.014)
 for(let i=0;i<8;i++){
  bar(p,black,[-.728,2.201,.427-i*.36],[.728,2.201,.427-i*.36],.019)
  for(const s of [-1,1])box(p,black,s*.716,2.226,.427-i*.36,.038,.069,.041)
 }
 for(const z of [-2.12,.432])bar(p,black,[-.716,2.26,z],[.716,2.26,z],.022)
 const tail=group(p,'TAILGATE',-.85,1.11,-2.258)
 box(tail,sand,.85,-.107,0,1.42,.69,.142,.043)
 box(tail,glass,.85,.567,0,1.66,.661,.023)
 for(const y of [.272,.887])box(tail,black,.85,y,0,1.79,.093,.112,.024)
 box(tail,red,.85,.864,-.066,.33,.043,.026,.01)
 const spare=group(tail,'SPARE',.85,.077,-.229)
 spare.rotation.y=pi/2;tire(spare)
 for(const x of [-.56,.18]){
  const w=group(p,'WIPER_'+x,x,1.326,1.05)
  bar(w,black,[0,0,0],[.235,.057,-.012],.011)
  bar(w,black,[-.096,.061,-.012],[.618,.061,-.012],.013)
 }
 cyl(p,black,.751,1.635,1.085,.006,.754)
 cyl(p,steel,-.444,2.453,-1.545,.026,.485)
 for(let i=0;i<7;i++)cyl(p,i%2?black:steel,-.536,2.391+i*.026,-1.545,.087,.019)
 const wind=group(p,'ANEMOMETER',-.444,2.693,-1.545)
 for(let i=0;i<3;i++){
  const x=.149*Math.cos(i*2*pi/3),z=.149*Math.sin(i*2*pi/3)
  bar(wind,black,[0,0,0],[x,0,z],.008)
  mesh(wind,new T.SphereGeometry(.046,16,10),black,x,0,z)
 }
 cabin(p)
 batch(p)
 return p
}

