import{$o as e,Jo as t}from"./index-C9EykB9A.js";import{n}from"./gl-BjXWE2ec.js";import{s as r}from"./astro-DY-SZeRu.js";import{i}from"./meadow-DUCf8CnT.js";import{s as a}from"./shaders-zsilTShc.js";var o={fei:[[1,.66,.13],[1,.32,.05]],jing:[[.26,.64,1],[.1,.24,.86]],ours:[[1,.42,.5],[.78,.12,.3]],gold:[[1,.83,.52],[.9,.4,.1]]},s=`
uniform float uT, uAspect, uPx;
in vec2 aAt;
out vec3 vAt;
out vec4 vInk;
float sq(float x) { return x * x; }
void none() { gl_Position = vec4(3., 3., 0., 1.); vAt = vec3(0.); vInk = vec4(0.); }
// 一小段路画成一笔，太长就截短
void stroke(vec2 from, vec2 to, float r, vec3 ink, float a) {
  if (a < .004) { none(); return; }
  vec2 d = to - from;
  float l = length(d), most = r * 10.;
  if (l > most) { from = to - d / l * most; d = to - from; l = most; }
  vec2 x = l > 1e-5 ? d / l : vec2(0., 1.), y = vec2(-x.y, x.x);
  float w = l * .5 + r;
  vec2 p = (from + to) * .5 + x * aAt.x * w + y * aAt.y * r;
  vAt = vec3(aAt.x * w / r, aAt.y, l * .5 / r);
  vInk = vec4(ink, a);
  gl_Position = vec4(p.x / uAspect, p.y, 0., 1.);
}
`,c=`
in vec3 vAt;
in vec4 vInk;
out vec4 outColor;
void main() {
  float d = length(vec2(max(abs(vAt.x) - vAt.z, 0.), vAt.y));
  if (d > 1.) discard;
  // 头亮尾暗
  float head = mix(1., mix(.12, 1., smoothstep(-vAt.z, vAt.z, vAt.x)), step(.05, vAt.z));
  float core = exp(-d * d * 30.), halo = exp(-d * d * 5.) * .15 * (1. - d);
  outColor = vec4(mix(vInk.rgb, vec3(1.), core * .38) * (core + halo) * vInk.a * head, 0.);
}`,l=s+`
in vec4 aSeed;
uniform vec4 uGo;     // 从哪里起，在哪里炸
uniform vec4 uHow;    // 升多久、炸多大、亮多久、有多亮
uniform vec3 uInk, uEnd;
uniform vec2 uKind;   // 哪一种、转多少
uniform float uTrail; // 1 是升上去的那一路火星
float hash(float x) { return fract(sin(x * 12.9898 + aSeed.w * 78.233) * 43758.5453); }
vec2 head(float q) { float k = 1. - pow(1. - clamp(q, 0., 1.), 2.1); return mix(uGo.xy, uGo.zw, k) + vec2(sin(q * 9. + uKind.y) * .006 * (1. - q), 0.); }
vec2 at(float t) {
  float z = aSeed.x * 2. - 1., a = aSeed.y * 6.28318, s = sqrt(1. - z * z), v = mix(.8, 1., sqrt(aSeed.z));
  vec3 d = vec3(s * cos(a), z, s * sin(a));
  bool willow = uKind.x > .5 && uKind.x < 1.5;
  if (uKind.x > 2.5) { float n = sin(a); d.xy = vec2(n * n * n, (13. * cos(a) - 5. * cos(2. * a) - 2. * cos(3. * a) - cos(4. * a)) / 16.); v = mix(.93, 1., aSeed.z); }
  else if (uKind.x > 1.5) { float c = cos(uKind.y), n = sin(uKind.y); vec2 o = vec2(cos(a), sin(a) * .36); d.xy = vec2(c * o.x - n * o.y, n * o.x + c * o.y); v = mix(.96, 1., aSeed.z); }
  float k = willow ? 1.5 : 2.7, e = 1. - exp(-k * t);
  return uGo.zw + d.xy * v * uHow.y * e - vec2(0., (willow ? .1 : .045) * (t - e / k));
}
void main() {
  if (uTrail > .5) {
    // 每一颗火星在路上的某一刻掉下来，第一颗是头
    float born = aSeed.x * uHow.x, age = uT - born;
    if (gl_InstanceID == 0) { if (uT > uHow.x) { none(); return; } float q = uT / uHow.x; stroke(head(q - .05), head(q), uPx * 6., vec3(1., .9, .74), .9 * uHow.w); return; }
    if (age < 0. || age > .55) { none(); return; }
    vec2 p = head(born / uHow.x) + vec2((aSeed.y - .5) * .03, -.06) * age;
    stroke(p, p, uPx * 3.6, mix(vec3(1., .86, .62), uInk, .4), sq(1. - age / .55) * .5 * uHow.w * step(.3, hash(floor(uT * 30.))));
    return;
  }
  float t = uT - uHow.x, life = uHow.z * mix(.7, 1., aSeed.w), k = t / life;
  if (t < 0. || k > 1.) { none(); return; }
  bool willow = uKind.x > .5 && uKind.x < 1.5;
  vec3 ink = mix(mix(vec3(1., .97, .9), uInk, smoothstep(.02, .17, k)), uEnd, smoothstep(.5, 1., k));
  // 快灭的时候一闪一闪
  float blink = mix(1., step(.4, hash(floor(uT * 24.))) * 1.5, smoothstep(.45, .62, k));
  // 刚炸开时全挤在一起，别叠成一团白
  stroke(at(max(0., t - (willow ? .2 : .07))), at(t), uPx * (willow ? 4.4 : 5.2), ink, pow(1. - k, willow ? 1.2 : 1.5) * uHow.w * blink * mix(.16, 1., smoothstep(0., .3, t)));
}`,u={boom:1.25,half:2.35,join:3.15,word:5.7,fall:10.6,over:14.5},d=s+`
in vec4 aSeed;
in vec4 aHome;        // 在月亮上的位置，在字里的位置
uniform vec4 uMid;    // 正中间，月亮多大，两半离多远
uniform vec4 uWord;   // 字的中间和大小，草地在哪
uniform vec3 uFrom;   // 两边从哪里升起来，地平线
uniform vec3 uInkA, uInkB;
uniform sampler2D uMoon;
const vec4 STEP1 = vec4(${u.boom.toFixed(2)}, ${u.half.toFixed(2)}, ${u.join.toFixed(2)}, ${u.word.toFixed(2)});
const float FALL = ${u.fall.toFixed(2)};
float side() { return aHome.x < 0. ? -1. : 1.; }
vec2 heart() { return uMid.xy + vec2(side() * (uMid.w + uMid.z * .42), 0.); }
vec2 rise(float q) { return mix(vec2(side() < 0. ? uFrom.x : uFrom.y, uFrom.z), heart(), 1. - pow(1. - q, 2.1)); }
float ease(float a, float b, float t) { float k = clamp((t - a) / (b - a), 0., 1.); return k * k * k * (k * (k * 6. - 15.) + 10.); }
vec2 path(float t) {
  float b = t - STEP1.x;
  // 炸开
  float z = aSeed.x * 2. - 1., a = aSeed.y * 6.28318, s = sqrt(1. - z * z), e = 1. - exp(-3. * max(b, 0.));
  vec2 p = heart() + vec2(s * cos(a), z) * mix(.75, 1.15, aSeed.z) * uMid.z * 1.15 * e - vec2(0., .02 * b * b);
  // 各自变成半个月亮，再靠到一起
  float late = aSeed.w * .35;
  vec2 moon = uMid.xy + aHome.xy * uMid.z + vec2(side() * uMid.w * (1. - ease(STEP1.y + .15, STEP1.z, t)), 0.);
  moon += vec2(sin(t * 2.1 + aSeed.x * 40.), cos(t * 1.8 + aSeed.y * 40.)) * uPx * 1.1;
  p = mix(p, moon, ease(STEP1.x + .25 + late * .6, STEP1.y + late, t));
  // 散开，排成字。路上绕一点弯
  float w = ease(STEP1.w + late * 1.6, STEP1.w + 1.15 + late * 1.6, t);
  vec2 word = uWord.xy + aHome.zw * uWord.z + vec2(sin(t * 1.7 + aSeed.z * 40.), cos(t * 2.2 + aSeed.w * 40.)) * uPx * .7, d = word - moon;
  p = mix(p, word, w) + vec2(-d.y, d.x) * sin(w * 3.14159) * (aSeed.x - .5) * .9;
  // 落下来
  float f = max(0., t - FALL - aSeed.y * .9 - abs(aHome.z) * .35), g = 1. - exp(-1.4 * f);
  return p + vec2((aSeed.z - .5) * .1 * g + sin(f * 2.4 + aSeed.w * 20.) * .012 * f, -.34 * (f - g / 1.4));
}
void main() {
  vec3 ink = side() < 0. ? uInkA : uInkB;
  if (uT < STEP1.x) {
    float born = aSeed.x * STEP1.x, age = uT - born;
    if (age < 0. || age > .7) { none(); return; }
    vec2 p = rise(born / STEP1.x) + vec2((aSeed.y - .5) * .05, -.07) * age;
    stroke(p, p, uPx * mix(3., 5.5, exp(-age * 12.)), mix(ink, vec3(1., .95, .85), exp(-age * 9.)), sq(1. - age / .7) * .5);
    return;
  }
  float b = uT - STEP1.x, f = max(0., uT - FALL - aSeed.y * .9 - abs(aHome.z) * .35);
  // 月面的明暗：海是暗的，所以合上以后真的是一个月亮
  vec2 q = aHome.xy;
  float lat = asin(clamp(q.y, -1., 1.)), lon = atan(q.x, sqrt(max(1. - dot(q, q), 1e-4)));
  float rock = textureLod(uMoon, vec2(lon / 6.28318 + .5, .5 - lat / 3.14159), 2.).r;
  float moon = ease(STEP1.x + .4, STEP1.y + .3, uT) * (1. - ease(STEP1.w, STEP1.w + .9, uT));
  float a = mix(.62, mix(.05, .95, smoothstep(.3, .7, rock)), moon);
  a *= mix(1.7, 1., smoothstep(0., .5, b));
  // 合上的那一下，亮一亮
  a *= 1. + 1.1 * exp(-sq((uT - STEP1.z - .06) * 5.));
  // 亮晶晶的，几颗几颗地闪
  a *= .82 + .5 * pow(.5 + .5 * sin(uT * mix(3., 7., aSeed.z) + aSeed.w * 60.), 6.);
  a *= smoothstep(0., .08, 1. - f / 2.6) * exp(-f * .7) * smoothstep(uWord.w - .06, uWord.w + .1, path(uT).y);
  ink = mix(vec3(1., .97, .9), ink, smoothstep(.0, .5, b));
  stroke(path(uT - .05), path(uT), uPx * mix(4.6, 4., moon), ink, a);
}`,f=`
in vec2 vAt;
out vec4 outColor;
uniform vec4 uColor;
void main() { float r = length(vAt); if (r > 1.) discard; outColor = vec4(uColor.rgb * uColor.a * exp(-r * r * 4.) * (1. - r) * (1. - r), 0.); }`,p=720,m=4400,h=70,g=class{constructor(t){e(this,`light`,[[0,0,0],[0,0,0]]),e(this,`gl`,void 0),e(this,`shell`,void 0),e(this,`word`,void 0),e(this,`glow`,void 0),e(this,`vao`,void 0),e(this,`homes`,void 0),e(this,`made`,[]),e(this,`wide`,1),e(this,`shells`,[]),e(this,`center`,null),this.gl=t,this.shell=new n(t,l,c,`shell`),this.word=new n(t,d,c,`word`),this.glow=new n(t,a,f,`glow`);let r=e=>{let n=t.createBuffer();return this.made.push(n),t.bindBuffer(t.ARRAY_BUFFER,n),t.bufferData(t.ARRAY_BUFFER,e,t.STATIC_DRAW),n},o=r(new Float32Array([-1,-1,1,-1,-1,1,1,1])),s=r(Float32Array.from({length:m*4},i(2027)));this.homes=r(new Float32Array(m*4));let u=(e,n)=>{let r=t.createVertexArray();t.bindVertexArray(r);for(let[r,i,a,o]of n){let n=e.attribute(r);n<0||(t.bindBuffer(t.ARRAY_BUFFER,i),t.enableVertexAttribArray(n),t.vertexAttribPointer(n,a,t.FLOAT,!1,0,0),t.vertexAttribDivisor(n,o))}return t.bindVertexArray(null),r};this.vao={shell:u(this.shell,[[`aAt`,o,2,0],[`aSeed`,s,4,1]]),word:u(this.word,[[`aAt`,o,2,0],[`aSeed`,s,4,1],[`aHome`,this.homes,4,1]]),quad:u(this.glow,[[`aAt`,o,2,0]])}}show(e,t,n=[],r=[`fei`,`jing`]){this.spell(e),this.center={from:t/1e3,inks:r,low:e===`♥`?.09:0},this.shells=n.map(e=>({...e,at:e.at+t/1e3}))}fire(e,t,n,r,i){let a=performance.now()/1e3;if(this.shells.filter(e=>a-e.at<1.4).length>=3)return!1;let o=i??[0,0,1,2][Math.floor(Math.random()*4)];return this.shells.push({at:a,from:e*r*.72,to:[e*r,t],size:.2+Math.random()*.07,ink:n,kind:o,power:.9,seed:Math.floor(Math.random()*999)}),!0}stop(){this.center=null,this.shells=[]}get busy(){return!!this.center||this.shells.length>0}spell(e){let t=document.createElement(`canvas`),n=`700 160px "UI Round", system-ui, sans-serif`,r=t.getContext(`2d`);r.font=n;let a=t.width=e===`♥`?200:Math.ceil(r.measureText(e).width)+40;t.height=208;let o=t.getContext(`2d`,{willReadFrequently:!0});o.font=n,o.textAlign=`center`,o.textBaseline=`middle`,o.fillStyle=`#fff`,e===`♥`?(o.translate(a/2,t.height/2+4),o.scale(4.6,4.6),o.fill(new Path2D(`M0 16C-11 8.5-17 2-17-5.5A9 9 0 0 1 0-10 9 9 0 0 1 17-5.5C17 2 11 8.5 0 16Z`))):o.fillText(e,a/2,t.height/2);let s=o.getImageData(0,0,a,t.height).data,c=[[],[]];for(let e=0;e<t.height;e+=2)for(let n=0;n<a;n+=2)s[(e*a+n)*4+3]>140&&c[n<a/2?0:1].push([(n-a/2)/160,(t.height/2-e)/160]);this.wide=(a-40)/160;let l=i(9),u=new Float32Array(m*4),d=m/2;for(let e of[0,1]){let t=c[e],n=t.length||1,r=Array.from({length:d},()=>{let t=(l()-.5)*Math.PI,n=Math.sqrt(l());return[(e?1:-1)*Math.max(.004,Math.cos(t)*n),Math.sin(t)*n]}).toSorted((e,t)=>e[0]-t[0]),i=Array.from({length:d},()=>{let e=t[Math.floor(l()*n)]??[0,0];return[e[0]+(l()-.5)*.014,e[1]+(l()-.5)*.014]}).toSorted((e,t)=>e[0]-t[0]);r.forEach((t,n)=>u.set([...t,...i[n]],(e*d+n)*4))}let f=this.gl;f.bindBuffer(f.ARRAY_BUFFER,this.homes),f.bufferData(f.ARRAY_BUFFER,u,f.STATIC_DRAW)}draw({aspect:e,horizon:t,height:n,slow:r,moon:i}){let a=this.gl,s=performance.now()/1e3,c=2/n,l=[[0,0,0],[0,0,0]],d=[1,.72,.5][r]??.5,f=(t,n,r)=>{let i=Math.min(1,Math.max(0,t/e*.5+.5));for(let e=0;e<3;e++)l[0][e]+=n[e]*r*(1-i),l[1][e]+=n[e]*r*i},g=(t,n,r,i,o)=>{o<.004||(this.glow.use({uAt:[t/e,n],uSize:[r/e,r],uColor:[...i,o]}),a.drawArrays(a.TRIANGLE_STRIP,0,4))};a.blendFunc(a.ONE,a.ONE),this.shells=this.shells.filter(e=>s-e.at<1.4+_[e.kind]+e.size*2);for(let n of this.shells){let r=s-n.at;if(r<0)continue;let i=.75+n.size*1.6,l=_[n.kind]+n.size*2,[u,m]=o[n.ink],v=r-i,y={uT:r,uAspect:e,uPx:c*(.7+.3*n.power),uGo:[n.from,t-.03,...n.to],uHow:[i,n.size,l,n.power],uInk:u,uEnd:m,uKind:[n.kind,n.seed]};if(v>0){let e=Math.exp(-v*5)*n.power,t=Math.exp(-v*1.3)*n.power;a.bindVertexArray(this.vao.quad),g(...n.to,n.size*2.1,u,e*.5+t*.1),f(n.to[0],u,(e*.14+t*.05)*Math.min(1,n.size*5))}a.bindVertexArray(this.vao.shell),r<i+.55&&(this.shell.use({...y,uTrail:1}),a.drawArraysInstanced(a.TRIANGLE_STRIP,0,4,h)),v>0&&(this.shell.use({...y,uTrail:0}),a.drawArraysInstanced(a.TRIANGLE_STRIP,0,4,Math.round((n.kind===2?150:n.kind===3?230:p*Math.min(1,n.size*4.4))*d)))}if(this.center){let n=s-this.center.from;if(n>u.over)this.center=null;else if(n>0){let[r,s]=this.center.inks.map(e=>o[e][0]),l=Math.min(e*.6,.36),d=Math.min(.42,.7-l),p=Math.min(e*.3,.3);if(n>u.boom){let t=n-u.boom,i=Math.exp(-t*4.5),o=n<u.fall?1:Math.exp(-(n-u.fall)*1.1),c=Math.exp(-(((n-u.join-.05)*3)**2)),m=p+l*.42;a.bindVertexArray(this.vao.quad),g(-m,d,l*2.4,r,i*.55+o*.08),g(m,d,l*2.4,s,i*.55+o*.08),g(0,d,l*3,[1,.9,.82],c*.3),f(-e,r,i*.2+o*.045+c*.09),f(e,s,i*.2+o*.045+c*.09)}a.bindVertexArray(this.vao.word),this.word.use({uT:n,uAspect:e,uPx:c,uMid:[0,d,l,p],uWord:[0,d-this.center.low,Math.min(e*1.62/this.wide,.5),t],uFrom:[-e*.52,e*.52,t-.03],uInkA:r,uInkB:s,uMoon:i}),a.drawArraysInstanced(a.TRIANGLE_STRIP,0,4,m)}}this.light=l,a.bindVertexArray(null)}dispose(){let e=this.gl;for(let t of this.made)e.deleteBuffer(t);for(let t of Object.values(this.vao))e.deleteVertexArray(t)}},_=[1.7,3,1.5,2.1];function v(e,t,n){let r=i(e),a=[`fei`,`jing`,`ours`,`gold`],o=[];for(let e=0;e<20;e++){let i=(e%2?1:-1)*(.3+r()*.62)*t,s=e<7?6.6+e*.6+r()*.3:11+(e-7)*.52+r()*.3,c=s>12.4;o.push({at:s,from:i*.8,to:[c?i*.7:i,n+(c?.42+r()*.3:.16+r()*.12)],size:c?.2+r()*.06:.09+r()*.05,ink:a[Math.floor(r()*4)],kind:[0,1,0,2,0][Math.floor(r()*5)],power:c?.85:.55,seed:Math.floor(r()*999)})}return o}var y=0,b=!1,x={shift:0,k:0,cloud:.1,rain:0},S=null;function C(e,n=1600){var i;cancelAnimationFrame(y);let a=t.scene;if(!a){t.aim(null);return}let o=((i=t.base)==null?void 0:i.places)??a.view.places,s=o[a.view.eye],c=performance.now(),l={...x},u={shift:(e==null?void 0:e.shift)??(e?x.shift:0),k:e&&(e.cloud!==void 0||e.rain!==void 0||x.k)?1:0,cloud:(e==null?void 0:e.cloud)??x.cloud,rain:(e==null?void 0:e.rain)??(e?x.rain:0)};l.k||(l.cloud=u.cloud,l.rain=u.rain),S??=a.az0;let d=r(new Date(Date.now()+u.shift),s.lat,s.lon).moon,f=a.az0,p=e?e.shift!==void 0&&d.alt>4?d.az*Math.PI/180:f:S,m=Math.atan2(Math.sin(p-f),Math.cos(p-f));b=!0;let h=()=>{let r=Math.min(1,(performance.now()-c)/Math.max(1,n)),i=r*r*(3-2*r),s=(e,t)=>e+(t-e)*i;x={shift:s(l.shift,u.shift),k:s(l.k,u.k),cloud:s(l.cloud,u.cloud),rain:s(l.rain,u.rain)},a.az0=f+m*i;let d=e=>{let t=(e,t)=>e+(t-e)*x.k;return{cloud:Math.round(t(e.cloud,x.cloud)*25)/25,rain:Math.round(t(e.rain,x.rain)*50)/50,snow:t(e.snow,0),haze:e.haze}};r===1&&!e?(b=!1,S=null,t.aim(null)):(t.aim({shift:Math.round(x.shift),places:{fei:{...o.fei,weather:d(o.fei.weather)},jing:{...o.jing,weather:d(o.jing.weather)}}}),r<1&&(y=requestAnimationFrame(h)))};h()}function w(){cancelAnimationFrame(y),b&&(b=!1,x={shift:0,k:0,cloud:.1,rain:0},S!==null&&t.scene&&(t.scene.az0=S),S=null,t.aim(null))}export{u as a,o as i,w as n,v as o,g as r,C as t};