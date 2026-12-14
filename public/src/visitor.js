import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const { clamp, lerp, damp } = THREE.MathUtils;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

// Bake rigid details together so a sleeve or a backpack only takes one draw call.
export function buildParts(lightweight = false) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
  const parts = new Map();
  function add(parent, geometry, tint, x,y,z, rx,ry,rz) {
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    if (!parts.has(parent)) parts.set(parent, { position: [], normal: [], color: [] });
    const out = parts.get(parent);
    const {r,g,b} = new THREE.Color(tint);
    out.position.push(...geometry.attributes.position.array);
    out.normal.push(...geometry.attributes.normal.array);
    for (let i=0; i<geometry.attributes.position.count; i++) out.color.push(r,g,b);
    geometry.dispose();
  }
  function box(parent, tint, x,y,z, w,h,d, bevel=.02, rx=0,ry=0,rz=0) {
    const shape = lightweight && bevel < .035 ? new THREE.BoxGeometry(w,h,d).toNonIndexed()
      : new RoundedBoxGeometry(w,h,d,!lightweight && bevel>.055 ? 3 : 1,bevel);
    add(parent,shape,tint,x,y,z,rx,ry,rz);
  }
  function oval(parent, tint, x,y,z, w,h,d, rz=0, taper=0) {
    const geo = new THREE.SphereGeometry(1,lightweight ? 7 : 12,lightweight ? 5 : 8).toNonIndexed();
    const p = geo.attributes.position;
    for (let i=0; i<p.count; i++) {
      const t = p.getY(i);
      p.setXYZ(i,p.getX(i)*(1-taper*t)+taper*t*t,t,p.getZ(i)*(1-taper*t));
    }
    geo.scale(w,h,d);
    geo.computeVertexNormals();
    add(parent,geo,tint,x,y,z,0,0,rz);
  }
  function finish() {
    for (const [joint,data] of parts) {
      const geo = new THREE.BufferGeometry();
      for (const [key,array] of Object.entries(data)) geo.setAttribute(key,new THREE.Float32BufferAttribute(array,3));
      joint.add(new THREE.Mesh(geo,material));
    }
    parts.clear();
  }
  return { box, oval, finish };
}

function joint(parent,x,y,z=0) {
  const pivot = new THREE.Group();
  pivot.position.set(x,y,z);
  parent.add(pivot);
  return pivot;
}

export const durations = {wave:3, dance:8};

export function makeVisitor(style = {}, lightweight = false) {
  const group = new THREE.Group();
  group.name = 'Visitor';
  const {box,oval,finish} = buildParts(lightweight);
  const skin = ['#edaf76','#f5cfa6','#b37953','#804e39'][style.skin ?? 0];
  const teal = ['#167974','#3366bb','#c3444a','#8951ae'][style.coat ?? 0];
  const rib = new THREE.Color(teal).multiplyScalar(.52);
  const pants='#26334a', cuff='#354761';
  const leather = ['#ae5f30','#274367','#437c54','#ad496d'][style.pack ?? 0];
  const trim = new THREE.Color(leather).multiplyScalar(.52);
  const flap = new THREE.Color(leather).lerp(new THREE.Color('#ffedd0'),.18);
  const gold='#ffb437', cream='#fff7df';
  const hips = joint(group,0,.86);
  const torso = joint(hips,0,.015);
  const head = joint(torso,0,.704,-.012);
  head.scale.set(1.13,1.08,1.12);
  const eyes = joint(head,0,-.015,-.224);
  const bag = joint(torso,0,.245,.215);

  box(hips,pants,0,0,0,.435,.19,.268,.065);
  box(torso,teal,0,.235,0,.492,.514,.314,.08);
  box(torso,rib,0,.012,0,.483,.063,.299,.025);
  box(torso,rib,0,.415,.058,.534,.179,.411,.079);
  box(torso,teal,0,.435,.06,.53,.136,.434,.066);
  box(torso,cream,0,.422,-.145,.119,.082,.03,.01);
  box(torso,'#a7d4c9',0,.21,-.16,.009,.39,.01,.003);
  box(torso,gold,-.136,.275,-.163,.061,.061,.018,.009);
  for (const s of [-1,1]) {
    box(torso,leather,s*.19,.301,-.131,.051,.388,.062,.022,0,0,-s*.11);
    box(torso,leather,s*.194,.459,.002,.058,.076,.35,.027);
    box(torso,cream,s*.061,.355,-.177,.012,.159,.014,.005,0,0,s*.1);
    oval(torso,cream,s*.069,.274,-.177,.014,.016,.014);
  }
  box(bag,trim,0,.023,0,.405,.402,.165,.05);
  box(bag,leather,0,.008,.044,.407,.391,.161,.05);
  box(bag,flap,0,.128,.116,.405,.136,.056,.026);
  box(bag,trim,0,.058,.139,.061,.1,.022,.008);
  box(bag,gold,0,.044,.154,.046,.032,.015,.004);
  box(bag,flap,0,-.082,.135,.325,.144,.069,.024);
  box(bag,trim,0,-.052,.171,.284,.012,.008,.003);
  box(bag,gold,-.11,-.078,.18,.022,.062,.011,.004);
  for (const s of [-1,1]) box(bag,trim,s*.059,.239,0,.027,.071,.038);
  box(bag,trim,0,.272,0,.145,.03,.038);

  box(head,skin,0,0,0,.493,.45,.452,.097);
  box(head,'#432a25',0,.124,.061,.536,.298,.427,.108);
  box(head,'#39231f',0,.019,.177,.476,.289,.17,.065);
  for (const s of [-1,1]) {
    oval(head,skin,s*.241,-.032,.008,.039,.055,.042);
    oval(eyes,'#211b22',s*.096,0,0,.025,.046,.012);
    oval(eyes,'#fffdf2',s*.095,.018,-.011,.006,.009,.004);
    oval(head,'#492c24',s*.102,.065,-.224,.047,.012,.009,-s*.11);
    oval(head,'#4d3027',s*.234,.085,-.087,.046,.128,.102,s*.22);
  }
  for (const [x,y,z,r,shade] of [
    [-.182,.079,.203,2.65,'#4c3027'],[-.069,.06,.219,2.9,'#4f3329'],
    [.052,.055,.216,2.62,'#492c24'],[.172,.086,.199,3.47,'#58362a'],
    [-.16,.185,.16,1.93,'#57392f'],[-.04,.19,.188,1.12,'#624033'],
    [.085,.182,.18,.77,'#5a392b'],[.18,.184,.13,-.87,'#634034'],
  ]) oval(head,shade,x,y,z,.081,.157,.085,r,.28);
  for (let i=-6; i<=6; i++) oval(head,'#542924',i*.009,-.111+i*i*.00053,-.225,.006,.005,.005);
  // Swept locks overlap the cap and taper outwards at the crown.
  for (const [x,y,z,r,shade] of [
    [-.207,.191,.038,1.07,'#54362e'],[.214,.18,.014,-.98,'#4a2f28'],
    [-.08,.249,.04,.69,'#664134'],[.085,.25,.042,-.28,'#59372e'],
    [-.16,.188,-.155,.91,'#58352b'],[.16,.191,-.144,-.74,'#624030'],
    [-.027,.226,-.18,-1.01,'#744937'],[.037,.169,-.192,-.67,'#593429'],
  ]) oval(head,shade,x,y,z,.083,.17,.091,r,.44);

  const limbs = [-1,1].map(s => {
    const arm = joint(torso,s*.301,.366);
    const elbow = joint(arm,0,-.242);
    box(arm,teal,0,-.099,0,.184,.307,.21,.059);
    box(elbow,teal,0,-.084,0,.17,.244,.196,.046);
    box(elbow,rib,0,-.182,0,.179,.069,.201,.024);
    box(elbow,skin,0,-.275,-.009,.157,.163,.171,.043);
    oval(elbow,skin,-s*.061,-.256,-.068,.033,.049,.037);
    const hip = joint(hips,s*.115,0);
    const knee = joint(hip,0,-.39);
    const foot = joint(knee,0,-.39);
    box(hip,pants,0,-.189,0,.207,.452,.242,.044);
    box(knee,pants,0,-.154,0,.199,.408,.228,.042);
    box(knee,cuff,0,-.318,0,.218,.094,.248,.022);
    box(foot,cream,0,-.01,-.054,.223,.147,.337,.052);
    box(foot,rib,0,-.084,-.054,.23,.047,.343,.019);
    for (const z of [-.134,-.094]) box(foot,'#d3d9cf',0,.061,z,.13,.014,.017,.006);
    return {arm,elbow,hip,knee,foot};
  });
  finish();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1,24),
    new THREE.MeshBasicMaterial({color:'#1b2334',transparent:true,opacity:.21,depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.scale.set(.43,.315,1);
  let facing, stride=0, tilt=0, sit=0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pose({x,z,yaw,floor,dt,phase,walking,atTable,seated,look=0,time,action,age=0}) {
    const snap = reduced || facing === undefined;
    const turn = angle(yaw - (facing ?? yaw));
    facing = snap ? yaw : facing + turn*(1-Math.exp(-dt*10));
    stride = damp(stride, walking ? 1 : 0, 16, dt);
    tilt = damp(tilt, atTable && !walking ? 1 : 0, 6, dt);
    sit = snap ? Number(seated) : damp(sit,Number(seated),8,dt);
    const idle = reduced ? 0 : 1-stride;
    const wave = Math.sin(phase)*stride;
    const breath = Math.sin(time*2.4)*idle;
    group.position.set(x,floor,z);
    group.rotation.y = -facing;
    shadow.position.set(x,floor+.018,z);
    hips.position.y = lerp(.863 + .023 * stride * Math.cos(phase*2),.647,sit);
    torso.position.y = .015 + breath*.006;
    torso.rotation.set(-.06*stride-.09*sit-.085*tilt-.18*Math.sin(sit*Math.PI),wave*.12,-wave*.038);
    const glance = Math.sin(time*.87)*Math.max(0,Math.sin(time*.71))*.3*idle;
    head.rotation.set(.14*sit-.33*tilt+.022*breath, -clamp(turn*.68+look*.5+glance,-.83,.83)-wave*.06, wave*.023);
    eyes.scale.y = reduced ? 1 : clamp(Math.abs(time%3.83-1.93)*13,.05,1);
    bag.rotation.x = .032*wave;
    bag.position.y = .245 + stride*.012*Math.sin(2*phase);
    const mix = action ? clamp(Math.min(age, durations[action]-age)*5,0,1) : 0;
    const rhythm = reduced ? .8 : age*Math.PI*2;
    const dance = action === 'dance' ? mix : 0;
    const hello = action === 'wave' ? mix : 0;
    const sway = dance*Math.sin(rhythm);
    hips.position.y -= dance*(.04+.035*Math.cos(2*rhythm));
    torso.rotation.z += .19*sway - hello*.08;
    torso.rotation.y += .31*sway;
    head.rotation.z -= .11*sway;
    head.rotation.x += dance*.12*Math.cos(rhythm*2);
    limbs.forEach(({arm,elbow,hip,knee,foot},i) => {
      const side = i ? 1 : -1;
      const beat = phase + i*Math.PI;
      const reach = lerp(.254*Math.sin(beat)*stride,.39,sit);
      const lift = dance*.12*Math.max(0,side*Math.sin(rhythm)) + .115*Math.max(0,Math.cos(beat))*stride*(1-sit);
      const drop = hips.position.y-.108-lift;
      const bend = Math.acos(clamp(Math.hypot(reach,drop)/.78,0,1));
      hip.rotation.x = Math.atan2(reach,drop)+bend;
      knee.rotation.x = -2*bend;
      foot.rotation.x = -hip.rotation.x-knee.rotation.x;
      arm.rotation.set(lerp(-.68*Math.sin(beat)*stride,.39,sit),0,side*(.15-.32*sit+.015*breath));
      elbow.rotation.set(.18+.32*stride+.38*sit,0,0);
      if (i && hello) {
        arm.rotation.z += 1.94*hello;
        elbow.rotation.z = hello*(.78 + .48*Math.sin(2*rhythm));
      }
      if (dance) {
        arm.rotation.z += side*(1.12*dance + .85*side*sway);
        arm.rotation.x += .55*dance*Math.cos(rhythm);
        elbow.rotation.x += .72*dance;
        elbow.rotation.z = side*dance*.34;
      }
    });
  }
  return { group, shadow, pose };
}
