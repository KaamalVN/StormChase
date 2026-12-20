import * as T from 'three'
import {group,box,cyl,ring,bar,mesh,pi,black,trim,steel,alloy,voidM,rubber,leather,fabric,lamp} from './rig'

function screen(p,name,x,y,z,w,h){
 const m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0xffffff}),x,y,z)
 m.name=name;m.userData.live=true;m.rotation.y=pi
}
export function cabin(p){
 box(p,rubber,0,.735,-.57,1.73,.058,2.95)
 box(p,leather,0,1.1,.845,1.777,.37,.366,.069)
 box(p,leather,0,1.273,.816,1.772,.072,.42,.034)
 box(p,black,0,1.302,.956,1.53,.014,.066,.006)
 for(let i=-35;i<=35;i++)box(p,trim,i*.021,1.311,.956,.009,.006,.052)
 for(let i=-70;i<=70;i++)box(p,alloy,i*.012,1.308,.674,.007,.003,.003)
 box(p,trim,0,1.026,.667,1.68,.159,.073,.021)
 box(p,black,0,1.86,.534,.28,.094,.099,.024)
 bar(p,black,[0,1.86,.56],[0,2.04,.55],.017)
 for(const x of [-.751,-.235,.245,.769]){
  cyl(p,voidM,x,1.18,.625,.074,.095,'z')
  ring(p,steel,x,1.18,.575,.069,.006)
  for(const i of [-2,-1,0,1,2])box(p,alloy,x,1.18+i*.02,.574,.12-Math.abs(i)*.016,.006,.018)
 }
 box(p,black,.499,1.215,.635,.417,.202,.13,.048)
 box(p,leather,.499,1.321,.641,.429,.027,.152,.013)
 for(const x of [.37,.628])ring(p,alloy,x,1.227,.552,.065,.003)
 box(p,alloy,.499,1.224,.573,.398,.161,.027,.013)
 screen(p,'CLUSTER',.499,1.224,.557,.388,.15)
 box(p,black,0,1.19,.609,.309,.181,.086,.024)
 screen(p,'TRIP',0,1.193,.563,.261,.134)
 for(const x of [-.104,0,.104]){
  cyl(p,black,x,1.037,.588,.042,.093,'z')
  ring(p,steel,x,1.037,.542,.039,.004)
  box(p,lamp,x,1.061,.54,.004,.016,.005)
 }
 for(let i=-3;i<=3;i++)box(p,black,i*.039,.956,.57,.031,.038,.048,.005)
 bar(p,black,[.482,1.081,.644],[.482,1.111,.253],.048)
 const wheel=group(p,'STEERING_WHEEL',.482,1.111,.253)
 const face=group(wheel,'LEATHER_RIM')
 face.rotation.x=.291
 ring(face,leather,0,0,0,.178,.019,'z',80)
 for(const a of [-1.57,.11,pi-.11]){
  box(face,alloy,.119*Math.cos(a),.119*Math.sin(a),0,.139,.051,.026,.012).rotation.z=a
  box(face,black,.12*Math.cos(a),.12*Math.sin(a),-.013,.107,.039,.018,.008).rotation.z=a
 }
 for(const s of [-1,1])for(let i=0;i<3;i++)box(face,steel,s*(.094+i*.019),.014,-.022,.012,.015,.004)
 cyl(face,leather,0,0,-.009,.076,.056,'z')
 ring(face,alloy,0,0,-.038,.053,.003)
 box(p,black,0,.871,-.114,.327,.235,1.197,.054)
 box(p,leather,0,1.021,-.479,.299,.108,.472,.05)
 for(const x of [-.068,.068]){
  ring(p,alloy,x,.996,-.135,.054,.006,'y')
  cyl(p,voidM,x,.994,-.135,.052,.008)
  const stick=group(p,x>0?'TRANSFER_LEVER':'GEAR_SELECTOR',x,1,.221)
  cyl(stick,steel,0,.06,0,.015,.137)
  box(stick,leather,0,.143,0,.064,.075,.083,.028)
 }
 for(const s of [-1,1]){
  const seat=group(p,s>0?'SEAT_DRIVER':'SEAT_PASSENGER',s*.49,.92,-.23)
  box(seat,fabric,0,0,0,.564,.173,.54,.079)
  const back=group(seat,'BACKREST_'+s,0,.429,-.342)
  back.rotation.x=-.127
  box(back,fabric,0,0,0,.507,.709,.166,.078)
  for(const side of [-1,1]){
   box(back,leather,side*.214,0,.035,.112,.687,.21,.052)
   box(seat,leather,side*.231,.041,0,.104,.153,.531,.049)
   cyl(back,steel,side*.073,.393,0,.009,.136)
   bar(back,alloy,[side*.158,-.26,.084],[side*.158,.27,.084],.002)
  }
  box(back,fabric,0,.483,0,.296,.237,.166,.064)
  box(p,fabric,s*.415,1.278,-1.497,.782,.668,.202,.081)
  box(p,fabric,s*.415,1.673,-1.497,.277,.241,.167,.064)
  box(p,leather,s*.415,.963,-1.208,.783,.198,.539,.083)
 }
 const post=group(p,'MONITOR_TELESCOPE',-.232,.774,-.086)
 cyl(post,alloy,0,.238,0,.032,.491)
 for(const y of [.043,.241,.461])cyl(post,steel,0,y,0,.041,.022)
 const a=group(post,'MONITOR_SWING_1',0,.474,0)
 bar(a,trim,[0,0,0],[-.21,0,.225],.024)
 const b=group(a,'MONITOR_SWING_2',-.21,0,.225)
 cyl(b,steel,0,0,0,.036,.075)
 bar(b,trim,[0,0,0],[.14,0,.325],.024)
 cyl(b,alloy,.14,.051,.325,.023,.138)
 const mount=group(b,'MONITOR_TILT',.14,.166,.325)
 mount.rotation.order='YXZ'
 mount.rotation.y=-.827;mount.rotation.x=.215
 box(mount,black,0,0,0,.444,.29,.058,.025)
 box(mount,trim,0,0,-.031,.433,.281,.018,.009)
 screen(mount,'MAST_FEED',0,0,-.042,.385,.231)
 for(const s of [-1,1])for(const t of [-1,1])cyl(mount,steel,s*.201,t*.122,-.041,.006,.005,'z',6)
}


