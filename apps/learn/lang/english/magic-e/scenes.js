// ===== 場景插圖（原創 SVG，座標 640×360） =====
const SC=(()=>{
const L=(x1,y1,x2,y2,c,w=11)=>`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const C=(x,y,r,f,e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const E=(x,y,a,b,f,e='')=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${e}/>`;
const P=(d,f,e='')=>`<path d="${d}" fill="${f}" ${e}/>`;
const mouth=(x,y,on,f='#7b1f2b')=>on?`<g transform="translate(${x} ${y})"><g class="talk"><ellipse rx="9" ry="8" fill="${f}"/><ellipse cy="4" rx="5" ry="3" fill="#f28b82"/></g></g>`:`<path d="M${x-8} ${y-2}q8 8 16 0" stroke="${f}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const hairs={
 short:c=>P('M-36-128c-4-34 18-48 38-46 24 0 38 18 34 46-8-14-18-20-30-20-14 6-30 6-42 20z',c),
 bun:c=>C(26,-166,14,c)+P('M-37-116c-6-44 14-58 38-58 26 0 40 20 36 58-4-20-14-30-24-34-16 8-40 8-50 34z',c),
 pony:c=>P('M30-150q34 0 30 46-14-6-24-26z',c)+P('M-37-118c-4-42 16-56 38-56s40 16 36 54c-8-16-18-26-28-28-14 8-38 8-46 30z',c),
 braids:c=>L(-36,-122,-44,-84,c,13)+L(36,-122,44,-84,c,13)+P('M-37-120c-4-40 16-54 38-54s40 14 36 54c-6-18-22-28-36-28s-32 10-38 28z',c),
 curly:c=>[-30,-16,0,16,30].map((x,i)=>C(x,-150-(2-Math.abs(i-2))*8,15,c)).join('')+C(-35,-134,10,c)+C(35,-134,10,c),
 helmet:c=>P('M-39-128c0-36 18-48 39-48s39 12 39 48z',c)+L(-34,-128,34,-128,'#23422f',5)+L(-10,-170,-14,-134,'#fff',4)+L(10,-170,14,-134,'#fff',4),
 beanie:c=>C(0,-184,10,'#fff')+P('M-38-130c-2-36 16-50 38-50s40 14 38 50z',c)+`<rect x="-41" y="-140" width="82" height="16" rx="8" fill="#fff" opacity=".85"/>`,
 long:c=>P('M-40-76c-8-70 4-98 40-98s48 28 40 98q-14 4-20-6v-52q-22-2-34-18-6 14-14 20v50q-4 10-12 6z',c)};
// 人物：腳底在 (x,y)
const kid=(x,y,s,o={})=>{const{skin='#ffd9b8',hair='short',hc='#2b1a16',shirt='#4aa3df',pants='#37474f',shoe='#c8322b',l=[-44,-48],r=[44,-48],talk=0,cls='',ex='',pre='',legs=1,flip=1}=o;
return`<g transform="translate(${x} ${y}) scale(${s*flip} ${s})"><g class="${cls}">${pre}${legs?L(-13,-36,-14,-6,pants,17)+L(13,-36,14,-6,pants,17)+E(-18,-2,14,7,shoe)+E(18,-2,14,7,shoe):''}
<rect x="-28" y="-94" width="56" height="62" rx="18" fill="${shirt}"/>${hair==='long'?hairs.long(hc):''}${C(0,-126,36,skin)}${C(-36,-122,7,skin)}${C(36,-122,7,skin)}${hair==='long'?P('M-37-122c-2-36 14-50 38-50s38 16 36 50c-10-6-18-14-22-26-16 14-34 18-52 26z',hc):hairs[hair](hc)}
<g class="eyes">${C(-13,-122,4.5,'#2a0d12')}${C(13,-122,4.5,'#2a0d12')}</g>${E(-23,-110,6,4,'#f7a08d')}${E(23,-110,6,4,'#f7a08d')}${mouth(0,-105,talk)}
${L(-24,-82,...l,shirt,13)}${L(24,-82,...r,shirt,13)}${C(...l,8,skin)}${C(...r,8,skin)}${ex}</g></g>`};
const mole=(x,y,s,o={})=>{const{talk=0,girl=0,flip=1,ex='',arm=[52,-78],cls=''}=o,b='#7a4a2b';
return`<g transform="translate(${x} ${y}) scale(${s*flip} ${s})"><g class="${cls}">${E(0,-62,46,64,b)}${E(4,-52,28,46,'#e8c79b')}${E(0,-130,40,38,b)}${C(-26,-162,9,b)}${C(22,-164,9,b)}
${E(24,-120,24,17,'#e8c79b')}${E(46,-126,9,7,'#f28b9b')}${C(4,-140,5,'#1d0d08')}${C(26,-142,5,'#1d0d08')}${girl?L(0,-148,-5,-153,'#1d0d08',3)+L(24,-150,22,-156,'#1d0d08',3):''}
<g transform="translate(24 -109) scale(.8)">${mouth(0,0,talk)}</g>${talk?'':''}
${girl?[0,72,144,216,288].map(a=>`<circle r="7" cx="0" cy="-9" fill="#fff" transform="translate(-20 -166) rotate(${a})"/>`).join('')+C(-20,-166,6,'#ffc933'):P('M8-94l-20-11v22zM8-94l20-11v22z','#c8322b')+C(8,-94,5,'#8d1620')}
${L(16,-78,...arm,b,16)}${C(...arm,10,'#f2b79b')}${L(-28,-76,-40,-44,b,16)}${E(-20,-2,22,9,'#f2b79b')}${E(22,-2,22,9,'#f2b79b')}${ex}</g></g>`};
const rose=(x,y,r=0,s=1)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${L(0,0,0,46,'#2f7d3b',4)}${P('M0 26q16-14 20-2-8 10-20 2z','#2f7d3b')}${C(0,-6,15,'#d31f3a')}${P('M-9-8q9-12 18 0-6 12-14 6-4-6 4-8','none','stroke="#8d0f24" stroke-width="3"')}</g>`;
const tree=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">${P('M-13 0q6-50 2-90h22q-4 40 4 90z','#8a5a34')}${C(-34,-104,36,'#3f9a4d')}${C(34,-104,36,'#3f9a4d')}${C(0,-136,44,'#4fb05c')}</g>`;
const sky=(a='#9bdcf5',g='#8fcf62')=>`<rect width="640" height="360" fill="${a}"/>${P('M0 270q160-40 330-14t310-6v110H0z',g)}`;
const cloud=(x,y,s=1)=>`<g class="drift" transform="translate(${x} ${y}) scale(${s})">${E(0,0,44,16,'#fff')}${C(-14,-10,18,'#fff')}${C(14,-14,22,'#fff')}</g>`;
const sun=C(570,62,34,'#ffd94a');
const mike={shirt:'#1fa39a',pants:'#27506b'};
const wheel=(x,y)=>`<g transform="translate(${x} ${y})"><g class="spin">${C(0,0,34,'none','stroke="#222" stroke-width="8"')}${[0,60,120].map(a=>`<path d="M-32 0H32" stroke="#999" stroke-width="2" transform="rotate(${a})"/>`).join('')}</g></g>`;
const bee=(x,y)=>`<g class="buzz"><g transform="translate(${x} ${y})">${E(-3,-12,9,12,'#e8f7ff')}${E(9,-12,9,12,'#e8f7ff')}${E(0,0,18,12,'#ffc933')}${L(-5,-9,-5,9,'#2a0d12',5)}${L(5,-9,5,9,'#2a0d12',5)}${C(13,-2,2.4,'#2a0d12')}</g></g>`;
const snow=[...Array(22)].map((_,i)=>C(i*97%640,i*53%330,3+i%3,'#fff',`class="snow" style="animation-delay:-${i*.37%5}s"`)).join('');
const duke=(x,y,s,o)=>kid(x,y,s,{hair:'beanie',hc:'#2563c9',shirt:'#2f9e8f',pants:'#34495e',ex:L(-22,-90,22,-90,'#ffc933',13),...o});
const june=(x,y,s,o)=>kid(x,y,s,{hair:'beanie',hc:'#e2477c',shirt:'#8e4ec6',pants:'#3f6ea5',pre:L(-34,-116,-40,-80,'#5a2d1a',14)+L(34,-116,40,-80,'#5a2d1a',14),...o});
const snowSky=`<rect width="640" height="360" fill="#7fb8e6"/>${P('M0 200q120-70 240-10t400-50v220H0z','#d6ecfb')}${P('M0 290q200-50 640-10v80H0z','#fff')}`;
const bars=(who)=>{const t=k=>who===k?1:0;const up=(x,o)=>kid(x,268,.86,{l:[-30,-168],r:[30,-168],cls:'swing',...o});
return sky('#ffe08a','#9ccf5a')+cloud(90,60)+cloud(500,50,.8)+
 kid(82,322,.95,{hair:'pony',hc:'#5a2d1a',shirt:'#ef5a8c',pants:'#ef5a8c',shoe:'#fff',talk:t('Eve'),r:[52,-96]})+
 up(212,{hair:'curly',hc:'#23130d',skin:'#9a6239',shirt:'#7b52c7',pants:'#e2582c',talk:t('Pete')})+
 up(322,{hc:'#5a2d1a',shirt:'#2d8fd5',pants:'#1f4c78',talk:t('Steve')})+
 `<g transform="rotate(180 430 200)">${kid(430,276,.86,{hair:'braids',hc:'#e0a52e',shirt:'#d63a3a',pants:'#1f6b62',talk:t('Kim'),l:[-46,-120],r:[46,-120],cls:'swing'})}</g>`+
 up(540,{hair:'braids',hc:'#a23c12',shirt:'#ffb52e',pants:'#53408a',talk:t('Amy')})+
 L(150,122,606,122,'#8a5a34',12)+L(152,122,144,330,'#8a5a34',14)+L(604,122,612,330,'#8a5a34',14)+`<g class="bump"><path transform="translate(${{Eve:'82 128',Pete:'212 300',Steve:'322 300',Kim:'430 300',Amy:'540 300'}[who]}) scale(1 ${who==='Eve'?-1:1})" d="M0 0l22 26h-12v16h-20v-16h-12z" fill="#c8322b" stroke="#fff" stroke-width="4"/></g>`+bee(398,52)+bee(452,80)+bee(350,84)};
return{
i1:()=>`<rect width="640" height="360" fill="#ffd166"/><rect y="280" width="640" height="80" fill="#e79b3c"/>${[60,150,240,400,490,580].map((x,i)=>P(`M${x-45} 0h90l-45 46z`,['#c8322b','#2d8fd5','#3f9a4d'][i%3])).join('')}<g class="bob">${L(520,190,508,290,'#8d1620',2)}${E(520,140,44,52,'#c8322b')}<text x="520" y="160" font-size="56" font-weight="700" text-anchor="middle" fill="#fff">5</text></g>${kid(300,330,1.45,{...mike,cls:'bob',l:[-34,-52],r:[34,-52],ex:`<rect x="-46" y="-62" width="92" height="30" rx="8" fill="#fff"/><rect x="-46" y="-48" width="92" height="9" fill="#ef5a8c"/>${[-32,-16,0,16,32].map(x=>L(x,-64,x,-78,'#2d8fd5',5)+`<g class="flame">${E(x,-86,4,7,'#ff7a1a')}</g>`).join('')}`})}`,
i2:()=>`<rect width="640" height="360" fill="#bfe3d0"/><rect y="290" width="640" height="70" fill="#b98556"/>${C(330,90,54,'#fff','stroke="#c8322b" stroke-width="9"')}${L(330,90,330,56,'#2a0d12',6)}${L(330,90,302,90,'#2a0d12',6)}${C(330,90,5,'#2a0d12')}<g class="bob">${E(116,96,100,66,'#fff')}${C(182,170,12,'#fff')}${C(200,194,7,'#fff')}${P('M50 122q70-26 134 0-10 24-68 26-56-2-66-26z','#8fcf62')}${tree(80,126,.42)}${L(118,126,128,76,'#c8322b',5)}${L(150,126,128,76,'#c8322b',5)}${P('M128 76q34 4 42 48l-10 2q-6-34-34-40z','#2d8fd5')}</g>${kid(236,330,1.2,{...mike,talk:1,r:[50,-128],cls:'bob'})}${kid(480,336,1.45,{hair:'bun',hc:'#8a5a34',shirt:'#5b8c2a',pants:'#5b4636'})}`,
i3:()=>sky()+sun+cloud(120,60)+`<g class="pass">${tree(90,280)}${tree(470,280,1.1)}${tree(730,280)}</g>`+P('M0 318h640v42H0z','#c9a56b')+`<g class="bump">${wheel(256,300)}${wheel(384,300)}${L(256,300,300,244,'#c8322b',8)}${L(300,244,362,244,'#c8322b',8)}${L(362,236,384,300,'#c8322b',8)}${L(320,300,300,244,'#c8322b',8)}${L(320,300,362,244,'#c8322b',8)}${kid(306,276,1.05,{...mike,hair:'helmet',hc:'#3f9a4d',legs:0,l:[52,-36],r:[56,-40]})}${L(312,236,342,262,'#27506b',18)}${L(342,262,324,300,'#27506b',16)}${L(352,234,374,232,'#222',8)}</g>`,
i4:()=>sky()+cloud(480,60)+cloud(70,120,.7)+tree(590,280,.9)+`<g class="kite"><path d="M330 214Q290 150 226 96" stroke="#555" stroke-width="2" fill="none"/>${P('M170 40l76 10-20 46z','#ffc933')}${P('M170 40l56 56-34 26z','#c8322b')}${P('M170 40l22 82-40-12z','#2d8fd5')}${P('M192 122q-20 26 6 44t-10 44','none','stroke="#ef5a8c" stroke-width="7"')}</g>${kid(368,326,1.25,{...mike,cls:'bump',l:[-36,-116]})}`,
i5:()=>sky()+sun+`<g class="peek">${kid(120,316,.95,{hair:'braids',hc:'#5a2d1a',shirt:'#ef5a8c',pants:'#8e4ec6'})}</g><g class="peek b">${kid(560,316,.95,mike)}</g>${tree(182,326,1.55)}${tree(496,326,1.55)}${kid(336,340,1.15,{hair:'curly',hc:'#23130d',skin:'#9a6239',shirt:'#ffb52e',pants:'#1f6b62',l:[-15,-122],r:[15,-122],cls:'bob'})}<text x="336" y="122" font-size="44" font-weight="700" text-anchor="middle" fill="#c8322b">?</text>`,
o1:()=>`<rect width="640" height="360" fill="#ffcf8a"/>${C(560,80,40,'#ff8a3d')}${P('M0 230q180-50 330-10t310-20v160H0z','#a86f45')}${P('M330 262l30-104 78-34 100 28 38 110z','#8b8f98')}${P('M330 262l30-104 78-34-24 80-20 58z','#a9adb6')}${E(196,322,96,24,'#4a2a18')}<g class="dig">${mole(196,336,1.05,{arm:[48,-40]})}</g>${P('M92 322q104 44 208 0l10 38H80z','#8c5835')}<g class="dirt">${C(300,250,8,'#6b4128')}${C(322,226,6,'#6b4128')}${C(282,216,5,'#6b4128')}</g>`,
o2:()=>`<rect width="640" height="360" fill="#5b3420"/>${P('M40 360V170Q60 40 320 36t280 134v190z','#c98a52')}<rect x="60" y="308" width="520" height="52" fill="#8a5a34"/>${C(320,92,24,'#ffe08a')}${L(320,40,320,70,'#2a0d12',4)}<rect x="270" y="196" width="96" height="112" rx="46" fill="#7a2f1d"/>${C(350,256,5,'#ffc933')}${mole(180,330,1.25,{talk:1,cls:'bob',ex:rose(56,-108,14)})}${mole(470,330,1.18,{girl:1,flip:-1})}`,
o3:()=>`<rect width="640" height="360" fill="#5b3420"/>${P('M20 360V160Q60 30 320 26t300 134v200z','#e6a86a')}<rect x="30" y="322" width="580" height="40" fill="#8a5a34"/>${mole(196,344,1.55,{arm:[62,-96],ex:rose(70,-118,24,1.1)})}${mole(456,344,1.5,{girl:1,flip:-1,arm:[40,-60]})}`,
o4:()=>`<rect width="640" height="360" fill="#f7a8b8"/>${C(320,220,190,'#fbd0d8')}${mole(310,372,1.85,{girl:1,talk:1,cls:'bob',arm:[44,-66],ex:rose(48,-96,10,1.1)})}${[[120,90,1.5],[520,80,1.9],[560,210,1.1],[90,220,1.1]].map(([x,y,s])=>`<g class="bob"><path transform="translate(${x} ${y}) scale(${s})" d="M0 14C-30-6-14-26 0-12 14-26 30-6 0 14z" fill="#d31f3a"/></g>`).join('')}`,
u1:()=>snowSky+june(230,334,1.45,{cls:'bob',r:[52,-60]})+duke(410,334,1.45,{cls:'bob',l:[-52,-60]})+snow,
u2:()=>`<rect width="640" height="360" fill="#7fb8e6"/>${P('M0 90q300 60 640 250v20H0z','#fff')}${P('M0 150q280 60 560 210H0z','#d6ecfb')}<g class="slide"><g transform="rotate(24 330 210)">${june(290,226,1,{legs:0,l:[-46,-150],r:[46,-150]})}${duke(376,226,1,{legs:0,l:[-46,-150],r:[46,-150]})}${E(332,222,128,38,'#ff8a3d')}${E(332,212,92,18,'#c85a14')}<rect x="270" y="222" width="24" height="34" fill="#fff" opacity=".8"/><rect x="372" y="222" width="24" height="34" fill="#fff" opacity=".8"/></g></g>`+snow,
u3:()=>snowSky+kid(320,400,2.1,{hair:'long',hc:'#a8683a',shirt:'#1f4c78',talk:1,cls:'bob',r:[52,-124],ex:L(-22,-90,22,-90,'#fff',15)+L(52,-124,52,-146,'#ffd9b8',7)})+snow,
u4:()=>snowSky+duke(220,372,1.8,{talk:1,cls:'bob',l:[-46,-140],r:[42,-140]})+june(430,372,1.8,{talk:1,cls:'bob',l:[-42,-140],r:[46,-140]})+snow,
e1:()=>bars('Eve'),e2:()=>bars('Pete'),e3:()=>bars('Steve'),e4:()=>bars('Kim'),e5:()=>bars('Amy')}})();
