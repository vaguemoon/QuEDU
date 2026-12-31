/* units.js — 魔法 e 配音劇場的教材內容與關卡定義（遊戲和後台全班總覽共用）
 * 要加單元就改這裡（示範音在 data/clips.json）。
 * 12 關＝4 單元 × 3 項（0 試音、1 選字、2 配音）。
 */
var ME_UNITS=[
{id:'i_e',v:'i',name:'Mike 五歲了',snd:'i 唸自己的名字，像「愛」',poster:'i3',pairs:[['bit','bite'],['fin','fine'],['kit','kite'],['pin','pine'],['rid','ride']],spell:['five','like','time','dive','bride'],
 lines:[['i1','旁白','Mike is five.'],['i2','Mike',"It's time to go to the park."],['i3','旁白','He likes to ride a bike.'],['i4','旁白','He likes to fly a kite.'],['i5','旁白','He likes to play hide and seek.']]},
{id:'o_e',v:'o',name:'鼴鼠先生回家',snd:'o 唸自己的名字，像「歐」',poster:'o3',pairs:[['cod','code'],['cop','cope'],['hop','hope'],['rob','robe'],['not','note']],spell:['home','nose','rose','stone','broke'],
 lines:[['o1','旁白','Mr. Mole dug a hole by a stone.'],['o2','Mr. Mole','Welcome home!'],['o3','旁白','He held a rose close to her nose.'],['o4','Mrs. Mole','Thank you, my dear.']]},
{id:'u_e',v:'u',name:'雪地滑滑樂',snd:'u 唸「you」或「oo」',poster:'u2',pairs:[['cut','cute'],['cub','cube'],['shut','shute'],['tub','tube'],['us','use']],spell:['June','mute','pure','fuse','tune'],
 lines:[['u1','旁白','Duke and June are cute.'],['u2','旁白','They like to slide down in a huge tube.'],['u3','Mom','One more time?'],['u4','Duke 和 June','Sure!']]},
{id:'e_e',v:'e',name:'單槓上的新朋友',snd:'e 唸自己的名字，像「一」',poster:'e1',pairs:[['tap','tape'],['kit','kite'],['not','note'],['cut','cute'],['pet','Pete']],spell:['Pete','Eve','Steve','these','theme'],
 lines:[['e1','Eve',"Hello, I'm Eve. What's your name?"],['e2','Pete',"Hi, I'm Pete."],['e3','Steve',"I'm Steve."],['e4','倒掛的女孩','What are these?'],['e5','綁辮子的女孩','They are bees.']]}];
var ME_ACTS=['試音','選字','配音'];
/* 每一關要過幾題：試音＝字組數、選字＝單字數＋3（題目每次隨機，記最好的一次）、配音＝句數 */
function meGoal(u,a){return a===0?u.pairs.length:a===1?u.spell.length+3:u.lines.length}
/* 這一關過了幾題（prog 格式：{i_e:{0:[字],1:最佳題數,2:[句子代號]}}） */
function meGot(prog,u,a){var v=prog&&prog[u.id]&&prog[u.id][a];return Math.min(meGoal(u,a),a===1?(v||0):new Set(v||[]).size)}
function mePassedCount(prog){var n=0;ME_UNITS.forEach(function(u){[0,1,2].forEach(function(a){if(meGot(prog,u,a)>=meGoal(u,a))n++})});return n}
