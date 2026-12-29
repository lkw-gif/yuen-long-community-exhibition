import {SIZE} from './exhibits.js?v=46';
import * as T from '../vendor/three.module.min.js';
import {local as t} from './language.js';
import {makeAvatar} from './avatar.js';
import {huntSpots} from './hunt-spots.js';
import {rise} from './walkways.js';

const objects=[
 ['指南針','Compass','🧭'],['地圖','Map','🗺️'],['相機','Camera','📷'],['樹苗','Seedling','🌱'],
 ['鎖匙','Key','🔑'],['巴士','Bus','🚌'],['閃電','Lightning','⚡'],['風箏','Kite','🪁'],
 ['星星','Star','⭐'],['地球儀','Globe','🌏'],['望遠鏡','Telescope','🔭'],['四葉草','Clover','🍀'],
 ['大廈','Tower','🏢'],['畫板','Palette','🎨'],['樹葉','Leaf','🍁'],['蝴蝶','Butterfly','🦋']
];
const questions=[
 ['由廣場去藍色尖塔，邊條路最少轉彎？','Which route from the plaza to the blue spire has the fewest turns?'],
 ['企喺邊度，可以將雙尖塔框喺兩座深色大樓中間？','Where can you frame the twin spires between the dark towers?'],
 ['場館散場嗰陣，去白色圓頂嘅人應該喺邊度過馬路？','Where should crowds cross from the stadium to the dome?'],
 ['南面草地咁曬，你會喺邊度加樹蔭？','Where would you add shade on the southern lawn?'],
 ['十字路口邊個角最適合做集合點？','Which corner of the crossroads makes the best meeting spot?'],
 ['由白樓行去金色大樓，要經過邊啲用地？','What land uses do you pass between the white and gold buildings?'],
 ['上橋望向東面，見唔見到一大片綠地？','Can you spot the green space east of the bridge?'],
 ['如果你企喺中央草坪，會用邊座樓做認路標記？','Which building would help you find your way from the lawn?'],
 ['轉過彎先見到綠地，你會喺邊度加路牌？','Where would you put a sign for the park hidden around the bend?'],
 ['落雨嗰陣，邊兩座樓之間有紫色連廊遮雨？','Which buildings does the purple covered walkway link?'],
 ['條橋打斜起，幫邊度嘅街坊慳咗腳程？','Whose walk is shorter thanks to the diagonal bridge?'],
 ['西面草坪同東南面嘅 L 形綠地，邊度適合跑步？','Would you run on the west lawn or in the L-shaped park?'],
 ['退後幾步，邊個街角影到三種唔同形狀嘅樓頂？','Which corner gives you a photo of three roof shapes?'],
 ['東面三角形綠地最窄嗰端，放長櫈定種樹好？','Bench or tree at the narrow tip of the triangular park?'],
 ['試吓上兩條橋，邊條望中央棵大樹最清楚？','Which bridge gives you the clearest view of the big tree?'],
 ['沿中央綠帶行，可以去到幾多個休憩空間？','How many open spaces can you reach along the green belt?']
];
function marker(scene,text,width,colour){
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=112;
  const c=canvas.getContext('2d');
  c.fillStyle=colour;c.beginPath();c.roundRect(3,3,250,106,48);c.fill();
  c.textAlign='center';c.textBaseline='middle';c.font='bold 52px sans-serif';c.fillStyle='white';
  c.fillText(text,128,57,226);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const tag=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  tag.scale.set(width,width*.4375,1);scene.add(tag);return tag;
}

export function createHunt(viewport,state,e,schedule){
  const open=viewport.querySelector('#hunt'), find=viewport.querySelector('#find');
  const dialog=document.createElement('dialog');dialog.id='quest';
  viewport.closest('.stage').append(dialog);
  const index=(e.className.charCodeAt(1)-65)*4+e.group-1;
  const lui=(index+Math.floor(index/4))%2===0;
  const teacher=lui?t('雷 Sir','Mr Lui'):t('梁 Sir','Mr Leung');
  const [zh,en,icon]=objects[index], treasure=t(zh,en);
  const [patrol,item]=huntSpots(e,state);
  const person=makeAvatar({index:lui?3:5});
  state.scene.add(person.group,person.shadow);
  const label=marker(state.scene,teacher,2.2,'#136157');
  const token=marker(state.scene,icon+'  '+(index+1),1.55,'#874510');
  const bridge=state.bridges[0];
  const tasks=[
    {...patrol,title:t('搵'+teacher+'傾偈','Talk to '+teacher),hint:lui?t('留意戴帽、著綠衫嘅老師。','Look for a cap and green shirt.'):t('搵吓銀髮、著藍背心嘅老師。','Look for silver hair and a blue vest.')},
    {...item,title:t('尋回'+treasure,'Find the '+treasure.toLowerCase()),hint:t('搵啡色徽章 '+icon+'，行近再拾取。','Find the brown '+icon+' badge and pick it up.')},
  ];
  if(bridge)tasks.push({x:bridge.cx,z:bridge.cz,title:t('橋上觀察員','Bridge lookout'),hint:t('沿黃色梯級上天橋，行到橋中央。','Climb the yellow-edged steps to the middle of the bridge.')});
  const key='yl-hunt-1-'+e.id;
  let mask=0,clock=0,near=-1,current=state.start,tracked=-1;
  const pin=document.createElement('b');
  pin.hidden=true; pin.className='hunt-pin';
  viewport.querySelector('#street-map').append(pin);
  try{mask=Number(localStorage.getItem(key))||0}catch{}
  const done=i=>Boolean(mask&(1<<i));
  function refresh(){
    const n=tasks.filter((_,i)=>done(i)).length;
    open.hidden=false;
    open.textContent=(n===tasks.length?'✓ ':'')+t('尋寶 ','Hunt ')+n+'/'+tasks.length;
    token.visible=!done(1);
    if(tracked>=0&&done(tracked)){tracked=-1;pin.hidden=true}
  }
  function show(message){
    dialog.replaceChildren();
    const add=(parent,tag,text)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node};
    add(dialog,'button',t('繼續','Resume')).onclick=()=>dialog.close();
    const title=add(dialog,'h2',open.textContent);title.id='hunt-title';dialog.setAttribute('aria-labelledby',title.id);
    if(message)add(dialog,'p',message);
    tasks.forEach(({title,hint,x,z},i)=>{
      const row=add(dialog,'article','');
      add(row,'strong',(done(i)?'✓ ':'○ ')+title);
      if(done(i))return;
      add(row,'div',hint);
      const dx=x-current.x,dz=z-current.z;
      const k=(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8;
      const dir=t(['北','東北','東','東南','南','西南','西','西北'],['N','NE','E','SE','S','SW','W','NW'])[k];
      const track=add(row,'button',tracked===i?t('取消標記','Unpin'):t('地圖提示','Show on map'));
      track.onclick=()=>{tracked=tracked===i?-1:i;pin.hidden=tracked<0;dialog.close()};
      add(row,'small',dir+' · '+Math.round(Math.hypot(dx,dz))+' m');
    });
    if(tasks.every((_,i)=>done(i)))add(dialog,'p',t('完成！你已收集《'+e.title+'》嘅探索印章。','Complete! Stamp earned for '+e.titleEn+'.'));
    if(!dialog.open)dialog.showModal();
  }
  open.onclick=()=>show();
  dialog.onclose=()=>{viewport.focus({preventScroll:true});schedule()};
  find.onclick=()=>{
    if(near<0)return;
    const i=near;
    mask|=1<<i;
    try{localStorage.setItem(key,String(mask))}catch{}
    refresh();find.hidden=true;near=-1;
    show(i===0?teacher+t('：「終於搵到我喇！',' says: You found me! ')+t(...questions[index])+t('」',''):
      i===1?icon+t(' 搵返'+treasure+'喇！',' You found the '+treasure.toLowerCase()+'!'):t('企喺橋上，可以望清楚街道兩邊嘅規劃。','From here you can see both sides of the street.'));
    schedule();
  };
  refresh();
  return {
    step(dt,pose,onFoot){
      current=pose;
      if(dialog.open)return;
      clock+=dt;
      const a=clock*.56,p=tasks[0];
      p.x=patrol.x+1.8*Math.sin(a);
      if(tracked>=0){
        const dest=tasks[tracked];
        pin.style.left=(50+95*dest.x/SIZE.width)+'%';
        pin.style.top=(50+(100-5*SIZE.width/SIZE.depth)*dest.z/SIZE.depth)+'%';
      }
      person.pose(p.x,p.z,Math.cos(a)>0?Math.PI/2:-Math.PI/2,.31,clock*5,dt>0);
      label.position.set(p.x,2.7,p.z);
      token.position.set(item.x,1.28+.12*Math.sin(clock*2),item.z);
      const i=onFoot?tasks.findIndex((o,j)=>!done(j)&&Math.abs((pose.lift||0)-(j===2?rise:0))<.2&&Math.hypot(pose.x-o.x,pose.z-o.z)<(j===2?2:3.6)):-1;
      if(i!==near){
        near=i;find.hidden=i<0;
        if(i>=0)find.textContent=[t('同'+teacher+'傾偈','Talk to '+teacher),t('拾取','Collect')+' '+icon,t('橋上打卡','Check in')][i];
      }
    },
    close(){for(const sprite of [label,token]){sprite.material.map.dispose();sprite.material.dispose()}pin.remove();dialog.remove();open.onclick=find.onclick=null;open.hidden=find.hidden=true}
  };
}
