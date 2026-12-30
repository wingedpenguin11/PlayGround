(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 1280, H = 720, GROUND = 595;
  const $ = (id) => document.getElementById(id);
  const menu = $('menuScreen'), hud = $('battleHud'), overlay = $('fightOverlay');
  const keys = new Set();
  const colors = {
    gojo: {name:'SATORU GOJO', short:'GOJO', suit:'#e8e6df', trim:'#7692ad', skin:'#e5b9a2', hair:'#eef0ee', aura:'#73e5dc', accent:'#e95955'},
    yuji: {name:'YUJI ITADORI', short:'ITADORI', suit:'#a83236', trim:'#292837', skin:'#dba68b', hair:'#a1443f', aura:'#f15a4f', accent:'#f3d16b'},
    megumi: {name:'MEGUMI FUSHIGURO', short:'MEGUMI', suit:'#293b52', trim:'#7596ab', skin:'#e4b9a2', hair:'#111821', aura:'#73a2e6', accent:'#a3d2ee'},
    nobara: {name:'NOBARA KUGISAKI', short:'NOBARA', suit:'#a44d34', trim:'#262b32', skin:'#ebbea6', hair:'#c66d3d', aura:'#f0a45c', accent:'#f0a45c'}
  };
  const abilityNames = {gojo:'INFINITY BREAK',yuji:'BLACK FLASH',megumi:'DIVINE DOG',nobara:'RESONANCE'};
  const state = {screen:'menu', mode:'cpu', difficulty:'rookie', fighters:[], time:60, frame:0, shake:0, flash:0, particles:[], over:false, muted:false, last:0, countdown:0};
  let selection = ['gojo','yuji'];
  function fighter(id, side, player) {
    return {id, side, player, x:side===1?390:890, y:GROUND, vx:0, vy:0, health:100, energy:25, facing:side===1?1:-1, grounded:true, attack:0, attackType:'hit', special:0, cooldown:0, hitstun:0, guard:0, anim:0, move:0, hitFlash:0, aiWait:0, jumpHold:false};
  }
  function resizeCanvas(){ /* Fixed 16:9 logical stage scales with its frame. */ }
  function roundedRect(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
  function drawBackground(t) {
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#101827');sky.addColorStop(.55,'#202c3c');sky.addColorStop(1,'#34313b');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // Moon and distant skyline
    ctx.fillStyle='#f1e6d5';ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(956,145,57,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    ctx.fillStyle='#344352';ctx.beginPath();ctx.moveTo(0,320);for(let x=0;x<=W;x+=85)ctx.lineTo(x,300+Math.sin(x*.013)*36);ctx.lineTo(W,560);ctx.lineTo(0,560);ctx.fill();
    for(let i=0;i<17;i++){const x=i*83-15, h=100+(i*73%180), y=520-h;ctx.fillStyle=i%2?'#192432':'#202b37';ctx.fillRect(x,y,68,h+55);ctx.fillStyle='#a9b7b8';ctx.globalAlpha=.2;for(let wx=x+9;wx<x+61;wx+=16)for(let wy=y+17;wy<520;wy+=24)if(((wx+wy+i*7)%5)>1)ctx.fillRect(wx,wy,5,9);ctx.globalAlpha=1;}
    // Tokyo signage and rain streaks
    neonSign(96,330,100,35,'呪術高専','#e45253',t);neonSign(1030,285,135,40,'CURSED','#77ded5',t);
    ctx.fillStyle='#131820';ctx.beginPath();ctx.moveTo(0,482);ctx.lineTo(190,438);ctx.lineTo(374,470);ctx.lineTo(520,430);ctx.lineTo(700,468);ctx.lineTo(880,430);ctx.lineTo(1070,470);ctx.lineTo(1280,430);ctx.lineTo(1280,640);ctx.lineTo(0,640);ctx.fill();
    // Wet ground
    const ground=ctx.createLinearGradient(0,520,0,720);ground.addColorStop(0,'#242631');ground.addColorStop(.45,'#171a24');ground.addColorStop(1,'#101219');ctx.fillStyle=ground;ctx.fillRect(0,520,W,200);
    ctx.fillStyle='#dd5350';ctx.globalAlpha=.12;ctx.fillRect(0,GROUND+2,W,2);ctx.globalAlpha=1;
    for(let i=0;i<48;i++){let x=(i*137+(t*.04*(i%4+1)))%W,y=(i*83+t*.15)%590;ctx.strokeStyle=i%3===0?'#a9d4dc33':'#ffffff19';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+12+(i%9));ctx.stroke();}
    // Reflections and stage markings
    ctx.globalAlpha=.12;for(let i=0;i<16;i++){ctx.fillStyle=i%2?'#77e2d8':'#f35650';ctx.fillRect(80+i*75,GROUND+20+(i%3)*18,35+(i%4)*8,2)}ctx.globalAlpha=1;
    ctx.strokeStyle='#ffffff12';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,GROUND);ctx.lineTo(W,GROUND);ctx.stroke();
  }
  function neonSign(x,y,w,h,text,color,t){ctx.save();ctx.shadowColor=color;ctx.shadowBlur=12+Math.sin(t*.003)*4;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);ctx.fillStyle=color;ctx.font='700 16px "Barlow Condensed"';ctx.textAlign='center';ctx.fillText(text,x+w/2,y+h/2+6);ctx.restore()}
  function drawFighter(f,t) {
    const c=colors[f.id], x=f.x, foot=f.y, air=GROUND-foot, moving=Math.abs(f.vx)>1, bob=Math.sin(t*.012+f.side)*1.7+(moving?Math.sin(t*.03)*2:0), facing=f.facing;
    const hurt=f.hitFlash>0, attack=f.attack>0, stride=moving?Math.sin(t*.025)*10:0, reach=attack?30:0;
    ctx.save();ctx.globalAlpha=.42;ctx.fillStyle='#05070b';ctx.beginPath();ctx.ellipse(x,GROUND+2,38+Math.max(0,air)*.06,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(x,foot-air);ctx.scale(facing,1);
    if(f.special>0){ctx.globalAlpha=.14+Math.sin(t*.04)*.07;ctx.fillStyle=c.aura;ctx.beginPath();ctx.ellipse(0,-91,38,111,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    const ink='#11131a', skin=hurt?'#fff':c.skin;
    ctx.lineCap='round';ctx.lineJoin='round';
    // Legs, with inked seams, shaped trousers, cuffs and shoes.
    ctx.strokeStyle=ink;ctx.lineWidth=21;ctx.beginPath();ctx.moveTo(-9,-49+bob);ctx.lineTo(-16-stride*.45,-26);ctx.lineTo(-22-stride,-7);ctx.moveTo(10,-49+bob);ctx.lineTo(16+stride*.45,-26);ctx.lineTo(23+stride,-7);ctx.stroke();
    ctx.strokeStyle=hurt?'#fff':c.suit;ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(-9,-49+bob);ctx.lineTo(-16-stride*.45,-27);ctx.lineTo(-22-stride,-9);ctx.moveTo(10,-49+bob);ctx.lineTo(16+stride*.45,-27);ctx.lineTo(23+stride,-9);ctx.stroke();
    ctx.strokeStyle=c.trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-15-stride*.45,-24);ctx.lineTo(-21-stride,-11);ctx.moveTo(15+stride*.45,-24);ctx.lineTo(22+stride,-11);ctx.stroke();
    roundedRect(-37-stride,-8,32,10,4,'#171a21','#090b10');roundedRect(14+stride,-8,34,10,4,'#171a21','#090b10');
    ctx.strokeStyle='#89909a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-32-stride,-3);ctx.lineTo(-14-stride,-3);ctx.moveTo(19+stride,-3);ctx.lineTo(39+stride,-3);ctx.stroke();
    // Coat silhouette and tailored torso.
    ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(-25,-119+bob);ctx.quadraticCurveTo(-18,-126+bob,0,-123+bob);ctx.quadraticCurveTo(18,-126+bob,25,-118+bob);ctx.lineTo(31,-51);ctx.quadraticCurveTo(0,-43,-31,-51);ctx.closePath();ctx.fill();
    ctx.fillStyle=hurt?'#fff':c.suit;ctx.beginPath();ctx.moveTo(-21,-117+bob);ctx.quadraticCurveTo(-13,-121+bob,0,-120+bob);ctx.quadraticCurveTo(14,-122+bob,21,-116+bob);ctx.lineTo(24,-53);ctx.quadraticCurveTo(0,-48,-25,-53);ctx.closePath();ctx.fill();
    // Character-specific uniform details.
    if(f.id==='nobara'){
      ctx.fillStyle=hurt?'#fff':c.trim;ctx.beginPath();ctx.moveTo(-20,-68);ctx.lineTo(22,-68);ctx.lineTo(31,-45);ctx.lineTo(39,-17);ctx.lineTo(-38,-17);ctx.lineTo(-29,-45);ctx.closePath();ctx.fill();
      ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-29,-39);ctx.lineTo(31,-39);ctx.moveTo(-34,-27);ctx.lineTo(35,-27);ctx.stroke();
      ctx.fillStyle='#252832';ctx.fillRect(-5,-58,10,5);ctx.fillStyle='#d9bd73';ctx.fillRect(-4,-57,8,3);
    } else if(f.id==='gojo'){
      ctx.fillStyle=hurt?'#fff':'#101720';ctx.beginPath();ctx.moveTo(-19,-115+bob);ctx.lineTo(-12,-126+bob);ctx.lineTo(0,-114+bob);ctx.lineTo(12,-126+bob);ctx.lineTo(20,-115+bob);ctx.lineTo(25,-53);ctx.lineTo(-25,-53);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#728092';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-14,-92);ctx.lineTo(-7,-83);ctx.lineTo(-14,-61);ctx.moveTo(13,-91);ctx.lineTo(7,-81);ctx.lineTo(15,-60);ctx.stroke();
      ctx.fillStyle='#d4e2ef';ctx.fillRect(-4,-119+bob,8,8);
    } else {
      ctx.fillStyle=hurt?'#fff':c.trim;ctx.beginPath();ctx.moveTo(-15,-117+bob);ctx.lineTo(-7,-108+bob);ctx.lineTo(0,-115+bob);ctx.lineTo(8,-107+bob);ctx.lineTo(17,-117+bob);ctx.lineTo(20,-53);ctx.lineTo(-22,-53);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#10131a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-105+bob);ctx.lineTo(0,-57);ctx.stroke();
      for(let i=0;i<3;i++){ctx.fillStyle='#d7c58a';ctx.beginPath();ctx.arc(0,-96+i*14,1.4,0,Math.PI*2);ctx.fill();}
      if(f.id==='yuji'){ctx.fillStyle=hurt?'#fff':'#b6373c';ctx.beginPath();ctx.moveTo(-18,-117+bob);ctx.lineTo(-13,-129+bob);ctx.lineTo(0,-118+bob);ctx.lineTo(13,-129+bob);ctx.lineTo(18,-115+bob);ctx.lineTo(16,-100+bob);ctx.lineTo(-16,-100+bob);ctx.closePath();ctx.fill();}
    }
    // Collar, neck, ears and sculpted face.
    ctx.fillStyle=skin;ctx.fillRect(-6,-132+bob,13,16);
    ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(-16,-145+bob,4,6,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(15,-145+bob,4,6,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(-15,-158+bob);ctx.quadraticCurveTo(-12,-169+bob,1,-168+bob);ctx.quadraticCurveTo(16,-166+bob,17,-151+bob);ctx.lineTo(15,-139+bob);ctx.quadraticCurveTo(12,-127+bob,2,-126+bob);ctx.quadraticCurveTo(-12,-128+bob,-16,-140+bob);ctx.closePath();ctx.fill();
    ctx.fillStyle=skin;ctx.beginPath();ctx.moveTo(-12,-158+bob);ctx.quadraticCurveTo(-8,-164+bob,2,-163+bob);ctx.quadraticCurveTo(12,-162+bob,13,-151+bob);ctx.lineTo(12,-141+bob);ctx.quadraticCurveTo(9,-131+bob,1,-131+bob);ctx.quadraticCurveTo(-10,-132+bob,-13,-142+bob);ctx.closePath();ctx.fill();
    // Distinctive anime hair silhouettes, individually inked and highlighted.
    ctx.fillStyle=ink;ctx.beginPath();
    if(f.id==='gojo'){ctx.moveTo(-15,-153+bob);ctx.lineTo(-25,-171+bob);ctx.lineTo(-11,-166+bob);ctx.lineTo(-13,-185+bob);ctx.lineTo(0,-169+bob);ctx.lineTo(8,-188+bob);ctx.lineTo(13,-168+bob);ctx.lineTo(26,-179+bob);ctx.lineTo(18,-158+bob);ctx.lineTo(13,-151+bob);}
    else if(f.id==='megumi'){ctx.moveTo(-16,-151+bob);ctx.lineTo(-26,-169+bob);ctx.lineTo(-13,-163+bob);ctx.lineTo(-17,-185+bob);ctx.lineTo(-2,-169+bob);ctx.lineTo(2,-190+bob);ctx.lineTo(9,-168+bob);ctx.lineTo(23,-181+bob);ctx.lineTo(16,-160+bob);ctx.lineTo(24,-168+bob);ctx.lineTo(16,-146+bob);}
    else if(f.id==='yuji'){ctx.moveTo(-15,-151+bob);ctx.lineTo(-23,-168+bob);ctx.lineTo(-9,-163+bob);ctx.lineTo(-8,-179+bob);ctx.lineTo(2,-165+bob);ctx.lineTo(11,-177+bob);ctx.lineTo(14,-160+bob);ctx.lineTo(23,-164+bob);ctx.lineTo(16,-148+bob);}
    else {ctx.moveTo(-16,-151+bob);ctx.quadraticCurveTo(-20,-169+bob,-5,-170+bob);ctx.quadraticCurveTo(12,-173+bob,18,-158+bob);ctx.lineTo(20,-135+bob);ctx.lineTo(10,-140+bob);ctx.lineTo(7,-158+bob);ctx.lineTo(1,-145+bob);ctx.lineTo(-4,-160+bob);ctx.lineTo(-12,-145+bob);ctx.lineTo(-18,-138+bob);}
    ctx.closePath();ctx.fill();ctx.fillStyle=hurt?'#fff':c.hair;ctx.beginPath();
    if(f.id==='nobara'){ctx.moveTo(-14,-153+bob);ctx.quadraticCurveTo(-16,-166+bob,-4,-166+bob);ctx.quadraticCurveTo(11,-168+bob,15,-156+bob);ctx.lineTo(10,-145+bob);ctx.lineTo(4,-159+bob);ctx.lineTo(-2,-147+bob);ctx.lineTo(-7,-159+bob);ctx.lineTo(-13,-146+bob);}
    else {ctx.moveTo(-13,-155+bob);ctx.lineTo(-21,-169+bob);ctx.lineTo(-10,-165+bob);ctx.lineTo(-8,-178+bob);ctx.lineTo(1,-165+bob);ctx.lineTo(10,-176+bob);ctx.lineTo(13,-158+bob);ctx.lineTo(20,-162+bob);ctx.lineTo(14,-150+bob);}
    ctx.closePath();ctx.fill();
    ctx.strokeStyle=f.id==='gojo'?'#fff':'#f2d2b4';ctx.globalAlpha=.7;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-8,-164+bob);ctx.lineTo(-5,-171+bob);ctx.moveTo(5,-163+bob);ctx.lineTo(11,-169+bob);ctx.stroke();ctx.globalAlpha=1;
    // Face, blindfold and expressive eyes (except Gojo's covered eyes).
    if(f.id==='gojo'){ctx.fillStyle='#10141b';ctx.beginPath();ctx.moveTo(-15,-151+bob);ctx.lineTo(15,-152+bob);ctx.lineTo(16,-143+bob);ctx.lineTo(-14,-141+bob);ctx.closePath();ctx.fill();ctx.strokeStyle='#6a7280';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-11,-149+bob);ctx.lineTo(11,-150+bob);ctx.stroke();}
    else {ctx.strokeStyle='#492b2b';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(1,-150+bob);ctx.lineTo(10,-151+bob);ctx.stroke();ctx.fillStyle='#211c22';ctx.beginPath();ctx.ellipse(6,-147+bob,2.4,1.5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(6,-148+bob,1,1);ctx.strokeStyle='#a76561';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(4,-137+bob);ctx.lineTo(9,-136+bob);ctx.stroke();}
    ctx.strokeStyle='#6d443c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(13,-144+bob);ctx.lineTo(17,-142+bob);ctx.stroke();
    // Sleeves and articulated hands, inked over the torso.
    ctx.strokeStyle=ink;ctx.lineWidth=20;ctx.beginPath();ctx.moveTo(-18,-111+bob);ctx.lineTo(-30,-89+bob);ctx.lineTo(-23,-72+bob);ctx.moveTo(18,-111+bob);ctx.lineTo(29+reach,-92+bob);ctx.lineTo(40+reach,-84+bob);ctx.stroke();
    ctx.strokeStyle=hurt?'#fff':c.suit;ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(-18,-111+bob);ctx.lineTo(-30,-90+bob);ctx.lineTo(-23,-74+bob);ctx.moveTo(18,-111+bob);ctx.lineTo(29+reach,-93+bob);ctx.stroke();
    ctx.strokeStyle=c.trim;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-25,-82+bob);ctx.lineTo(-19,-77+bob);ctx.moveTo(26+reach,-99+bob);ctx.lineTo(35+reach,-94+bob);ctx.stroke();
    ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(-23,-68+bob,8,9,-.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(41+reach,-82+bob,9,8,-.2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#a96e5c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-27,-68+bob);ctx.lineTo(-21,-64+bob);ctx.moveTo(38+reach,-84+bob);ctx.lineTo(43+reach,-80+bob);ctx.stroke();
    if(f.id==='nobara'){ctx.strokeStyle='#7b5738';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-24,-69+bob);ctx.lineTo(-31,-39+bob);ctx.stroke();ctx.fillStyle='#b9a88e';ctx.fillRect(-36,-43+bob,11,5);ctx.strokeStyle='#24242a';ctx.lineWidth=1;ctx.strokeRect(-36,-43+bob,11,5);for(let i=0;i<3;i++){ctx.strokeStyle='#d6d0bd';ctx.beginPath();ctx.moveTo(16+i*4,-58);ctx.lineTo(21+i*4,-68);ctx.stroke();}}
    // Fold marks and hard manga ink accents.
    ctx.strokeStyle='#11131a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-17,-114+bob);ctx.lineTo(-8,-108+bob);ctx.moveTo(18,-115+bob);ctx.lineTo(12,-106+bob);ctx.moveTo(-17,-62);ctx.lineTo(-10,-58);ctx.moveTo(16,-69);ctx.lineTo(21,-64);ctx.stroke();
    if(attack){ctx.strokeStyle=c.accent;ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(45+reach,-86+bob);ctx.lineTo(66+reach,-94+bob);ctx.lineTo(84+reach,-90+bob);ctx.stroke();}
    if(f.special>0){ctx.strokeStyle=c.aura;ctx.lineWidth=2.5;for(let i=0;i<4;i++){ctx.beginPath();ctx.ellipse(0,-88+bob,44+i*8,73+i*7,t*.001+i,0,Math.PI*1.55);ctx.stroke();}}
    ctx.restore();
    ctx.save();ctx.textAlign='center';ctx.font='700 9px "Space Mono"';ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(c.short,x,foot-air-205);ctx.restore();
  }
  function drawParticles(){for(const p of state.particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);if(p.type==='line'){ctx.fillRect(-p.size/2,-1,p.size,2)}else{ctx.beginPath();ctx.arc(0,0,p.size,0,Math.PI*2);ctx.fill()}ctx.restore();}ctx.globalAlpha=1;}
  function spawnBurst(x,y,color,count=18,force=7){for(let i=0;i<count;i++){let a=Math.random()*Math.PI*2,s=Math.random()*force+1;state.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:18+Math.random()*20,max:38,size:2+Math.random()*4,color,rot:Math.random()*6,type:Math.random()>.6?'line':'dot'})}}
  let audioContext=null;function tone(freq,duration=.07,wave='triangle'){if(state.muted)return;try{audioContext??=new(window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume();const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,audioContext.currentTime);gain.gain.setValueAtTime(.045,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+duration)}catch(_){}}
  function toast(text){const el=$('toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),1100)}
  function attack(f,type){if(f.cooldown>0||f.hitstun>0||state.over)return;if(type==='special'){if(f.energy<35){toast('NOT ENOUGH CURSED ENERGY');return}tone(105,.26,'sawtooth');f.energy-=35;f.special=45;f.attack=24;f.attackType='special';f.cooldown=48;spawnBurst(f.x,f.y-100,colors[f.id].aura,30,9);state.shake=8;toast(abilityNames[f.id]);}else{tone(230,.045);f.attack=17;f.attackType='hit';f.cooldown=22;}}
  function jump(f){if(f.grounded&&!state.over){f.vy=-13.5;f.grounded=false;f.jumpHold=true}}
  function playerInput(f){if(f.player===1){if(keys.has('a'))f.vx-=.78;if(keys.has('d'))f.vx+=.78;if(keys.has('w'))jump(f);if(keys.has('s'))f.guard=2;}else{if(keys.has('arrowleft'))f.vx-=.78;if(keys.has('arrowright'))f.vx+=.78;if(keys.has('arrowup'))jump(f);if(keys.has('arrowdown'))f.guard=2;}}
  function cpuInput(f,enemy,dt){if(f.hitstun>0)return;const diff={rookie:{speed:2.35,react:.9,range:92,aggr:.025},grade1:{speed:3.15,react:.6,range:112,aggr:.055},special:{speed:3.85,react:.38,range:138,aggr:.095}}[state.difficulty];const d=enemy.x-f.x,ad=Math.abs(d);f.facing=d>0?1:-1;f.aiWait-=dt;
    if(ad>diff.range){f.vx+=Math.sign(d)*diff.speed*.32;if(f.grounded&&Math.random()<.004)jump(f)}else{f.vx*=.82;if(f.aiWait<=0){if(f.energy>=35&&Math.random()<diff.aggr*1.7){attack(f,'special');}else if(Math.random()<diff.aggr*2.7){attack(f,'hit');}else if(Math.random()<.24)f.guard=15;f.aiWait=diff.react*1000+(Math.random()*250)}}
  }
  function damage(attacker,target,special=false){const dist=Math.abs(target.x-attacker.x);const range=special?(attacker.id==='gojo'?255:175):100;if(dist>range||Math.abs((GROUND-target.y)-(GROUND-attacker.y))>115)return false;
    const c=colors[attacker.id];if(target.guard>0){target.energy=Math.min(100,target.energy+5);spawnBurst((attacker.x+target.x)/2,GROUND-74,'#a4e9e3',7,4);return true;}
    tone(special?82:145,special ? .18 : .09,special?'sawtooth':'square');const amount=special?(attacker.id==='yuji'?27:22):9;target.health=Math.max(0,target.health-amount);target.hitstun=special?21:12;target.hitFlash=8;target.vx=attacker.facing*(special?8:5);target.vy=special?-4:-2;target.grounded=false;target.energy=Math.min(100,target.energy+(special?8:13));attacker.energy=Math.min(100,attacker.energy+(special?12:8));state.shake=special?14:7;state.flash=special?9:3;spawnBurst(target.x,target.y-85,c.aura,special?34:20,special?11:7);return true;
  }
  function updateFighter(f,enemy,dt){const frames=dt/16.67;f.anim+=dt;f.cooldown=Math.max(0,f.cooldown-frames);f.attack=Math.max(0,f.attack-frames);f.special=Math.max(0,f.special-frames);f.hitstun=Math.max(0,f.hitstun-frames);f.guard=Math.max(0,f.guard-frames);f.hitFlash=Math.max(0,f.hitFlash-frames);f.energy=Math.min(100,f.energy+.003*dt);
    if(f.player===1||f.player===2)playerInput(f);else cpuInput(f,enemy,dt);
    if(f.hitstun<=0)f.vx=Math.max(-6,Math.min(6,f.vx));else f.vx*=.94;
    f.x+=f.vx*(dt/16.67);f.vx*=f.grounded?.78:.94;
    f.vy+=.68*(dt/16.67);f.y+=f.vy*(dt/16.67);if(f.y>=GROUND){f.y=GROUND;f.vy=0;f.grounded=true;f.jumpHold=false}
    f.x=Math.max(80,Math.min(W-80,f.x));
    if(f.attack>0&&!f.attackHit&&f.attack<=(f.attackType==='special'?15:11)&&f.attack>(f.attackType==='special'?7:5)){if(damage(f,enemy,f.attackType==='special'))f.attackHit=true;}if(f.attack<=0)f.attackHit=false;
  }
  function update(dt){state.frame+=dt;if(state.shake>0)state.shake=Math.max(0,state.shake-dt*.45);if(state.flash>0)state.flash=Math.max(0,state.flash-dt*.6);
    for(const p of state.particles){p.x+=p.vx*(dt/16.67);p.y+=p.vy*(dt/16.67);p.vy+=.16*(dt/16.67);p.life-=dt/16.67}state.particles=state.particles.filter(p=>p.life>0);
    if(state.screen!=='fight'||state.over)return;
    if(state.countdown>0){state.countdown-=dt;if(state.countdown<=0)toast('FIGHT!');return}
    state.time=Math.max(0,state.time-dt/1000);const [a,b]=state.fighters;updateFighter(a,b,dt);updateFighter(b,a,dt);
    a.facing=b.x>a.x?1:-1;b.facing=a.x>b.x?1:-1;
    if(a.health<=0||b.health<=0||state.time<=0){state.over=true;const won=state.time<=0?(a.health>=b.health?a:b):(a.health>b.health?a:b);$('overlayTitle').textContent=won===a?'VICTORY':'DEFEAT';$('overlaySubtitle').textContent=won===a?'The veil breaks. Tokyo remembers.':'The curse takes another name.';overlay.classList.remove('hidden');}
    updateHud();
  }
  function updateHud(){const [a,b]=state.fighters;if(!a||!b)return;$('healthP1').style.width=a.health+'%';$('healthP2').style.width=b.health+'%';$('energyP1').style.width=a.energy+'%';$('energyP2').style.width=b.energy+'%';$('timer').textContent=Math.ceil(state.time).toString().padStart(2,'0');}
  function draw(){ctx.save();if(state.shake>0)ctx.translate((Math.random()-.5)*state.shake,(Math.random()-.5)*state.shake);drawBackground(state.frame);if(state.screen==='fight'){const [a,b]=state.fighters;drawFighter(a,state.frame);drawFighter(b,state.frame);drawParticles();if(state.countdown>0){ctx.save();ctx.textAlign='center';ctx.font='900 100px "Barlow Condensed"';ctx.fillStyle='#ffffff';ctx.shadowColor='#e8504d';ctx.shadowBlur=20;ctx.fillText(Math.ceil(state.countdown/1000),W/2,H/2);ctx.restore();}}
    if(state.flash>0){ctx.fillStyle=`rgba(255,255,255,${Math.min(.35,state.flash*.035)})`;ctx.fillRect(0,0,W,H)}ctx.restore();requestAnimationFrame(loop);
  }
  function loop(now){const dt=Math.min(32,now-(state.last||now));state.last=now;update(dt);draw()}
  function beginFight(){state.fighters=[fighter(selection[0],1,1),fighter(selection[1],-1,state.mode==='local'?2:0)];state.fighters[1].x=890;state.time=60;state.over=false;state.countdown=2500;state.particles=[];state.screen='fight';menu.classList.add('hidden');hud.classList.remove('hidden');touch.classList.remove('hidden');overlay.classList.add('hidden');$('nameP1').textContent=colors[selection[0]].name;$('nameP2').textContent=colors[selection[1]].name;$('controlsHint').innerHTML=state.mode==='local'?'<b>P1 MOVE</b> A / D <span>·</span> <b>JUMP</b> W <span>·</span> <b>HIT</b> F <span>·</span> <b>SPECIAL</b> G &nbsp; // &nbsp; <b>P2</b> ← → ↑ <span>·</span> <b>HIT</b> K <span>·</span> <b>SPECIAL</b> L':'<b>MOVE</b> A / D <span>·</span> <b>JUMP</b> W <span>·</span> <b>STRIKE</b> F <span>·</span> <b>CURSED TECHNIQUE</b> G';updateHud();}
  document.querySelectorAll('.mode-option').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.mode-option').forEach(x=>x.classList.remove('selected'));btn.classList.add('selected');state.mode=btn.dataset.mode;$('difficultyRow').style.opacity=state.mode==='cpu'?'1':'.35';$('difficultyRow').style.pointerEvents=state.mode==='cpu'?'auto':'none';}));
  document.querySelectorAll('.difficulty').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.difficulty').forEach(x=>x.classList.remove('selected'));btn.classList.add('selected');state.difficulty=btn.dataset.difficulty;}));
  const roster=Object.keys(colors);function cycleFighter(index){const next=(roster.indexOf(selection[index])+1)%roster.length;selection[index]=roster[next];$(index===0?'pickP1':'pickP2').querySelector('b').textContent=colors[selection[index]].short;}
  $('pickP1').addEventListener('click',()=>cycleFighter(0));$('pickP2').addEventListener('click',()=>cycleFighter(1));
  const touch=$('touchControls');touch.querySelectorAll('[data-key]').forEach(btn=>{const key=btn.dataset.key;const down=e=>{e.preventDefault();keys.add(key);if(key==='w'&&state.fighters[0])jump(state.fighters[0])};const up=e=>{e.preventDefault();keys.delete(key)};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);});touch.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.preventDefault();if(state.fighters[0])attack(state.fighters[0],btn.dataset.action==='special'?'special':'hit')}));
  $('startButton').addEventListener('click',beginFight);$('rematchButton').addEventListener('click',beginFight);$('quitButton').addEventListener('click',()=>{state.screen='menu';state.over=false;menu.classList.remove('hidden');hud.classList.add('hidden');touch.classList.add('hidden');overlay.classList.add('hidden');});$('backToMenuButton').addEventListener('click',()=>{$('quitButton').click()});
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k))e.preventDefault();const fresh=!keys.has(k);keys.add(k);if(!fresh||state.screen!=='fight'||state.countdown>0)return;const p1=state.fighters[0],p2=state.fighters[1];if(k==='f')attack(p1,'hit');if(k==='g')attack(p1,'special');if(k==='k'&&state.mode==='local')attack(p2,'hit');if(k==='l'&&state.mode==='local')attack(p2,'special');if(k==='w')jump(p1);if(k==='arrowup'&&state.mode==='local')jump(p2);});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
  $('soundToggle').addEventListener('click',()=>{state.muted=!state.muted;$('soundToggle').innerHTML=state.muted?'◖♪◗ <span>SOUND OFF</span>':'◖♪◗ <span>SOUND ON</span>';toast(state.muted?'SOUND OFF':'SOUND ON');});
  loop(0);
})();
