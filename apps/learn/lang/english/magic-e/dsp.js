// ===== 聲紋比對核心（全部在瀏覽器內計算，不上傳錄音） =====
const DSP=(()=>{
const SR=16000,N=512,WIN=400,HOP=160,NM=26,NC=13;
const ham=Float32Array.from({length:WIN},(_,i)=>.54-.46*Math.cos(2*Math.PI*i/(WIN-1)));
const mel=f=>2595*Math.log10(1+f/700),inv=m=>700*(10**(m/2595)-1);
const banks={};
// w = 聲道長度校正：小孩聲道短、共振峰較高，用不同的 w 去對齊大人的示範音
function bank(w){
  if(banks[w])return banks[w];
  const lo=mel(100),hi=mel(5800),p=[...Array(NM+2)].map((_,i)=>inv(lo+(hi-lo)*i/(NM+1))*w*N/SR);
  return banks[w]=[...Array(NM)].map((_,m)=>{const a=p[m],b=p[m+1],c=p[m+2],r=[];
    for(let k=Math.ceil(a);k<=Math.min(c,N/2);k++){const v=k<b?(k-a)/(b-a):(c-k)/(c-b);if(v>0)r.push([k,v])}return r});
}
const dct=[...Array(NC)].map((_,k)=>Float32Array.from({length:NM},(_,m)=>Math.cos(Math.PI*k*(m+.5)/NM)*Math.sqrt(2/NM)));
function fft(re,im){const n=re.length;
  for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,wr=Math.cos(a),wi=Math.sin(a);
    for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let j=0;j<l/2;j++){const u=i+j,v=u+l/2,xr=re[v]*cr-im[v]*ci,xi=re[v]*ci+im[v]*cr;
      re[v]=re[u]-xr;im[v]=im[u]-xi;re[u]+=xr;im[u]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
// 降到 16kHz：用 sinc 低通濾波，避免高頻雜訊混進來
function resample(x,sr){if(sr===SR)return x;const r=sr/SR,c=Math.min(1,1/r)*.95,H=Math.ceil(10/c),n=Math.floor(x.length/r),y=new Float32Array(n);
  for(let i=0;i<n;i++){const p=i*r,a=Math.max(0,Math.ceil(p-H)),b=Math.min(x.length-1,Math.floor(p+H));let s=0,g=0;for(let k=a;k<=b;k++){const t=k-p,u=Math.PI*t*c,w=(t?Math.sin(u)/u:1)*(.5+.5*Math.cos(Math.PI*t/H));s+=x[k]*w;g+=w}y[i]=g?s/g:0}return y}
function env(x){const n=Math.max(0,Math.floor((x.length-WIN)/HOP)+1),e=new Float32Array(n);
  for(let t=0;t<n;t++){let s=0;for(let i=0;i<WIN;i++)s+=x[t*HOP+i]**2;e[t]=10*Math.log10(s/WIN+1e-10)}return e}
// 找出真正在講話的區段；太小聲或太短就回傳 null
function trim(x){const e=env(x);if(e.length<12)return null;
  const s=[...e].sort((a,b)=>a-b),pk=s[Math.floor(s.length*.98)],fl=s[Math.floor(s.length*.1)];
  if(pk<-50||pk-fl<8)return null;
  const th=Math.max(pk-30,Math.min(fl+9,pk-12)),runs=[];let a=-1;
  for(let t=0;t<=e.length;t++){if(t<e.length&&e[t]>th){if(a<0)a=t}else if(a>=0){runs.push([a,t]);a=-1}}
  const ok=runs.filter(r=>r[1]-r[0]>=4);if(!ok.length)return null;
  const A=Math.max(0,ok[0][0]-2),B=Math.min(e.length,ok[ok.length-1][1]+2);if(B-A<12)return null;
  return{x:x.subarray(A*HOP,Math.min(x.length,B*HOP+WIN)),from:A*HOP/SR,to:(B*HOP+WIN)/SR}}
// 降噪：取錄音中最安靜的片段當背景噪音，從頻譜扣掉
function spec(x,noise){const T=Math.max(1,Math.floor((x.length-WIN)/HOP)+1),S=[];
  for(let t=0;t<T;t++){const re=new Float32Array(N),im=new Float32Array(N);
    for(let i=0;i<WIN;i++){const j=t*HOP+i;re[i]=((x[j]||0)-.97*(x[j-1]||0))*ham[i]}
    fft(re,im);const p=new Float32Array(N/2+1);for(let k=0;k<=N/2;k++){const v=re[k]*re[k]+im[k]*im[k];p[k]=noise?Math.max(v-o.ss*noise[k],v*.03):v}S.push(p)}return S}
function noiseOf(x){const e=env(x),n=Math.max(5,e.length*.12|0),ix=[...e.keys()].filter(t=>e[t]>-95).sort((a,b)=>e[a]-e[b]).slice(0,n);if(!ix.length)return null;
  const a=new Float32Array(N/2+1);for(const t of ix){const p=spec(x.subarray(t*HOP,t*HOP+WIN))[0];for(let k=0;k<a.length;k++)a[k]+=p[k]/ix.length}return a}
const LIFT=[.35,1,1,1,1,1,1,1,.9,.8,.7,.6,.5],o={cmn:1,rng:6,lo:1,wm:0,fl:7,ss:1.5};
function mfcc(S,w=1){const B=bank(w),T=S.length;let mx=-99;
  const L=S.map(p=>B.map(b=>{let s=0;for(const[k,v]of b)s+=p[k]*v;s=Math.log(s+1e-9);if(s>mx)mx=s;return s}));
  const C=L.map(l=>dct.map((d,k)=>{let s=0;for(let m=0;m<NM;m++)s+=d[m]*Math.max(l[m],mx-o.fl);return s*LIFT[k]}));
  // 每個音框的響度權重（母音大、氣音與靜音小），讓母音主導比對結果
  const E=L.map(l=>Math.max(...l)),W=E.map(e=>Math.max(0,1-(mx-e)/o.rng)),sw=W.reduce((a,b)=>a+b,0)||1;
  const mean=new Float32Array(NC);C.forEach((c,t)=>{for(let k=0;k<NC;k++)mean[k]+=c[k]*(o.wm?W[t]/sw:1/T)});
  return C.map((c,t)=>{const f=new Float32Array(NC+1);for(let k=0;k<NC;k++)f[k]=c[k]-mean[k]*(k?o.cmn:1);f[NC]=W[t];return f})}
// 動態時間校正（DTW）：講快講慢都能對齊
function dtw(a,b,path){const n=a.length,m=b.length,W=m+1,D=new Float64Array((n+1)*W).fill(1e9),K=path&&new Uint8Array((n+1)*W);D[0]=0;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){let d=0;const p=a[i-1],q=b[j-1];for(let k=0;k<NC;k++){const z=p[k]-q[k];d+=z*z}d=Math.sqrt(d)*(o.lo+(1-o.lo)*Math.max(p[NC],q[NC]));
    const x=D[(i-1)*W+j-1]+2*d,y=D[(i-1)*W+j]+d,z=D[i*W+j-1]+d;let v=x,c=0;if(y<v){v=y;c=1}if(z<v){v=z;c=2}D[i*W+j]=v;if(K)K[i*W+j]=c}
  const cost=D[n*W+m]/(n+m);if(!K)return cost;
  const P=[];let i=n,j=m;while(i>0&&j>0){P.push([i-1,j-1]);const c=K[i*W+j];if(c===0){i--;j--}else if(c===1)i--;else j--}return{cost,path:P.reverse()}}
const WARPS=[.88,.96,1.04,1.12,1.2,1.28];
function near(f,refs){const d=refs.map(r=>dtw(f,r)).sort((a,b)=>a-b);return(d[0]+d[1]+(d[2]??d[1]))/3}
// 決鬥：錄音同時跟「目標字」與「易混字」的多位示範者比，看比較像哪一個
function duel(S,A,B){let r={a:1e9,b:1e9,w:1};
  for(const w of WARPS){const f=mfcc(S,w),a=near(f,A),b=near(f,B);if(Math.min(a,b)<Math.min(r.a,r.b))r={a,b,w}}
  return{...r,margin:(r.b-r.a)/(r.a+r.b)}}
function match(S,A){let r={a:1e9,w:1};for(const w of WARPS){const f=mfcc(S,w),a=near(f,A);if(a<r.a)r={a,w,f}}return r}
return{SR,HOP,NC,o,fft,resample,env,trim,noiseOf,spec,mfcc,dtw,duel,match}})();
// ===== 語調與節奏 =====
const PROS=(()=>{
// 每 10ms 一個音高（半音），沒有聲帶振動的地方是 NaN
function pitch(x){const n=x.length>>1,y=new Float32Array(n);for(let i=0;i<n;i++)y[i]=(x[2*i]+x[2*i+1])/2;
  const H=80,W=320,LO=17,HI=115,T=Math.max(1,Math.floor((x.length-400)/160)+1),o=new Float32Array(T).fill(NaN),E=[];let pk=0;
  for(let t=0;t<T;t++){let e=0;for(let i=0;i<W;i++)e+=(y[t*H+i]||0)**2;E.push(e);pk=Math.max(pk,e)}
  for(let t=0;t<T;t++){if(E[t]<pk*.003)continue;const s=t*H,r=[];let best=0;
    for(let L=LO;L<=HI;L++){let c=0,q=0;for(let i=0;i<W;i+=2){const a=y[s+i]||0,b=y[s+i+L]||0;c+=a*b;q+=a*a+b*b}const v=2*c/(q+1e-9);r[L]=v;if(v>best)best=v}
    if(best<.6)continue;for(let L=LO+1;L<HI;L++)if(r[L]>best*.9&&r[L]>=r[L-1]&&r[L]>=r[L+1]){o[t]=12*Math.log2(8000/L);break}}
  const m=[...o].filter(v=>v===v).sort((a,b)=>a-b);if(!m.length)return o;const md=m[m.length>>1];
  for(let t=0;t<T;t++)if(o[t]===o[t]){let v=o[t]-md;while(v>9)v-=12;while(v<-9)v+=12;o[t]=v}
  return o.map((v,t)=>{const w=[...o.slice(Math.max(0,t-3),t+4)].filter(z=>z===z).sort((a,b)=>a-b);return v===v&&w.length>3?w[w.length>>1]:NaN})}
function loud(x){const e=DSP.env(x),mx=Math.max(...e);return Array.from(e,(_,t)=>{let s=0,c=0;for(let j=Math.max(0,t-3);j<=Math.min(e.length-1,t+3);j++){s+=Math.max(0,e[j]-mx+32)/32;c++}return s/c})}
const corr=(a,b)=>{const n=a.length;if(n<8)return 0;let x=0,y=0;for(let i=0;i<n;i++){x+=a[i]/n;y+=b[i]/n}let c=0,p=0,q=0;for(let i=0;i<n;i++){const u=a[i]-x,v=b[i]-y;c+=u*v;p+=u*u;q+=v*v}return c/Math.sqrt(p*q+1e-6)};
// 節奏：把兩段拉到一樣長，看「哪裡重、哪裡停」是否重疊（容許整體前後偏一點）
function rhythm(A,B){const N=120,rs=(v,s)=>Array.from({length:N},(_,i)=>v[Math.round((i/(N-1)+s)*(v.length-1))]||0),b=rs(B,0);let m=-1;for(let s=-.08;s<=.081;s+=.02)m=Math.max(m,corr(rs(A,s),b));return m}
// 語調：先用發音內容對齊時間，再比較音高起伏的走向
function tune(pa,pb,path){const a=[],b=[];for(const[i,j]of path)if(pa[i]===pa[i]&&pb[j]===pb[j]){a.push(pa[i]);b.push(pb[j])}return{c:corr(a,b),n:a.length/path.length}}
return{pitch,loud,rhythm,tune}})();
// ===== 離線語音辨識（zipformer 3.3M，Apache-2.0，全程在瀏覽器內執行，不上傳） =====
const ASR=(()=>{
const N=512,WIN=400,HOP=160,NB=80,mel=f=>1127*Math.log(1+f/700);
const pov=Float64Array.from({length:WIN},(_,i)=>(.5-.5*Math.cos(2*Math.PI*i/(WIN-1)))**.85);
const banks=(()=>{const lo=mel(20),hi=mel(7600),d=(hi-lo)/(NB+1);return Array.from({length:NB},(_,m)=>{const a=lo+m*d,r=[];for(let k=0;k<N/2;k++){const z=mel(k*16000/N);if(z>a&&z<a+2*d)r.push([k,z<=a+d?(z-a)/d:(a+2*d-z)/d])}return r})})();
function fbank(x){const T=Math.floor((x.length+HOP/2)/HOP),o=[],L=x.length,at=i=>{while(i<0||i>=L)i=i<0?-i-1:2*L-1-i;return x[i]};
  for(let t=0;t<T;t++){const s=t*HOP+HOP/2-WIN/2,f=new Float64Array(WIN);let m=0;for(let i=0;i<WIN;i++){f[i]=at(s+i);m+=f[i]/WIN}
    for(let i=0;i<WIN;i++)f[i]-=m;for(let i=WIN-1;i>0;i--)f[i]-=.97*f[i-1];f[0]-=.97*f[0];
    const re=new Float32Array(N),im=new Float32Array(N);for(let i=0;i<WIN;i++)re[i]=f[i]*pov[i];DSP.fft(re,im);
    const v=new Float32Array(NB);for(let b=0;b<NB;b++){let e=0;for(const[k,w]of banks[b])e+=w*(re[k]*re[k]+im[k]*im[k]);v[b]=Math.log(Math.max(e,1.1920929e-7))}o.push(v)}return o}
let ort,E,D,J,meta;
async function init(o,m,parts){ort=o;meta=m;const opt={executionProviders:[typeof window==='undefined'?'cpu':'wasm'],graphOptimizationLevel:'all'};E=await ort.InferenceSession.create(parts[0],opt);D=await ort.InferenceSession.create(parts[1],opt);J=await ort.InferenceSession.create(parts[2],opt)}
const big=v=>new ort.Tensor('int64',BigInt64Array.from(v,BigInt),[1,v.length]);
// 16kHz 錄音 → 聽到的英文（大寫、含空格）
async function hear(x){let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));const y=new Float32Array(x.length+4800+9600);for(let i=0;i<x.length;i++)y[i+4800]=x[i]/(pk||1)*.6;
  const F=fbank(y),st={};for(const[n,s,t]of meta.states){const c=s.reduce((a,b)=>a*b,1);st[n]=new ort.Tensor(t,t==='int64'?new BigInt64Array(c):new Float32Array(c),s)}
  const ctx=[-1,0],out=[];let dec=(await D.run({y:big(ctx)})).decoder_out;
  for(let p=0;p+45<=F.length;p+=32){const a=new Float32Array(45*80);for(let t=0;t<45;t++)a.set(F[p+t],t*80);
    const r=await E.run({x:new ort.Tensor('float32',a,[1,45,80]),...st});for(const[n]of meta.states)st[n]=r['new_'+n];
    const e=r.encoder_out,[,T,C]=e.dims;for(let t=0;t<T;t++){const g=(await J.run({encoder_out:new ort.Tensor('float32',e.data.slice(t*C,t*C+C),[1,C]),decoder_out:dec})).logit.data;let b=0;for(let i=1;i<g.length;i++)if(g[i]>g[b])b=i;
      if(b>2){out.push(b);ctx.push(b);dec=(await D.run({y:big(ctx.slice(-2))})).decoder_out}}}
  return out.map(i=>meta.tokens[i]).join('').replace(/▁/g,' ').trim()}
return{init,hear,ready:()=>!!J}})();
// 最長共同片段比對（0–1），容許部分字聽錯
function alike(a,b){const m=(a,b)=>{if(!a||!b)return 0;let best=0,x=0,y=0;const p=new Uint8Array(b.length+1);for(let i=0;i<a.length;i++)for(let j=b.length-1;j>=0;j--){p[j+1]=a[i]===b[j]?p[j]+1:0;if(p[j+1]>best){best=p[j+1];x=i-best+1;y=j-best+1}}return best?best+m(a.slice(0,x),b.slice(0,y))+m(a.slice(x+best),b.slice(y+best)):0};return a||b?2*m(a,b)/(a.length+b.length):0}
const plain=t=>t.toLowerCase().replace(/mister|mr\./g,'mr').replace(/[^a-z]/g,'');
// 一次沒聽出來，就換說話速度、縮短停頓再聽；只要有一次聽出來就算
async function hearFor(x,texts,k,rule){const quick=(x,r)=>DSP.resample(x,DSP.SR*r);
  const squeeze=x=>{const e=DSP.env(x),mx=Math.max(...e),o=[];let q=0;for(let t=0;t<e.length;t++){q=e[t]<mx-32?q+1:0;if(q<=12)for(let i=0;i<160;i++)o.push(x[t*160+i])}return Float32Array.from(o)};
  let best={v:-1,h:'',pass:false};for(const f of[x=>x,x=>squeeze(x),x=>quick(squeeze(x),1.18)]){const h=await ASR.hear(f(x)),p=plain(h),al=texts.map(t=>alike(t,p)),v=al[k],rank=al.filter(z=>z>v).length,pass=v>=rule[0]||(rank<2&&v>=rule[1]);if(v>best.v||pass)best={v,h,pass};if(pass)break}return best}
