import{Go as e}from"./index-C_FsaZaa.js";import{t}from"./spring-CQnnl4_X.js";var n=`
uniform vec4 uBody;   // 转向（0 是脸朝着我们），伸展（-1 缩着，1 伸开），前后仰，趴下去多少
uniform vec4 uHead;   // 左右看，抬头，歪头，闭眼
uniform vec4 uEars;   // 左耳往后倒、往外张，右耳往后倒、往外张
uniform vec4 uKind;   // 耳朵多长，头多大，呼吸，后脚立起来多少
uniform float uCoat;  // 下雨天穿的小雨衣
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
float limb(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 q = p - a, d = b - a; float t = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * t) - mix(r1, r2, t); }
vec3 gHead; mat2 gYaw, gPitch, gRoll;
void prepare() {
  float s = uBody.w, e = uBody.y, up = uKind.w;
  gHead = mix(vec3(0., .74, .16), vec3(0., .31, .4), s) + vec3(0., -.05, .09) * e * (1. - s) + vec3(0., .16, -.05) * up + vec3(0., uKind.z * .012, 0.);
  gHead.yz = rot(-uBody.z) * (gHead.yz - vec2(.3, 0.)) + vec2(.3, 0.);
  gYaw = rot(-uHead.x); gPitch = rot(-uHead.y - uBody.z * .3); gRoll = rot(uHead.z);
}
/** 到头自己的坐标里去 */
vec3 toHead(vec3 p) { p -= gHead; p.xz = gYaw * p.xz; p.yz = gPitch * p.yz; p.xy = gRoll * p.xy; return p / uKind.y; }
float torso(vec3 p) {
  float s = uBody.w, e = uBody.y, up = uKind.w, w = uKind.z * .012;
  p.yz = rot(uBody.z) * (p.yz - vec2(.3, 0.)) + vec2(.3, 0.);
  vec3 m = vec3(abs(p.x), p.yz), q = p - mix(vec3(0., .32, -.08), vec3(0., .2, -.1), s) - vec3(0., .05, 0.) * up;
  // 身子：坐着像一颗蛋，前高后低；趴下来摊平
  q.yz = rot(mix(.34, .03, s) - e * .2 * (1. - s) - up * .2) * q.yz;
  float d = egg(q, mix(vec3(.262, .35, .285), vec3(.29, .225, .42), s) + vec3(-.02, -.045, .1) * e + vec3(w, w, w));
  // 胸口一团毛
  d = smin(d, length(p - mix(vec3(0., .47, .1), vec3(0., .17, .22), s) - vec3(0., .1, -.03) * up) - mix(.185, .165, s) - w, .2);
  // 后腿鼓在两边，脚往前伸着
  d = smin(d, egg(m - mix(vec3(.175, .19, -.03), vec3(.2, .15, -.24), s) - vec3(0., 0., -.1) * e, vec3(.125, .185, .19)), .08);
  d = smin(d, egg(m - mix(vec3(.165, .042, .19), vec3(.19, .04, .02), s) - vec3(0., 0., -.34) * max(e, 0.), vec3(.06, .046, .15)), .04);
  // 前爪
  vec3 paw = mix(vec3(.078, .045, .265), vec3(.09, .04, .42), s) + vec3(0., .02, .16) * max(e, 0.) + vec3(-.012, .42, .02) * up;
  d = smin(d, limb(m, mix(vec3(.1, .4, .17), vec3(.11, .14, .22), s) + vec3(0., .1, 0.) * up, paw, .07, .05), .06);
  // 尾巴
  return smin(d, length(p - mix(vec3(0., .16, -.36), vec3(0., .17, -.52), s) - vec3(0., .02, -.1) * e) - .098, .035);
}
float skull(vec3 h) {
  vec3 m = vec3(abs(h.x), h.yz);
  float d = egg(h, vec3(.212, .19, .205));
  d = smin(d, length(m - vec3(.072, -.062, .125)) - .1, .09);
  return smin(d, egg(h - vec3(0., -.05, .205), vec3(.055, .046, .05)), .06);
}
/** 一只耳朵，根在原点。side 是 -1 左、1 右 */
vec3 toEar(vec3 h, float side, vec2 a) {
  vec3 q = h - vec3(side * .078, .155, -.035);
  q.xy = rot(-a.y * side) * q.xy;
  q.yz = rot(-a.x) * q.yz;
  // 越往上越往后弯一点，软的
  q.z += q.y * q.y * .22;
  return vec3(q.x * side, q.yz);
}
float ear(vec3 q) { return egg(q - vec3(0., uKind.x * .5, 0.), vec3(.074, uKind.x * .56, .038)); }
/** 雨衣盖住的地方：脖子以下，下摆是波浪 */
float coat(vec3 p) { return uCoat * smoothstep(.15, .19, p.y + .012 * sin(atan(p.x, p.z) * 9.)) * smoothstep(.62, .57, p.y - p.z * .12); }
float map(vec3 p) {
  vec3 h = toHead(p);
  float body = torso(p) - (uCoat > 0. ? coat(p) * .026 : 0.), d = smin(body, skull(h) * uKind.y, mix(.1, .05, uCoat));
  if (h.y > -.1 || uBody.w > .1) { d = smin(d, ear(toEar(h, -1., uEars.xy)) * uKind.y, .022); d = smin(d, ear(toEar(h, 1., uEars.zw)) * uKind.y, .022); }
  return d;
}
vec3 normalAt(vec3 p) { vec2 e = vec2(.0035, -.0035); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
float grain(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float wool(vec3 p) { vec3 f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(grain(p), grain(p + o.yxx), f.x), mix(grain(p + o.xyx), grain(p + o.yyx), f.x), f.y), mix(mix(grain(p + o.xxy), grain(p + o.yxy), f.x), mix(grain(p + o.xyy), grain(p + o.yyy), f.x), f.y), f.z); }
/** 这一点是什么颜色。shine 是眼睛里的光，glow 是有多透 */
vec3 paint(vec3 p, vec3 n, out float shine, out float thin) {
  vec3 h = toHead(p), l = toEar(h, -1., uEars.xy), r = toEar(h, 1., uEars.zw), m = vec3(abs(h.x), h.yz);
  float len = uKind.x, dl = ear(l), dr = ear(r), dh = skull(h), k = smoothstep(.03, -.01, min(dl, dr) - min(dh, torso(p)));
  vec3 fur = mix(vec3(.8, .74, .68), vec3(.95, .915, .87), smoothstep(.0, .5, p.y)), e = dl < dr ? l : r;
  // 肚子、尾巴、嘴边更白
  fur = mix(fur, vec3(1., .98, .95), max(smoothstep(.16, .07, length(p - mix(vec3(0., .16, -.38), vec3(0., .17, -.54), uBody.w))), smoothstep(.17, .05, length(h - vec3(0., -.06, .2)))));
  shine = 0.; thin = k;
  float worn = uCoat > 0. && dh > .02 ? coat(p) * (1. - k) : 0.;
  if (worn > .01) { float hem = smoothstep(.055, .02, abs(p.y - .2)); fur = mix(fur, mix(vec3(.96, .62, .7), vec3(1., .82, .85), max(hem, smoothstep(.02, .012, abs(p.x)) * step(0., p.z))), worn); thin = max(thin, worn * .5); }
  // 耳朵：尖上带着两个人的颜色，里面是粉的
  float up = clamp(e.y / len, 0., 1.), rim_ = length((e.xy - vec2(.003, len * .51)) / vec2(.05, len * .455)), hollow = smoothstep(1.06, .9, rim_) * smoothstep(-.004, .006, e.z);
  vec3 dye = dl < dr ? vec3(.98, .7, .2) : vec3(.3, .6, .92);
  vec3 outer = mix(fur, dye, smoothstep(.12, .92, up) * .74), inner = mix(vec3(.96, .62, .6), mix(vec3(.96, .62, .6), dye, .45), up) * (.9 + .13 * smoothstep(.95, .3, rim_));
  fur = mix(fur, mix(outer, inner, hollow * .82), k);
  if (dh < .03 && k < .5) {
    // 腮上一点粉
    fur = mix(fur, vec3(.98, .7, .66), .5 * smoothstep(.075, .0, length((m - vec3(.135, -.045, .16)) * vec3(1., 1.2, 1.))));
    // 眼睛：睁开是圆的，闭上是一道弯弯的线
    vec3 c = m - vec3(.122, .016, .165);
    float shut = uHead.w, side = dot(c, normalize(vec3(-.78, 0., .62))), v = c.y + shut * side * side * 7. - shut * .012, tall = mix(.047, .0055, shut), eye = length(vec2(side / mix(.037, .043, shut), v / tall));
    float black = smoothstep(1.12, .9, eye) * step(0., c.z + .1);
    fur = mix(fur, vec3(.045, .022, .028), black);
    // 眼里的光总在左上角，两只眼睛一样
    float hx = h.x > 0. ? side : -side;
    shine = black * (1. - shut) * (smoothstep(.0145, .009, length(vec2(hx + .012, c.y - .017))) + .55 * smoothstep(.008, .0045, length(vec2(hx - .012, c.y + .016))));
    // 鼻子，和下面那个小小的人字
    vec3 q = h - vec3(0., -.022, .25);
    fur = mix(fur, vec3(.93, .47, .47), smoothstep(1.1, .8, length(vec2(q.x / (.026 + q.y * .5), q.y / .017))) * step(0., h.z));
    float lip = smoothstep(.0042, .002, abs(q.x)) * smoothstep(-.05, -.044, q.y) * step(q.y, -.012) + smoothstep(.0045, .002, abs(q.y + .046 + .006 * cos(min(abs(q.x) * 130., 3.14)))) * step(abs(q.x), .026);
    fur = mix(fur, vec3(.56, .33, .33), clamp(lip, 0., 1.) * .75 * step(.1, h.z));
  }
  return fur;
}
/** 从 ro 沿着 rd 走过去，返回最近的那一处有多远；near 是那里离它的毛有多远，碰到了就是 0 */
float march(vec3 ro, vec3 rd, out float near) {
  float t = .6, best = t; near = 1e3;
  for (int i = 0; i < 56; i++) { float d = map(ro + rd * t); if (d < near) { near = d; best = t; } if (d < .0018) { near = 0.; break; } t += d * (d < .09 ? .62 : .95); if (t > 3.9) break; }
  return best;
}
struct Fur { vec3 at, n, dye; float ao, shine, thin, cover; };
/** 画面上的一点（它自己的单位，脚下是 0），看过去是什么。view 里的 n 已经转回我们这边，z 朝我们 */
Fur look(vec2 at, float px) {
  prepare();
  vec3 ro = vec3(at, 2.2), rd = vec3(0., 0., -1.);
  // 我们比它高，往下看一点
  mat2 cam = rot(.1), turn = rot(-uBody.x);
  ro.yz = cam * (ro.yz - vec2(.5, 0.)) + vec2(.5, 0.); rd.yz = cam * rd.yz;
  ro.xz = turn * ro.xz; rd.xz = turn * rd.xz;
  float near, t = march(ro, rd, near);
  Fur f;
  // 边上是绒毛，不是一刀切
  f.cover = 1. - smoothstep(0., px * 1.6 + .006, near);
  if (f.cover < .01) return f;
  vec3 q = ro + rd * t, n = normalAt(q);
  n = normalize(n + (vec3(wool(q * 70.), wool(q * 70. + 9.), wool(q * 70. + 17.)) - .5) * .3 * smoothstep(.02, .006, px));
  f.dye = pow(paint(q, n, f.shine, f.thin), vec3(2.2));
  f.ao = 1.;
  for (int i = 1; i < 4; i++) { float s = float(i) * .06; f.ao -= max(s - map(q + n * s), 0.) * 2.6 / float(i + 1); }
  f.ao = clamp(f.ao, 0., 1.); f.at = q; f.n = n; f.n.xz = rot(uBody.x) * f.n.xz;
  return f;
}`,r={turn:[.5,.86],stretch:[.2,.6],tilt:[.22,.7],lie:[1,1],yaw:[.42,.8],pitch:[.5,.82],roll:[.55,.7],shut:[.09,1],lb:[.26,.5],lo:[.3,.5],rb:[.26,.5],ro:[.3,.5],stand:[.5,.62],sunk:[.7,.68],coat:[.6,1]},i={1:[.9,.5,1.3,1],2:[.64,.5,1.28,1],3:[.38,.52,1.22,.98],4:[.05,.54,1.16,.96],5:[.05,.57,1.12,1]},a=.4,o=(e,t,n)=>Math.max(t,Math.min(n,e)),s=class{constructor(n,a=0){e(this,`x`,0),e(this,`y`,0),e(this,`size`,1),e(this,`asleep`,!1),e(this,`home`,0),e(this,`calm`,!1),e(this,`onLand`,null),e(this,`s`,void 0),e(this,`kin`,i[4]),e(this,`stage`,4),e(this,`t`,0),e(this,`next`,1.6),e(this,`blink`,2),e(this,`todo`,[]),e(this,`hop`,null),e(this,`purr`,0),e(this,`wet`,!1),e(this,`setting`,!1),this.s=Object.fromEntries(Object.keys(r).map(e=>[e,new t(0,...r[e])])),this.home=a,this.grow(n,!0),this.s.turn.jump(a);for(let e of[`lb`,`rb`])this.s[e].jump(.1);for(let e of[`lo`,`ro`])this.s[e].jump(.14)}grow(e,t=!1){this.stage=e,this.kin=i[e],this.size=this.kin[3],this.s.sunk.target=this.kin[0],t&&this.s.sunk.jump(this.kin[0])}get pose(){let e=this.s,t=t=>e[t].value,n=Math.sin(this.t*(this.asleep?1.5:2.6))*(this.asleep?1.5:.7),[,r,i]=this.kin;return{body:[t(`turn`),o(t(`stretch`),-1,1.1),t(`tilt`),o(t(`lie`),0,1)],head:[t(`yaw`),t(`pitch`)+n*.012,t(`roll`),o(t(`shut`),0,1)],ears:[t(`lb`),t(`lo`),t(`rb`),t(`ro`)],kind:[r,i,n,o(t(`stand`),0,1.1)],coat:o(t(`coat`),0,1),sunk:t(`sunk`)}}get shy(){return this.stage<4}get hopping(){return!!this.hop||this.setting}get busy(){return!!this.hop||this.purr>this.t||this.s.stretch.moving||this.s.turn.moving}set(e){for(let t in e)this.s[t].target=e[t]}later(e,t){this.todo.push({at:this.t+e/1e3,run:t})}ears(e,t=.14){this.set({lb:e,rb:e,lo:t,ro:t})}rest(){let e=this.wet&&this.stage<5;this.set({turn:this.home,yaw:0,pitch:e?-.16:0,roll:0,stand:0,stretch:0,tilt:0}),this.ears(this.asleep?1.36:e?.8:.1,this.asleep?.16:.14)}face(e,t=!1){this.home=e,t?this.s.turn.jump(e):this.asleep||(this.s.turn.target=e)}still(e){this.calm=e}sleep(e,t=!1){if((e!==this.asleep||t)&&(this.asleep=e,this.todo=[],this.set({lie:e&&this.stage>3?1:0,shut:+!!e,pitch:e?-.2:0}),this.rest(),this.next=this.t+2,t||this.calm))for(let e of Object.values(this.s))e.jump(e.target)}rain(e){if(this.wet=e,this.set({coat:e&&this.stage>4?1:0}),this.asleep||this.rest(),this.calm)for(let e of Object.values(this.s))e.jump(e.target)}go(e,t=!1){if(t||this.calm||this.stage<4){this.x=e,this.hop=null;return}if(Math.abs(e-this.x)<.06)return;let n=Math.max(1,Math.round(Math.abs(e-this.x)/.36));this.asleep&&this.sleep(!1),this.todo=[],this.set({turn:e>this.x?Math.PI/2:-Math.PI/2,yaw:0,stand:0,lie:0}),this.setting=!0,this.later(280,()=>{this.setting=!1,this.hop={from:this.x,to:this.x+(e-this.x)/n,t:0,left:n-1,way:(e-this.x)/n,tall:.42}})}binky(e=.6){this.stage<4?this.peek():this.hop||this.calm||(this.set({yaw:0,stand:0}),this.hop={from:this.x,to:this.x,t:0,left:0,way:0,tall:e},this.later(140,()=>this.set({roll:Math.random()<.5?.5:-.5,lo:.7,ro:.7})),this.later(520,()=>this.rest()))}peek(){this.s.sunk.target=this.kin[0]+.62,this.set({lb:.9,rb:.9}),this.later(1100,()=>{this.s.sunk.target=this.kin[0],this.ears(.05,.2)})}notice(){if(this.asleep){this.set({lb:.6,shut:.35}),this.later(900,()=>{this.set({lb:1.36,shut:1})});return}if(this.stage<4){this.peek();return}this.todo=[];let e=Math.sign(Math.sin(this.home))||1;this.set({turn:Math.abs(this.home)>1.6?e*1.9:this.home,yaw:Math.abs(this.home)>1.6?-e*1.3:0,pitch:.06,roll:.14}),this.ears(0,.2),this.later(2400,()=>this.rest()),this.next=this.t+5}follow(e,t){this.asleep||this.hop||(this.set({yaw:o(e*.9-this.s.turn.value*.6,-1.2,1.2),pitch:o(t*.5,-.4,.5)}),this.next=this.t+2.4)}stroke(e){this.hop||(this.purr=this.t+.7,this.next=this.t+3,this.set({shut:.94,roll:o(e,-1,1)*-.24,pitch:-.12,yaw:0}),this.set({lb:.95,rb:.95,lo:.3,ro:.3}))}release(e){this.purr=0,this.asleep?(this.set({shut:1}),this.rest()):(this.set({shut:0}),this.rest(),e&&this.later(260,()=>this.binky()))}idle(){let e=Math.random(),t=e=>Math.random()*e;if(this.next=this.t+2.6+t(5),this.asleep){if(e<.4){let t=e<.2?`lb`:`rb`;this.set({[t]:.9}),this.later(130,()=>this.set({[t]:1.36}))}}else if(e<.34){let t=e<.17?`lb`:`rb`,n=this.s[t].target;for(let e=0;e<2;e++)this.later(e*190,()=>this.set({[t]:n+.62})),this.later(e*190+90,()=>this.set({[t]:n}))}else if(e<.62){let e=Math.random()<.5?-1:1;this.set({yaw:e*(.45+t(.5)),roll:e*-.08}),this.later(1200+t(1600),()=>this.set({yaw:0,roll:0}))}else e<.8?(this.set({pitch:.42}),this.ears(.3),this.later(2400+t(1800),()=>this.rest())):e<.92&&this.stage>3?(this.set({stand:1}),this.ears(-.05,.1),this.later(900,()=>this.set({yaw:.6})),this.later(1700,()=>this.set({yaw:-.5})),this.later(2700,()=>this.rest())):(this.set({roll:.3}),this.set({ro:.55}),this.later(1300,()=>this.rest()))}step(e){if(this.t+=e,!this.calm){let t=this.todo.filter(e=>e.at<=this.t);this.todo=this.todo.filter(e=>e.at>this.t);for(let e of t)e.run();this.purr&&this.purr<this.t&&this.release(!1),this.t>this.next&&!this.hop&&!this.purr&&!this.todo.length&&this.idle(),this.t>this.blink&&!this.asleep&&!this.purr&&(this.blink=this.t+1.8+Math.random()*4.4,this.set({shut:1}),this.later(95,()=>{!this.asleep&&!this.purr&&this.set({shut:0})})),this.jump(e)}for(let t of Object.values(this.s))t.step(e)}jump(e){var t;let n=this.hop;if(!n)return;n.t+=e/a;let r=o((n.t-.22)/.6,0,1),i=this.y;this.x=n.from+(n.to-n.from)*r,this.y=4*r*(1-r)*n.tall,this.set(n.t<.22?{stretch:-.8,tilt:.06,lb:.5,rb:.5}:r<.5?{stretch:n.way?1:.5,tilt:n.way?-.3:0,lb:.95,rb:.95}:r<1?{stretch:.3,tilt:n.way?.2:0,lb:.3,rb:.3}:{stretch:-.7,tilt:0}),i>0&&this.y===0&&((t=this.onLand)==null||t.call(this)),n.t<1.06||(n.left>0?this.hop={...n,from:n.to,to:n.to+n.way,t:0,left:n.left-1}:(this.hop=null,this.y=0,n.way?this.later(120,()=>this.rest()):this.set({stretch:0})))}};export{n,s as t};