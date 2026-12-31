{
const $=i=>document.getElementById(i),esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
// ===== 教材內容：要加單元就改這裡（聲音資料在 DATA） =====
const U=ME_UNITS; // 教材內容在 units.js
const TIP={i:'嘴巴張開再往上收：a–i',o:'嘴巴從大圓收成小圓',u:'嘴巴嘟起來，聲音拉長',e:'嘴角往兩邊拉，像在笑',a:'唸 a 的名字，嘴角往兩邊收'};
// ===== 判定門檻（要調嚴或調鬆改這裡；數字越大越嚴） =====
const UNSURE=.02;                      // 長短音差距小於這個值，就說「分不出來」
// 內容關卡：錄音要比其他題目更像這一題才算通過，數字越大越嚴
const PASS_WORD=.12;
// 句子：辨識出的英文和題目有多像（0–1）。LINE_OK 直接通過；像度排前兩名時 LINE_MAYBE 就通過；LINE_MFCC 是聲音比對的備援
const LINE_OK=.42,LINE_MAYBE=.28,LINE_MFCC=.2;
const NAMES=['u1','e2','e3']; // 人名多、辨識模型不熟的句子，一開始就用放寬標準
const EASY=[.3,.18]; // 同一句錄到第三次起，自動放寬，避免學生卡關
const isMagic=w=>/[aeiou][^aeiou]+e$|^[Ee]ve$/.test(w);
const mark=w=>isMagic(w)?w.replace(/([aeiouAEIOU])([^aeiou]+)(e)$/,'<u>$1</u>$2<u>$3</u>'):w;

// ===== 聲音 =====
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let AC,stream=null,node=null,srcN=null,curA,playing=0;const ac=()=>{AC||=new(window.AudioContext||webkitAudioContext)();if(AC.state!=='running')AC.resume().catch(()=>{});return AC};
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),bufs={};
async function clip(k){return bufs[k]||=await new Promise((r,j)=>ac().decodeAudioData(b64(DATA.a[k]).buffer,r,j))}
const refs=k=>DATA.r[k].map(([w,s])=>{const b=new Int8Array(b64(s).buffer),n=b.length/13;return Array.from({length:n},(_,t)=>Float32Array.from({length:14},(_,i)=>i<13?b[t*13+i]/8:1))});
const RC={},refc=k=>RC[k]||=refs(k);
// 領先幅度：錄音像「目標」的程度，比像「其他題目」多出多少。亂唸或雜音跟每一題都差不多，幅度接近 0
const lead=(S,ws,T,others,n)=>{const F=ws.map(w=>DSP.mfcc(S,w)),b=R=>Math.min(...F.map(f=>{const d=R.map(r=>DSP.dtw(f,r)).sort((x,y)=>x-y);return(d[0]+d[1])/2})),
  a=Math.min(...T.map(b)),c=others.map(k=>b(n===4?refc(k).slice(0,4):[...refc(k).slice(0,2),refc(k)[refc(k).length-1]])).sort((x,y)=>x-y);return(c[c.length>>1]-a)/a};
const prosody=k=>DATA.p[k].map(([p,l])=>({p:Float32Array.from(new Int8Array(b64(p).buffer),v=>v===-128?NaN:v/8),l:Array.from(new Int8Array(b64(l).buffer),v=>v/120)}));
const LINES=U.flatMap(u=>u.lines.map(l=>l[0])),WORDS=[...new Set(U.flatMap(u=>[...u.pairs.flat(),...u.spell]).map(w=>w.toLowerCase()))];
// 辨識模型（data/ 的 gzip 檔，約 7MB）第一次用到時才下載、解開
let asrP=null;const loadASR=()=>asrP||=(async()=>{try{await sleep(50);const get=async f=>{const r=await fetch(f);if(!r.ok)throw new Error(f+' '+r.status);return new Uint8Array(await r.arrayBuffer())};
  const[wz,mz,META]=await Promise.all([get('data/ort-wasm.wasm.gz'),get('data/model.onnx.gz'),fetch('data/meta.json').then(r=>r.json())]);const wasm=fflate.gunzipSync(wz),m=fflate.gunzipSync(mz);
  const f0=window.fetch;window.fetch=(u,...a)=>/ort-wasm[\w-]*\.wasm/.test(String(u?.url||u))?Promise.resolve(new Response(wasm,{headers:{'Content-Type':'application/wasm'}})):f0.call(window,u,...a);
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=location.protocol==='file:'?'https://local.invalid/':new URL('./',location.href).href;let o=0;const parts=META.sizes.map(n=>m.slice(o,o+=n));await ASR.init(ort,META,parts);window.fetch=f0;return true}catch(e){console.warn('辨識模型無法啟動，改用聲音比對',e);return false}})();
const LT=U.flatMap(u=>u.lines.map(l=>plain(l[2])));
function stopAll(){playing++;try{curA?.stop()}catch{}curA=null}
// 放慢但不變調（WSOLA），全程走 Web Audio，iPad 也穩定
function stretch(x,sr,rate){const W=sr*.04|0,H=W>>1,T=sr*.012|0,n=x.length/rate|0,y=new Float32Array(n+W);let p=0;for(let o=0;o<n;o+=H){let b=o*rate|0;
  if(o){let best=-1e9,q=b;for(let d=-T;d<=T;d+=4){const a=b+d;if(a<0)continue;let c=0;for(let i=0;i<H;i+=4)c+=(x[a+i]||0)*(x[p+H+i]||0);if(c>best){best=c;q=a}}b=q}
  for(let i=0;i<W;i++)y[o+i]+=(x[b+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/W));p=b}return y}
const mouth=v=>document.documentElement.style.setProperty('--m',Math.min(1.5,.2+v*5));
// 播放並帶動字幕、嘴型；rate<1 用 <audio> 保持音高
function play(x,sr,{rate=1,line}={}){stopAll();const me=playing;ac();return new Promise(done=>{
  if(rate!==1)x=stretch(x,sr,rate);const dur=x.length/sr;let end=0;const s=AC.createBufferSource(),b=AC.createBuffer(1,x.length,sr);b.copyToChannel(x,0);s.buffer=b;s.connect(AC.destination);s.onended=()=>{end=1};const t0=AC.currentTime;s.start();curA=s;const now=()=>AC.currentTime-t0,wall=performance.now();
  const step=()=>{if(performance.now()-wall>dur*1000+2500)end=1;if(me!==playing||end){mouth(0);line?.(-1);return done(me===playing)}const t=now(),i=t*sr|0;let e=0;for(let j=i;j<i+800&&j<x.length;j++)e+=x[j]*x[j];mouth(Math.sqrt(e/800));line?.(t/dur);requestAnimationFrame(step)};step()})}
// 麥克風只開一次，之後每次錄音都沿用，不會一直跳出詢問；離開頁面才關閉
let drawing=0,tap=null,opening=null,stopRec=null;
const micOn=()=>!!stream&&stream.getAudioTracks().some(t=>t.readyState==='live');
const session=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch{}}; // iPad：靜音模式也能出聲
function closeMic(){stopRec?.();srcN?.disconnect();node?.disconnect();stream?.getTracks().forEach(t=>t.stop());stream=srcN=node=null;session('playback');micUI()}
function openMic(){ac();if(micOn())return Promise.resolve();return opening||=(async()=>{try{
  if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error(),{name:'NoApi'});
  session('play-and-record');stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}});ac();
  srcN=AC.createMediaStreamSource(stream);node=AC.createScriptProcessor(2048,1,1);node.onaudioprocess=e=>tap?.(e.inputBuffer.getChannelData(0));srcN.connect(node);node.connect(AC.destination);
  stream.getAudioTracks()[0].onended=()=>{stopRec?.();stream=null;micUI()};micUI()}catch(e){session('playback');throw e}finally{opening=null}})()}
function record(maxS,onLive,minS=0){return openMic().then(()=>new Promise(res=>{const ch=[];let n=0,spoke=0,quiet=0,over=0,low=1,wd;
  const fin=()=>{if(over)return;over=1;tap=null;stopRec=null;clearTimeout(wd);const x=new Float32Array(n);let o=0;for(const c of ch){x.set(c,o);o+=c.length}res(x)};stopRec=fin;
  wd=setTimeout(fin,(maxS+1.5)*1000);
  tap=d=>{const c=new Float32Array(d);ch.push(c);n+=c.length;let s=0;for(const v of c)s+=v*v;const r=Math.sqrt(s/c.length),t=c.length/AC.sampleRate;if(r>1e-5)low=Math.min(low,r);mouth(r);
    if(r>Math.max(.008,Math.min(.03,low*4))){spoke+=t;quiet=0}else quiet+=t;onLive(ch,n);if(n/AC.sampleRate>maxS||(spoke>.18&&quiet>(minS?1.8:1.1)&&n/AC.sampleRate>minS))fin()}}))}
const micErr=e=>e.name==='NotFoundError'?'找不到麥克風。請接上麥克風再試一次。':e.name==='NoApi'?'這樣開啟的頁面不能錄音。iPad 請用 Safari 開啟 https 開頭的網址，不能直接開下載的檔案。':'麥克風沒有開啟。請在瀏覽器的網站設定把麥克風改成「允許」，再重新整理。還是可以先聽示範、按「先跳過」看完全部內容。';
function micUI(){const b=$('mic');b.textContent=micOn()?'麥克風已開，點這裡關閉':'先開麥克風';b.className=micOn()?'':'go'}


// ===== 遊戲流程 =====
let un,act,items,ix,it,tries,busy=0,token=0;

const show=id=>{for(const s of['home','play','end'])$(s).hidden=s!==id;scrollTo(0,0)};
const svg=(k,c='')=>`<svg viewBox="0 0 640 360" class="${c}" aria-hidden="true">${SC[k]()}</svg>`;
// ===== 通過紀錄：登入的學生存上學趣資料庫、訪客存這台裝置（store.js） =====
const ACT=ME_ACTS;
let prog=MEStore.prog();
const keep=()=>MEStore.save(prog,mePassedCount(prog));
// 雲端的紀錄讀回來（或補傳後）合併好了：在大廳就重畫
MEStore.onChange(p=>{prog=p;if(!$('home').hidden)home()});
// 每次作答都記下來給老師看（錄了幾次、電腦聽到什麼）；錄音本身不存
const logTry=(ok,h,r)=>MEStore.attempt(un.id,act,it.key,{ok:!!ok,h:h||'',r:r||''});
// 試音、配音：每題通過就累計；選字題目每次隨機，記最好的一次
const goal=meGoal;
const got=(u,a)=>meGot(prog,u,a);
const passed=(u,a)=>got(u,a)>=goal(u,a);
function savePass(){const p=prog[un.id]||={};if(act===1)p[1]=Math.max(p[1]||0,items.filter(x=>x.ok).length);else if(it.ok)p[act]=[...new Set([...(p[act]||[]),it.key])];keep()}
function home(){token++;stopAll();stopRec?.();show('home');
  
  const n=U.reduce((c,u)=>c+[0,1,2].filter(a=>passed(u,a)).length,0),all=U.length*3;
  $('total').innerHTML=`<b>${n}</b> / ${all}`;$('bar').innerHTML=U.map(u=>[0,1,2].map(a=>`<i class="${passed(u,a)?'d':got(u,a)?'h':''}"></i>`).join('')).join('<s></s>');$('clear').textContent='清除紀錄';$('clear').hidden=!MEStore.isGuest()||!Object.keys(prog).length; // 登入的學生不能自己清掉紀錄
  const btn=(u,i,a,t)=>{const g=got(u,a),m=goal(u,a),d=g>=m;return`<button class="${d?'won':g?'half':''}" data-u="${i}" data-a="${a}"><span>${a+1} ${t}</span><small>${d?'✓ 通過':g?`${g} / ${m} 題`:'還沒通過'}</small></button>`};
  $('shows').innerHTML=U.map((u,i)=>`<article class="show"><div class="pic">${svg(u.poster,'still')}${[0,1,2].every(a=>passed(u,a))?'<span class="full">✓ 全部通過</span>':''}</div><div class="in"><div class="row"><b>${u.id}</b><h2>${u.name}</h2></div><p>${u.snd}</p><div class="row">${ACT.map((t,a)=>btn(u,i,a,t)).join('')}</div></div></article>`).join('')}
$('clear').onclick=()=>{if($('clear').textContent==='清除紀錄'){$('clear').textContent='確定清除？再按一次';setTimeout(()=>{if($('clear').textContent!=='清除紀錄')$('clear').textContent='清除紀錄'},4000);return}prog={};keep();home()};

$('shows').onclick=e=>{const b=e.target.closest('button');if(b)start(+b.dataset.u,+b.dataset.a)};
// 選字題的干擾選項：一定放同組的字（bit／bite），其餘挑開頭、結尾或母音相近的字
const POOL=[...new Map(U.flatMap(u=>[...u.pairs.flat(),...u.spell]).map(w=>[w.toLowerCase(),w])).values()];
function rivals({t,o}){const k=w=>{w=w.toLowerCase();const m=w.match(/^([^aeiou]*)([aeiou])([^aeiou]*)(e?)$/)||[];return m},a=k(t),sc=w=>{const b=k(w);return(a[1]===b[1]?2:0)+(a[3]===b[3]?2:0)+(a[2]===b[2]?1:0)+Math.random()};
  const r=POOL.filter(w=>w.toLowerCase()!==t.toLowerCase()&&w!==o).map(w=>[sc(w),w]).sort((x,y)=>y[0]-x[0]).map(x=>x[1]);return[...(o?[o]:[]),...r].slice(0,3)}
function start(u,a){un=U[u];act=a;ac();
  const mix=v=>v.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  if(a===0)items=un.pairs.map(p=>({t:p[1],o:p[0],pair:p}));
  if(a===1)items=mix([...un.spell.map(w=>({t:w})),...mix(un.pairs).slice(0,3).map((p,i)=>({t:p[i%2],o:p[1-i%2]}))]).map(x=>({...x,opts:mix([x.t,...rivals(x)])}));
  if(a===2)items=un.lines.map(([k,who,text])=>({k,who,text,t:k}));
  items.forEach(x=>Object.assign(x,{key:x.k||x.t.toLowerCase(),okey:x.o?.toLowerCase(),ok:false,log:[],n:0}));ix=0;show('play');load()}
const vowelOf=w=>w.toLowerCase().match(/[aeiou]/)[0];
async function load(){token++;stopAll();stopRec?.();it=items[ix];busy=0;const tk=token;
  if(act!==1)loadASR();
  $('dots').innerHTML=items.map((_,i)=>`<i class="${i<ix?'d':i===ix?'n':''}"></i>`).join('');
  $('who').textContent=`${ix+1} / ${items.length}`;
  $('res').innerHTML='';$('mine').hidden=$('ok').hidden=true;$('next').textContent='先跳過';$('next').className='';$('rec').textContent='開始錄音';$('warn').hidden=true;
  if(act===0){$('view').innerHTML=`<div class="pair">${it.pair.map(w=>`<button class="card ${w===it.t?'t':''}" data-w="${w.toLowerCase()}" aria-label="聽 ${w}">${isMagic(w)?mark(w).replace(/u>/g,'i>'):w}<small>${w===it.t?'錄這個字':'點一下聽聽看'}</small></button>`).join('')}</div>`;
    $('ask').textContent='有魔法 e：母音唸長音，字尾的 e 不出聲';$('line').innerHTML=''}
  if(act===1){$('view').innerHTML=`<div class="opts">${it.opts.map(w=>`<button data-o="${w}">${w}</button>`).join('')}</div>`;$('ask').textContent='聽聲音，點出你聽到的單字';$('line').innerHTML=''}
  $('track').hidden=$('key').hidden=$('rec').hidden=act===1;$('hear').textContent=act===1?'再聽一次':'聽示範';
  if(act===2){$('view').innerHTML=`<div class="screen">${svg(it.k)}<span class="live" id="live" hidden>錄音中</span><div class="count" id="count" hidden></div></div>`;$('ask').textContent=`配音角色：${it.who}`;$('line').innerHTML=words(it.text)}
  it.x=it.p=it.bp=null;$('kp').hidden=act!==2;$('tw').innerHTML='';head(-1);draw();await ME_DATA;if(tk!==token)return;const b=await clip(it.key);if(tk!==token)return;it.b0=b.getChannelData(0);it.sr=b.sampleRate;clipDur[it.key]=b.duration;setPace();hear()}
// 套用速度：示範音、字的位置、進度條一起變慢
function setPace(){const r=act===2?pace:1;it.b=r===1?it.b0:stretch(it.b0,it.sr,r);$('slow').textContent=act===2?`速度：${r===1?'慢':'更慢'}`:'慢慢聽';
  if(act===2){it.bp=PROS.pitch(DSP.resample(it.b,it.sr));const D=clipDur[it.key]/r,T=D*1.12,w=DATA.w[it.key].map(t=>t/r);$('tw').innerHTML=it.text.split(' ').map((s,i)=>`<span style="left:${w[i]/T*100}%;width:${((w[i+1]??D)-w[i])/T*100}%">${esc(s)}</span>`).join('')}
  draw()}
const words=t=>t.split(' ').map(w=>{const c=w.replace(/[^\w']/g,'');return`<span>${isMagic(c)&&!/^(are|One|more)$/.test(c)?mark(c)+esc(w.slice(c.length)):esc(w)}</span>`}).join(' ');
// 字幕與音軌進度：每個字的開始時間在 DATA.w，和示範音一致
const span=()=>it.b.length/it.sr*(act===2?1.12:1);
const kara=(el,k,row,r=1)=>{const W=DATA.w[k].map(t=>t/r),D=clipDur[k]/r,sp=[el,row].filter(Boolean).map(e=>[...e.children]);return f=>{const t=f*D;sp.forEach(g=>g.forEach((s,i)=>{s.className=f>=0&&f<=1&&t>=W[i]&&t<(W[i+1]??D)?'on':''}))}};
const head=sec=>{const k=$('track'),f=sec/axis;k.classList.toggle('run',sec>=0);if(sec>=0){const c=Math.min(1,f);$('head').style.left=c*100+'%';$('done').style.transform=`scaleX(${c})`}};
let pace=1,axis=1;const OFF=.05;const clipDur={};
const lineCb=(len,off=0)=>{const k=act===2&&kara($('line'),it.key,$('tw'),pace),D=it.b.length/it.sr;return f=>{const t=f<0?-1:off+f*len;head(t);k&&k(t<0?-1:t/D)}};
const hear=async(rate=1)=>{if(busy||!it.b)return;await play(it.b,it.sr,{rate,line:lineCb(it.b.length/it.sr)})};
$('hear').onclick=()=>hear();$('slow').onclick=()=>{if(busy||!it.b)return;if(act!==2)return hear(.65);pace=pace===1?.75:1;stopAll();setPace();hear()};
$('view').onclick=async e=>{const o=e.target.closest('[data-o]');if(o)return choose(o);const c=e.target.closest('.card');if(c&&!busy){const b=await clip(c.dataset.w);play(b.getChannelData(0),b.sampleRate)}};
// 選字：兩次機會，選錯會播出選到的字讓學生比較
async function choose(b){if(it.done||b.disabled||!it.b)return;const w=b.dataset.o,right=w===it.t;it.n++;it.log.push('選 '+w);b.disabled=true;b.className=right?'right':'bad';it.ok=right;it.done=right||it.n>1;savePass();logTry(right,'','選 '+w);
  if(it.done){for(const x of $('view').querySelectorAll('[data-o]')){x.disabled=true;if(x.dataset.o===it.t)x.className='right'}$('next').textContent=ix<items.length-1?'下一題':'看結果';$('next').className='go'}
  verdict(right,right?`就是 ${it.t}！`:it.done?`答案是 ${it.t}。再聽一次，記住它的聲音。`:`你選的 ${w} 是這樣唸。跟題目比比看，再選一次。`,!right&&!it.done?'再試一次':0);
  const tk=token,n=it.n,me=it;if(!right){const c=await clip(w.toLowerCase());if(tk!==token||me.n!==n)return;await play(c.getChannelData(0),c.sampleRate);await sleep(350);if(tk===token&&me.n===n)hear()}}
const verdict=(ok,say,label,html='')=>{$('res').innerHTML=`${html}<p class="chip ${ok?'yes':''}">${label||(ok?'✓ 通過':'✗ 不通過')}</p><p class="say">${say}</p>`};
$('mine').onclick=()=>!busy&&it.x&&play(it.x,it.xr,{line:lineCb(it.x.length/it.xr,OFF)});
$('rec').onclick=async()=>{if(stopRec)return stopRec();if(busy||!it.b)return;busy=1;stopAll();const tk=token,me=it;$('warn').hidden=true;$('res').innerHTML='';it.x=null;
  try{await openMic()}catch(e){busy=0;$('warn').hidden=false;$('warn').textContent=micErr(e);return}
  if(tk!==token)return;
  if(act===2){$('count').hidden=false;for(const n of[3,2,1]){$('count').textContent=n;await sleep(550);if(tk!==token)return}$('count').hidden=true;$('live').hidden=false}
  $('rec').textContent='說完了';const D=it.b.length/it.sr,k=lineCb(D),t0=performance.now();let on=1;const tick=()=>{if(!on)return;k((performance.now()-t0)/1000/D);requestAnimationFrame(tick)};tick();
  const raw=await record(act===2?D*3+4:5,(ch,n)=>{if(!drawing){drawing=1;requestAnimationFrame(()=>{drawing=0;if(stopRec)draw(ch,n)})}},act===2?D*.95:0);on=0;k(-1);mouth(0);if(tk!==token)return;busy=0;$('rec').textContent='再錄一次';if(act===2)$('live').hidden=true;judge(me,raw)};
async function judge(it,raw){it.n++;const tk=token;const x=DSP.resample(raw,AC.sampleRate),tr=DSP.trim(x);
  if(!tr){logTry(false,'','沒有聽到聲音');$('res').innerHTML='<p class="say">沒有聽到聲音。靠近麥克風，大聲一點再說一次。</p>';draw();return}
  it.xr=DSP.SR;let pk=0;for(const v of tr.x)pk=Math.max(pk,Math.abs(v));it.x=Float32Array.from(tr.x,v=>v*.8/pk);
  $('res').innerHTML='<p class="say">正在聽你說了什麼…</p>';busy=1;$('rec').disabled=true;draw();await sleep(30);let heard='',hit=null;try{if(await loadASR()){if(act===2){hit=await hearFor(tr.x,LT,LINES.indexOf(it.key),it.n>2||NAMES.includes(it.key)?EASY:[LINE_OK,LINE_MAYBE]);heard=hit.h}else heard=await ASR.hear(tr.x)}}catch(e){console.warn(e)}$('rec').disabled=false;if(tk!==token)return;busy=0;
  const S=DSP.spec(tr.x,DSP.noiseOf(x));let ok,say,html='';
  if(act===0){let far;const r=DSP.duel(S,refs(it.key),refs(it.okey)),ld=lead(S,[r.w],[refc(it.key),refc(it.okey)],WORDS.filter(w=>w!==it.key&&w!==it.okey),4),m=r.margin;far=ld<PASS_WORD;
    const tip=TIP[vowelOf(it.t)];
    ok=!far&&m>-UNSURE;if(plain(heard)===it.key){ok=true;far=false}
    say=far?`聽起來不像 ${it.t}。先聽示範，再說一次。`:!ok?`聽起來比較像「${it.o}」。${tip}。`:m>UNSURE?`聽起來就是 ${it.t}！`:`差一點點就像「${it.o}」了。${tip}，會更清楚。`;
    it.log.push(far?'不像這個字':ok?'像 '+it.t:'像 '+it.o);
    it.pos=far?50:Math.max(6,Math.min(94,50+m*260));
    html=`<div class="tug"><div><i style="left:50%"></i></div><p><span>${it.o}</span><span>${it.t}</span></p></div>`}
  else{const R=refc(it.key),Q=prosody(it.key),c01=v=>Math.max(0,Math.min(1,v)),top2=v=>{v.sort((a,b)=>b-a);return(v[0]+v[1])/2};
    const f=DSP.mfcc(S,1.06),p=PROS.pitch(tr.x),l=PROS.loud(tr.x),rh=top2(Q.map(q=>PROS.rhythm(l,q.l))),tu=top2(Q.map((q,i)=>PROS.tune(p,q.p,DSP.dtw(f,R[i],1).path).c));
    let pass=!!hit?.pass;const lr=tr.x.length/DSP.SR/clipDur[it.key];if(!pass&&(!hit||hit.v>=.15)&&lr>.6&&lr<1.5)pass=lead(S,[.96,1.08,1.2],[R],LINES.filter(k=>k!==it.key),2)>LINE_MFCC;
    const rs=c01((rh-.45)/.42),ts=c01(tu/.75);
    it.p=p;ok=pass;
    const took=`你 ${(l.length/100).toFixed(1)} 秒，示範 ${(it.b.length/it.sr).toFixed(1)} 秒`;say=!pass?'還聽不出是這一句。靠近麥克風，再錄一次。':Math.min(rs,ts)>.75?'配得真像！':rs<ts?'唸對了！想更像，就跟著進度條的快慢和停頓。':'唸對了！想更像，就學示範哪裡高、哪裡低。';
    it.log.push(`${ok?'通過':'不通過'}、節奏 ${Math.round(rs*100)}、語調 ${Math.round(ts*100)}、聽到「${heard.toLowerCase()||'沒有英文'}」`);
    html=`${heard&&!ok?`<p class="heard">電腦聽到：${esc(heard.toLowerCase())}</p>`:''}<div class="meters" ${pass?'':'style="opacity:.4"'}>${[['節奏：快慢和停頓',rs],['語調：聲音高低',ts]].map(([l,v])=>`<span>${l}<div><i style="width:${Math.round(v*100)}%"></i></div></span>`).join('')}</div><p>整句時間：${took}（慢一點不扣分）</p>`}
  it.ok||=ok;if(it.ok)savePass();logTry(ok,heard.toLowerCase(),act===2?(ok?'通過':'不通過'):it.log[it.log.length-1]);verdict(ok,say,0,html);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const i=$('res').querySelector('.tug i');if(i)i.style.left=it.pos+'%'}));
  $('mine').hidden=false;$('ok').hidden=ok;$('next').textContent=ix<items.length-1?'下一個':'看結果';$('next').className=ok?'go':'';draw();play(it.x,it.xr,{line:lineCb(it.x.length/it.xr,OFF)})}
$('ok').onclick=()=>{it.ok=true;savePass();it.log.push('老師判定通過');MEStore.attempt(un.id,act,it.key,{ok:true,r:'老師判定通過',teacher:true});$('ok').hidden=true;$('next').className='go';verdict(true,'老師聽到了，說對了！')};
$('next').onclick=()=>{if(ix<items.length-1){ix++;load()}else finish()};
$('quit').onclick=$('home2').onclick=home;$('again').onclick=()=>start(U.indexOf(un),act);

// 聲紋圖：上半示範、下半自己
function draw(live,n){const c=$('cv'),w=c.clientWidth||600,h=c.clientHeight||150,d=devicePixelRatio||1;c.width=w*d;c.height=h*d;const g=c.getContext('2d');g.scale(d,d);if(!it?.b)return;
  const D=it.b.length/it.sr,SR=live?AC.sampleRate:0,mine=live?n/SR:it.x?OFF+it.x.length/it.xr:0,N=Math.floor(w/5);axis=Math.max(span(),mine);
  // get(秒) 對應的音量；上下兩軌共用同一條時間軸
  const pk=(get,sr,len,off,mn)=>{const o=[];let mx=mn;for(let i=0;i<N;i++){let m=0;const a=(i*axis/N-off)*sr|0,b=((i+1)*axis/N-off)*sr|0,s=Math.max(1,(b-a)/60|0);for(let j=Math.max(0,a);j<b&&j<len;j+=s)m=Math.max(m,Math.abs(get(j)||0));o.push(m);mx=Math.max(mx,m)}return o.map(v=>v/mx)};
  const bars=(o,col,up)=>{g.fillStyle=col;o.forEach((v,i)=>{const H=Math.max(2,v*(h/2-8));g.fillRect(i*5+1,up?h/2-1-H:h/2+1,3,H)})};
  const curve=(p,up,off)=>{if(!p)return;g.strokeStyle='#fff';g.lineWidth=3;g.lineJoin=g.lineCap='round';g.beginPath();let on=0;p.forEach((v,t)=>{if(v!==v){on=0;return}const X=(off+t/100)/axis*w,Y=(up?h*.25:h*.75)-v*h*.022;on?g.lineTo(X,Y):g.moveTo(X,Y);on=1});g.stroke()};
  const o=pk(j=>it.b[j],it.sr,it.b.length,0,.01);bars(o,'#ffc933',1);if(!it.x)bars(o,'#ffffff1c',0);
  if(live){const L=live[0].length;bars(pk(j=>live[j/L|0]?.[j%L],SR,n,0,.05),'#4fe0d2',0)}else if(it.x)bars(pk(j=>it.x[j],it.xr,it.x.length,OFF,.01),'#4fe0d2',0);
  curve(it.bp,1,0);if(!live&&it.x)curve(it.p,0,OFF);
  $('tw').style.width=span()/axis*100+'%'}
addEventListener('resize',()=>{if(!$('play').hidden&&!stopRec)draw()});

// ===== 首映會與紀錄 =====

function finish(){token++;stopAll();show('end');const s=items.filter(x=>x.ok).length;$('etitle').textContent=act===2?`《${un.name}》首映會`:`${un.id} ${ACT[act]}完成`;$('estage').hidden=act!==2;
  if(act===2){$('escreen').innerHTML=svg(items[0].k,'still');$('eline').textContent=''}
  $('esum').textContent=`通過 ${s} / ${items.length} 題`;
  $('elist').innerHTML=items.map(x=>`<li><b>${esc(x.text||x.t)}</b><em class="${x.ok?'y':''}">${x.ok?'通過':x.n?'不通過':'未作答'}</em><span>${x.n?`${act===1?'選':'錄'}了 ${x.n} 次：${x.log.map(esc).join(' → ')||'沒有錄到聲音'}`:'跳過'}</span></li>`).join('')}
$('premiere').onclick=async()=>{token++;const tk=token;$('premiere').disabled=true;for(const x of items){$('escreen').innerHTML=svg(x.k);$('eline').innerHTML=words(x.text);await sleep(500);if(tk!==token)break;const b=await clip(x.key);clipDur[x.key]=b.duration;await play(x.x||b.getChannelData(0),x.x?x.xr:b.sampleRate,{line:kara($('eline'),x.key)});if(tk!==token)break;await sleep(500)}$('premiere').disabled=false;$('premiere').textContent='再播一次'};
$('copy').onclick=async()=>{const t=`${un.id} ${ACT[act]} ${new Date().toLocaleDateString('zh-TW')}\n`+items.map(x=>`${x.text||x.t}\t${x.ok?'通過':x.n?'不通過':'未作答'}\t${x.n}次\t${x.log.join(' → ')}`).join('\n');
  try{await navigator.clipboard.writeText(t);$('copy').textContent='已複製'}catch{$('copy').textContent='無法複製'}setTimeout(()=>$('copy').textContent='複製紀錄',2000)};
$('mic').onclick=async()=>{if(micOn()){closeMic();$('micmsg').textContent='麥克風已關閉。';return}try{await openMic();$('micmsg').textContent='可以開始錄音了。這個分頁關掉之前不會再問。'}catch(e){$('micmsg').textContent=micErr(e)}};
addEventListener('pagehide',closeMic);document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(AC)ac();micUI()}});
session('playback');home();
$('back').onclick=()=>{stopAll();closeMic();location.href='../index.html'};
}
