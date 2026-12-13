import * as THREE from '../vendor/three.module.min.js';
import { buildParts } from './visitor.js';

// Hair style, hair colour, complexion, outfit, top, trousers, accent, height.
const styles = [
  ['swept','#45251d','#f4b580','hoodie','#bb414b','#233652','#ffbe58',.94],
  ['bun','#211d26','#d99260','cardigan','#486caf','#28354a','#f8cf84',.98],
  ['curls','#39231e','#955d41','stripes','#eca635','#304e62','#fff4dc',.88],
  ['cap','#27222a','#eab17a','sport','#287267','#273348','#f9e9ba',1],
  ['bob','#76382e','#f2bb93','scarf','#854a86','#353048','#ff9967',.92],
  ['silver','#a09e9e','#d69a72','vest','#326081','#65493a','#ece3cd',.96],
];
export const residentsCount = styles.length;

export function makeAvatar({ index }) {
  const [style,hair,skin,outfit,top,pants,accent,height] = styles[index];
  const group = new THREE.Group();
  group.name = 'Resident ' + style;
  group.scale.setScalar(height);
  const {box,oval,finish} = buildParts(true);
  function joint(parent,x,y) {
    const pivot = new THREE.Group();
    pivot.position.set(x,y,0);
    parent.add(pivot);
    return pivot;
  }
  const hips = joint(group,0,.86);
  const torso = joint(hips,0,0);
  const head = joint(torso,0,.715);
  const ink='#291e24', white='#fff9ee';
  box(head,skin,0,0,0,.54,.48,.49,.095);
  box(head,hair,0,.166,.026,.578,.222,.485,.086);
  box(head,hair,0,.05,.182,.54,.31,.174,.07);
  for (const s of [-1,1]) {
    oval(head,skin,s*.265,-.035,0,.037,.058,.044);
    oval(head,ink,s*.103,-.019,-.246,.024,index===2 ? .032 : .044,.011);
    oval(head,white,s*.099,-.004,-.256,.007,.009,.004);
    oval(head,hair,s*.105,.064,-.245,.047,.011,.008,s*(index%3-1)*.14);
    if (style==='silver'||style==='bun') {
      for (const t of [-1,1]) {
        box(head,ink,s*.1,-.017+t*.064,-.263,.165,.014,.014);
        box(head,ink,s*.1+t*.076,-.017,-.263,.014,.13,.014);
      }
    }
    if (style==='bob'||style==='curls') oval(head,'#d77361',s*.157,-.084,-.245,.034,.014,.006);
    if (style==='bob'||style==='bun') box(head,hair,s*.259,.005,.013,.086,style==='bob' ? .454:.268,.358,.04);
  }
  if (style==='silver'||style==='bun') box(head,ink,0,-.01,-.264,.043,.014,.012);
  if (style==='curls') oval(head,ink,0,-.115,-.245,.058,.033,.008);
  else for(let i=-2;i<=2;i++) box(head,ink,i*.025,-.136+i*i*(index===5 ? .002 : .005),-.246,.028,.012,.008,.002,0,0,i*(index===5 ? .16 : .37));
  if (style==='cap') {
    box(head,top,0,.208,0,.604,.208,.553,.095);
    box(head,top,0,.124,-.293,.53,.04,.209);
    box(head,accent,0,.205,-.278,.092,.069,.009);
  } else if (style==='curls') {
    for(let i=0;i<10;i++) oval(head,hair,.235*Math.sin(.628*i),.193+.028*(i%2),.206*Math.cos(.628*i),.112,.125,.108);
  } else {
    if (style==='bun') oval(head,hair,0,.304,.144,.174,.153,.157);
    if (style==='bob') box(head,hair,0,-.02,.184,.588,.47,.2,.07);
    for(let i=-2;i<=2;i++) oval(head,hair,i*.099,.192+.014*Math.sin(i*2),-.183,
      .082,style==='swept'?.157:.104,.09,style==='bob' ? .09:style==='silver'?-.87:.67,.43);
  }

  box(torso,pants,0,-.012,0,.42,.16,.268,.053);
  box(torso,top,0,.245,0,.49,.509,.313,.062);
  if (outfit==='hoodie') {
    box(torso,top,0,.416,.103,.542,.176,.351,.073);
    for (const s of [-1,1]) box(torso,white,s*.05,.376,-.164,.013,.157,.015);
    box(torso,accent,0,.263,.226,.396,.39,.187,.045);
    box(torso,'#a86031',0,.201,.321,.304,.135,.045);
    for (const s of [-1,1]) box(torso,accent,s*.176,.324,-.146,.045,.325,.04);
  } else if (outfit==='scarf') {
    box(torso,accent,.099,.305,-.174,.102,.326,.051);
    box(torso,accent,0,.449,0,.534,.116,.408,.045);
  } else if (outfit==='stripes') {
    for (const y of [.14,.24,.34]) box(torso,accent,0,y,0,.493,.042,.32);
  } else if (outfit==='sport') {
    box(torso,accent,0,.238,-.157,.018,.47,.01);
    box(torso,accent,-.127,.325,-.158,.077,.055,.014);
  } else {
    box(torso,white,0,.347,-.155,.185,.294,.017);
    for (let i=0;i<3;i++) oval(torso,accent,0,.056+i*.057,-.159,.014,.014,.009);
  }
  const limbs = [];
  for (const s of [-1,1]) {
    const arm=joint(torso,s*.291,.426);
    const sleeve=outfit==='vest'?accent:top;
    box(arm,sleeve,0,-.157,0,.162,.445,.21,.05);
    box(arm,accent,0,-.363,0,.164,.047,.21);
    box(arm,skin,0,-.439,-.014,.146,.144,.166,.04);
    const leg=joint(hips,s*.109,0);
    box(leg,pants,0,-.2,0,.207,.418,.224,.04);
    const knee=joint(leg,0,-.39);
    box(knee,pants,0,-.18,0,.192,.384,.209,.04);
    box(knee,white,0,-.381,-.042,.207,.154,.319,.045);
    box(knee,top,0,-.451,-.042,.21,.04,.322);
    limbs.push({s,arm,leg,knee});
  }
  finish();
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.354,14),new THREE.MeshBasicMaterial({
    color:'#26362e',transparent:true,opacity:.19,depthWrite:false,
  }));
  shadow.rotation.x=-Math.PI/2;
  return {group,shadow,pose(x,z,yaw,floor,phase,moving) {
    group.position.set(x,floor,z);
    group.rotation.y=-yaw;
    shadow.position.set(x,floor+.019,z);
    const swing=moving?Math.sin(phase):0;
    hips.position.y=.861-.036*swing*swing;
    torso.rotation.y=.095*swing;
    head.rotation.y=-.07*swing+.13*Math.sin(phase*.23);
    for (const {s,arm,leg,knee} of limbs) {
      const bend=moving ? .56*Math.max(0,s*Math.cos(phase)):0;
      leg.rotation.x=s*.31*swing+bend*.5;
      knee.rotation.x=-bend;
      arm.rotation.set(.075-s*.36*swing,0,s*.098);
    }
  }};
}
