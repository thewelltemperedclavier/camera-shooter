process.on("exit",()=>console.log("took",process.uptime()|0));const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..'), IMG=process.argv[2], DELAY=+(process.argv[3]||0);
const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split(/[?#]/)[0]));const g=f.endsWith('/')?f+'index.html':f;fs.readFile(g,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':T[path.extname(g)]||'application/octet-stream'});r.end(g.endsWith('duel.js')&&process.env.WIN?String(d).replace('const WIN = 5','const WIN = '+process.env.WIN):d)})}).listen(+process.env.PORT||8123);
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1};
const init=`(()=>{const c=document.createElement('canvas');c.width=720;c.height=1280;const g=c.getContext('2d');let im=null;
window.__see=src=>new Promise(d=>{if(!src){im=null;d();return}const i=new Image();i.onload=()=>{im=i;d()};i.src=src});
setInterval(()=>{g.fillStyle='#777';g.fillRect(0,0,720,1280);if(im){const k=Math.min(660/im.width,1100/im.height);g.drawImage(im,360-im.width*k/2+Math.random(),640-im.height*k/2,im.width*k,im.height*k)}},33);
const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
navigator.mediaDevices.getUserMedia=async o=>{await real({video:true});return c.captureStream(30)};})()`;
(async()=>{
 const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const mk=async n=>{const c=await b.newContext({viewport:{width:390,height:844},permissions:['camera'],hasTouch:true});await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>console.log(n,'ERR',e.message));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_|XNNPACK|INFO/.test(m.text())&&console.log(n,m.text().slice(0,200)));return p};
 const A=await mk('A'),B=await mk('B'),U=`http://localhost:${process.env.PORT||8123}/`;
 await A.goto(U); await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'0-menu.png'}); await A.click('#friend'); await A.waitForURL('**/duel.html');
 await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'1-start.png'}); await A.click('#host'); await A.waitForSelector('#code:not([hidden])');
 await A.waitForTimeout(500); await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'2-code.png'});
 const shot=async(p,q)=>{const u=await p.evaluate(()=>document.getElementById('code').toDataURL());await q.evaluate(u=>__see(u),u)};
 const link=await A.evaluate(()=>document.getElementById('code').dataset.value); console.log(link);
 if(process.argv[4]==='scan'){ await B.goto(U+'duel.html'); await B.click('#join'); await shot(A,B); } else { await B.goto(link); await B.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'3-invited.png'}); await B.click('#host'); }
 await B.waitForSelector('#code:not([hidden])'); await B.waitForTimeout(400); await B.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'4-reply.png'});
 if(DELAY){console.log('waiting',DELAY);await B.waitForTimeout(DELAY)}
 await shot(B,A); await A.waitForFunction(()=>document.body.className==='play',null,{timeout:20000}); await B.waitForFunction(()=>document.body.className==='play');
 ok(true,'joined after QR exchange '+process.argv.slice(3));if(process.env.JOIN){await b.close();srv.close();return}
 const img='data:image/jpeg;base64,'+fs.readFileSync(IMG).toString('base64');
 await A.evaluate(u=>__see(u),img); await B.evaluate(()=>__see(null));
 for(const p of [A,B]) await p.waitForFunction(()=>document.body.dataset.detection==='ready',null,{timeout:40000}).catch(()=>{});const dbg=async w=>{for(const p of [A,B])console.log(w,await p.evaluate(()=>[document.body.className,document.body.dataset.detection,document.getElementById('banner').innerText,document.getElementById('msg').textContent].join('|')))};await dbg('state');
  await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'5-count.png'});
 for(const p of [A,B]) await p.waitForFunction(()=>!document.getElementById('banner').className,null,{timeout:30000});
 const t0=Date.now(),lap=m=>console.log(m,Date.now()-t0);const st=p=>p.evaluate(()=>({mine:+mineT(),theirs:+document.getElementById('theirs').textContent,hp:document.getElementById('hp').style.getPropertyValue('--v'),cls:document.body.className,on:document.getElementById('cross').classList.contains('on')}));
 for(const p of [A,B]) await p.evaluate(()=>{window.mineT=()=>document.getElementById('mine').textContent});
 // B shoots at nothing
 await B.keyboard.down('Space'); await B.waitForTimeout(800); await B.keyboard.up('Space'); ok((await st(A)).hp==='1','shots at an empty room do nothing');
 await A.waitForFunction(()=>document.getElementById('cross').classList.contains('on'),null,{timeout:20000}); await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'6-aim.png'});
 // single shots until hp falls
 for(let i=0;i<10&&(await st(B)).hp==='1';i++){await A.keyboard.press('Space',{delay:30});await A.waitForTimeout(500)}
 let b1=await st(B); ok(+b1.hp<1,'A hit takes health on B: '+b1.hp); await B.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'7-hurt.png'});
 await A.keyboard.down('Space'); await B.waitForFunction(()=>document.getElementById('banner').classList.contains('down'),null,{timeout:20000}); await B.waitForTimeout(300); await B.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'8-down.png'}); await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'9-kill.png'});
 let a=await st(A),bb=await st(B); ok(a.mine===1&&bb.theirs===1,`both show 1-0 (A ${a.mine}-${a.theirs}, B ${bb.mine}-${bb.theirs})`);
 // both see each other now
 await B.evaluate(u=>__see(u),img); await B.keyboard.down('Space');
 await Promise.all([A,B].map(p=>p.waitForFunction(()=>document.body.className==='over',null,{timeout:150000}))); await A.waitForTimeout(900);
 const res=p=>p.evaluate(()=>[document.getElementById('verdict').textContent,document.getElementById('final').textContent,document.getElementById('stats').innerText.replace(/\n+/g,' ')]);
 lap('match over');const ra=await res(A),rb=await res(B); console.log(ra,rb); ok(ra[1]===rb[1].split('–').reverse().join('–'),'final scores agree');
 await A.screenshot({path:'/tmp/t/'+(process.env.JOIN||'')+'10-over.png'});
 for(const p of [A,B]) {await p.keyboard.up('Space'); await p.click('#again');}
 await B.waitForFunction(()=>document.body.className==='play'); ok((await st(B)).mine===0,'rematch starts at 0');
 await B.close(); await A.waitForFunction(()=>document.body.className==='menu',null,{timeout:30000}); ok(true,'friend leaving: '+await A.textContent('#msg'));
 await b.close(); srv.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
