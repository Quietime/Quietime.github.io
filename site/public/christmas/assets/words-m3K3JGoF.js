import{$o as e,Or as t,W as n}from"./index-C9EykB9A.js";import{a as r,i,n as a,t as o}from"./gl-BjXWE2ec.js";import{n as s,t as c}from"./ripples-n9VC2AGn.js";import{t as l}from"./spring-gvazrv53.js";var u=`
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uField, uNoise, uFace, uWords;
uniform vec2 uCell;
uniform vec4 uSayAt;      // 字的中心，半宽，半高
uniform vec2 uSay;        // 有多清楚，散了多少
uniform float uAspect, uTime, uMoon, uCloud, uRain, uDim;
uniform vec4 uMoonAt;     // 位置、半径、横向余量
uniform vec4 uOpen;       // 圆心、半径、开始没有
uniform vec3 uTint;
float at(vec2 p) { return textureLod(uField, p, 0.).r; }
float sq(float x) { return x * x; }
// 放大看也没有棱角的噪声
vec4 soft(vec2 p) { p = p * 256. + .5; vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); return textureLod(uNoise, (i + f - .5) / 256., 0.); }
vec3 lights(vec2 p) {
  // 舞台的灯落在水里，被拉成一条一条
  vec3 c = vec3(.95, .22, .34) * exp(-sq((p.x + .17) / .042)) * .9 + vec3(1., .56, .24) * exp(-sq((p.x - .03) / .022)) * .85 + vec3(1., .34, .40) * exp(-sq((p.x - .17) / .05)) * .6
    + vec3(.36, .50, .98) * exp(-sq((p.x + .32) / .045)) * .5 + vec3(1., .66, .34) * exp(-sq((p.x - .31) / .024)) * .5;
  float top = smoothstep(-.12, .5, p.y);
  return (c * top * top + vec3(.42, .10, .20) * sq(smoothstep(.05, .62, p.y)) * .8) * .5;
}
void main() {
  vec2 e = uCell * 1.2;
  vec2 slope = vec2(at(vUv + vec2(e.x, 0.)) - at(vUv - vec2(e.x, 0.)), at(vUv + vec2(0., e.y)) - at(vUv - vec2(0., e.y))) * 7.;
  slope /= 1. + length(slope) * 2.;
  vec2 p = vec2((vUv.x - .5) * uAspect, vUv.y - .5);
  // 没有风的时候水面也不是死的。斜着看过去，细浪都是横着的
  vec2 q = p * vec2(1.1, 4.6);
  float w = uTime * .035;
  float a1 = soft(q * vec2(.09, .11) + vec2(w, -w * .8) * .3).r, a2 = soft(q * vec2(.21, .27) + vec2(-w * 1.3, w) * .3).r, a3 = soft(q * vec2(.33, .47) + vec2(w * 1.7, w * 2.2) * .3).g;
  vec2 breeze = vec2((a2 - .5) * .7 + (a3 - .5) * .4, (a1 - .5) * 1. + (a2 - .5) * .9 + (a3 - .5) * .6);
  vec2 n = slope + breeze * (.05 + uRain * .03);
  // 打开的那一圈：外面还是水，里面已经是家
  float a = 1., crest = 0.;
  if (uOpen.w > 0.) {
    vec2 to = p - uOpen.xy;
    float d = length(to), s = d - uOpen.z + (texture(uNoise, p * .9 + uTime * .02).r - .5) * .035;
    vec2 dir = to / max(d, 1e-3);
    float k = smoothstep(0., .1, uOpen.z);
    // 最前面一道浪最陡，后面跟着几道越来越矮的
    float train = 0.;
    for (int i = 0; i < 4; i++) { float f = float(i), c = (s - .03 - f * .075) / (.02 + f * .006); train += c * exp(-c * c) * exp(-f * .55); }
    n += dir * train * .3 * k;
    crest = exp(-sq((s - .009) / .008)) * k;
    a = smoothstep(-.004, .008, s);
  }
  // 斜着看水，倒影上下晃得比左右厉害
  vec2 r = p + n * vec2(.26, .78);
  vec3 c = mix(vec3(.0065, .0075, .026), vec3(.021, .013, .041), smoothstep(-.5, .6, r.y));
  c += lights(r) * uDim;
  // 云，和云后面的月亮
  float fog = texture(uNoise, r * vec2(.55, .9) + vec2(uTime * .004, 0.)).r * .65 + texture(uNoise, r * vec2(1.5, 2.3) - vec2(uTime * .006, .3)).r * .35;
  vec2 m = (r - uMoonAt.xy) / uMoonAt.z;
  float md = length(m), disc = 1. - smoothstep(.95, 1.03, md);
  vec3 face = texture(uFace, m * .5 + .5).rgb;
  float veil = mix(1., smoothstep(.40, .62, fog), uCloud), glow = exp(-md * 1.5) * .42 + exp(-md * .62) * .11;
  // 水面暗处有一条往下拖的月光
  float path = exp(-sq(r.x / (.05 + .1 * max(uMoonAt.y - r.y, 0.)))) * smoothstep(uMoonAt.y, uMoonAt.y - .16, r.y) * smoothstep(-.75, -.05, r.y) * smoothstep(.03, .2, n.y + breeze.y * .28);
  c += vec3(.30, .27, .42) * smoothstep(.40, .74, fog) * (.028 + .3 * glow * uMoon);
  c += vec3(1., .91, .73) * (disc * (sq(face.r) * 1.25 + .05) * mix(1., .4, uCloud * veil) + glow * .3 + path * .5) * uMoon;
  // 浪的迎光面亮一点，背光面暗一点，圈才看得见
  vec3 sky = vec3(.15, .125, .235) * (.6 + .5 * uMoon) + vec3(.34, .13, .17) * uDim * .7;
  c += sky * clamp(slope.y * 1.4 + slope.x * .5, -.055, 1.) * .8;
  c += (vec3(1., .92, .76) * uMoon * .9 + vec3(1., .6, .56) * uDim * .5) * sq(max(slope.y, 0.)) * exp(-abs(p.x) * 2.2) * 1.8;
  // 浮在水上的字：跟着水面晃，散的时候顺着水流化开，薄的地方先没
  if (uSay.x > .002) {
    vec2 drift = vec2(soft(p * .55 + 7.).r, soft(p * .6 + vec2(3., uTime * .01)).g) - .5, s = (p + n * vec2(.085, .13) + drift * uSay.y * .34 - uSayAt.xy) / uSayAt.zw * .5 + .5;
    float body = smoothstep(.12, .72, textureLod(uWords, s, .4 + uSay.y * 3.).r), halo = textureLod(uWords, s, 4.6).r, thin = soft(p * 1.3).g * .6 + soft(p * 3.1 + 9.).r * .4;
    float left = uSay.x * (1. - smoothstep(.0, .3, uSay.y * 1.25 - thin * .95));
    c += (vec3(1., .94, .83) * body * (.72 + clamp(slope.y * 3., -.3, .8)) + vec3(.62, .52, .66) * halo * .16) * left;
  }
  c = max(c, 0.) + uTint * crest * .7;
  c *= 1. - .5 * dot(p, p);
  c = c * 1.25 / (1. + c * .55);
  c = pow(c, vec3(1. / 2.2)) + (texelFetch(uNoise, ivec2(gl_FragCoord.xy) & 255, 0).a - .5) / 200.;
  outColor = vec4(c * a, a);
}`,d=[[0,1],[.08,-.7],[.16,.42],[.24,-.2]],f=[[0,1],[.05,-.6]],p=class{constructor(t){e(this,`rain`,new l(.35,1.6)),e(this,`moon`,new l(0,2.6)),e(this,`cloud`,new l(1,3)),e(this,`dim`,new l(1,2.4)),e(this,`words`,new l(0,1.9)),e(this,`lost`,0),e(this,`losing`,0),e(this,`page`,null),e(this,`spot`,[0,-.06,.4,.2]),e(this,`onDrop`,null),e(this,`still`,!1),e(this,`width`,1),e(this,`height`,1),e(this,`canvas`,void 0),e(this,`gl`,void 0),e(this,`ripples`,void 0),e(this,`draw`,void 0),e(this,`noise`,void 0),e(this,`face`,void 0),e(this,`last`,0),e(this,`nextRain`,0),e(this,`frame`,0),e(this,`pace`,void 0),e(this,`lively`,0),e(this,`hole`,null);let d=t.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!d)throw Error(`no-webgl`);this.canvas=t,this.gl=d,this.pace=new o(d,()=>this.resize());let f=t.getBoundingClientRect();if(this.ripples=new s(d,f.width,f.height),!this.ripples.ok)throw Error(`no-webgl`);this.draw=new a(d,c,u,`water`),this.noise=r(d,256,256,i(),{repeat:!0,mip:!0}),this.face=r(d,1,1,new Uint8Array([200,200,200,255])),fetch(n).then(e=>e.blob()).then(e=>createImageBitmap(e)).then(e=>{this.face=r(d,e.width,e.height,e,{mip:!0,flip:!0})}).catch(()=>{}),this.resize()}resize(){let e=this.canvas.getBoundingClientRect();if(!e.width||!e.height)return;this.width=e.width,this.height=e.height;let t=Math.min(devicePixelRatio||1,1.5)*[1,.7,.5][this.pace.slow],n=Math.round(e.width*t),r=Math.round(e.height*t);this.ripples.resize(e.width,e.height),(this.canvas.width!==n||this.canvas.height!==r)&&(this.canvas.width=n,this.canvas.height=r,this.last&&this.paint(0))}touch(e,t,n=1){var r;for(let[r,i]of n>.5?d:d.slice(0,1))this.ripples.push(e/this.width,1-t/this.height,.013+.008*n,.62*n*i,r);this.lively=performance.now()+2500,(r=this.onDrop)==null||r.call(this,n)}open(e,t,n=[1,.86,.78]){return this.touch(e,t,1.6),new Promise(r=>{this.hole={x:(e/this.width-.5)*(this.width/this.height),y:.5-t/this.height,age:0,done:r,tint:n}})}write(e,t=.56,n=.86){this.page&&this.gl.deleteTexture(this.page.tex),this.page=r(this.gl,e.width,e.height,e,{mip:!0,flip:!0});let i=Math.min(this.width/this.height*n,.78)/2;this.spot=[0,.5-t,i,i*e.height/e.width],this.lost=this.losing=0,this.words.jump(0),this.words.target=1}dissolve(e=1.7){this.losing=1/e}start(){this.last=performance.now();let e=t=>{if(this.frame=requestAnimationFrame(e),!this.pace.free(t,!this.hole&&!this.losing&&t>this.lively&&![this.moon,this.cloud,this.dim,this.words].some(e=>e.moving)))return;let n=(t-this.last)/1e3;this.last=t,this.paint(Math.min(.05,n),Math.min(this.pace.slow>1?.6:.2,n)),this.pace.drew(t)};this.frame=requestAnimationFrame(e)}stop(){cancelAnimationFrame(this.frame)}paint(e,t=e){let n=this.gl,r=this.width/this.height,{ripples:i}=this;for(let e of[this.rain,this.moon,this.cloud,this.dim,this.words])e.step(t);if(this.lost=Math.min(1.4,this.lost+this.losing*t),!this.still&&this.rain.value>.02&&i.time>this.nextRain){let e=Math.random(),t=Math.random(),n=.0085+Math.random()*.006,r=.24+Math.random()*.4;for(let[a,o]of f)i.push(e,t,n,r*o,a);this.nextRain=i.time+-Math.log(Math.random()+1e-4)*.09/this.rain.value}i.step(e),n.viewport(0,0,this.canvas.width,this.canvas.height);let a=this.hole,o=a?a.age+=t:0,s=a?.16*o+.92*o*o:0,c=Math.min(r,.62);this.draw.use({uField:i.field,uNoise:this.noise,uFace:this.face,uCell:i.cell,uAspect:r,uTime:i.time,uMoon:Math.max(0,this.moon.value),uCloud:this.cloud.value,uRain:this.rain.value,uDim:this.dim.value,uWords:this.page??this.noise,uSay:[this.page?Math.max(0,this.words.value):0,this.lost],uSayAt:this.spot,uMoonAt:[0,.17,c*.235,0],uOpen:a?[a.x,a.y,s,1]:[0,0,0,0],uTint:(a==null?void 0:a.tint)??[0,0,0]}),n.drawArrays(n.TRIANGLE_STRIP,0,4),a&&s>Math.hypot(r/2+Math.abs(a.x),.5+Math.abs(a.y))+.05&&(this.hole=null,this.stop(),a.done())}dispose(){var e;this.stop(),(e=this.gl.getExtension(`WEBGL_lose_context`))==null||e.loseContext()}};async function m(e,n,r=``,i=e.length>14?96:118){let a=document.createElement(`span`);a.className=t(n),a.style.cssText=`position:absolute;visibility:hidden`,document.body.append(a);let o=getComputedStyle(a).fontFamily;a.remove();let s=document.createElement(`canvas`),c=s.getContext(`2d`),l=e=>`${e}px ${o}`;await Promise.race([Promise.all([document.fonts.load(l(i),e+r),document.fonts.ready]),new Promise(e=>setTimeout(e,2500))]).catch(()=>{}),c.font=l(i);let u=function(e,t,n){let r=[];for(let i of t.split(`
`)){let t=``;for(let a of i.match(/[\u2e80-\uffef]|[^\s\u2e80-\uffef]+\s*|\s+/g)??[])t&&e.measureText(t+a).width>n&&!/^[，。、？！；：」』）…]/.test(a)?(r.push(t.trimEnd()),t=a.trimStart()):t+=a;r.push(t)}return r}(c,e,934),d=i*1.36,f=Math.ceil(u.length*d+(r?i*1.05:0)+120);return s.width=1024,s.height=f,c.fillStyle=`#000`,c.fillRect(0,0,1024,f),c.fillStyle=`#fff`,c.textAlign=`center`,c.textBaseline=`middle`,c.font=l(i),u.forEach((e,t)=>c.fillText(e,512,60+d*(t+.5))),r&&(c.font=l(i*.6),c.globalAlpha=.8,c.textAlign=`right`,c.fillText(r,904,60+d*u.length+i*.5)),s}export{p as n,m as t};