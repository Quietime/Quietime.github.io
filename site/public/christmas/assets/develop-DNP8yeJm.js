import{a as e,n as t}from"./gl-C4IzOww3.js";import{t as n}from"./stocks-DZqwVV4N.js";var r=new URL(`mono-CERrCi4H.webp`,import.meta.url).href,i=new URL(`rain-DESB5_Bw.webp`,import.meta.url).href,a=new URL(`sea-DYu_v88d.webp`,import.meta.url).href,o=new URL(`sun-8Fcvou2Z.webp`,import.meta.url).href,s=(e,t)=>e.replace(/^#pragma.*$/gm,``).replace(/\b(mod289|permute|taylorInvSqrt|fade|snoise|pnoise)\b/g,`${t}$1`),c=`${s(`//
// Description : Array and textureless GLSL 2D/3D/4D simplex
//               noise functions.
//      Author : Ian McEwan, Ashima Arts.
//  Maintainer : ijm
//     Lastmod : 20110822 (ijm)
//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
//               Distributed under the MIT License. See LICENSE file.
//               https://github.com/ashima/webgl-noise
//

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
     return mod289(((x*34.0)+1.0)*x);
}

vec4 taylorInvSqrt(vec4 r)
{
  return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v)
  {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

// First corner
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 =   v - i + dot(i, C.xxx) ;

// Other corners
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );

  //   x0 = x0 - 0.0 + 0.0 * C.xxx;
  //   x1 = x0 - i1  + 1.0 * C.xxx;
  //   x2 = x0 - i2  + 2.0 * C.xxx;
  //   x3 = x0 - 1.0 + 3.0 * C.xxx;
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

// Permutations
  i = mod289(i);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

// Gradients: 7x7 points over a square, mapped onto an octahedron.
// The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

//Normalise gradients
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

// Mix final noise value
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                dot(p2,x2), dot(p3,x3) ) );
  }

#pragma glslify: export(snoise)
`,`s_`)}
${s(`//
// GLSL textureless classic 3D noise "cnoise",
// with an RSL-style periodic variant "pnoise".
// Author:  Stefan Gustavson (stefan.gustavson@liu.se)
// Version: 2011-10-11
//
// Many thanks to Ian McEwan of Ashima Arts for the
// ideas for permutation and gradient selection.
//
// Copyright (c) 2011 Stefan Gustavson. All rights reserved.
// Distributed under the MIT license. See LICENSE file.
// https://github.com/ashima/webgl-noise
//

vec3 mod289(vec3 x)
{
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x)
{
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x)
{
  return mod289(((x*34.0)+1.0)*x);
}

vec4 taylorInvSqrt(vec4 r)
{
  return 1.79284291400159 - 0.85373472095314 * r;
}

vec3 fade(vec3 t) {
  return t*t*t*(t*(t*6.0-15.0)+10.0);
}

// Classic Perlin noise, periodic variant
float pnoise(vec3 P, vec3 rep)
{
  vec3 Pi0 = mod(floor(P), rep); // Integer part, modulo period
  vec3 Pi1 = mod(Pi0 + vec3(1.0), rep); // Integer part + 1, mod period
  Pi0 = mod289(Pi0);
  Pi1 = mod289(Pi1);
  vec3 Pf0 = fract(P); // Fractional part for interpolation
  vec3 Pf1 = Pf0 - vec3(1.0); // Fractional part - 1.0
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.yy, Pi1.yy);
  vec4 iz0 = Pi0.zzzz;
  vec4 iz1 = Pi1.zzzz;

  vec4 ixy = permute(permute(ix) + iy);
  vec4 ixy0 = permute(ixy + iz0);
  vec4 ixy1 = permute(ixy + iz1);

  vec4 gx0 = ixy0 * (1.0 / 7.0);
  vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;
  gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
  vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5);
  gy0 -= sz0 * (step(0.0, gy0) - 0.5);

  vec4 gx1 = ixy1 * (1.0 / 7.0);
  vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;
  gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
  vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(0.0, gx1) - 0.5);
  gy1 -= sz1 * (step(0.0, gy1) - 0.5);

  vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
  vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
  vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
  vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
  vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
  vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
  vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
  vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);

  vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
  g000 *= norm0.x;
  g010 *= norm0.y;
  g100 *= norm0.z;
  g110 *= norm0.w;
  vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  g001 *= norm1.x;
  g011 *= norm1.y;
  g101 *= norm1.z;
  g111 *= norm1.w;

  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
  float n111 = dot(g111, Pf1);

  vec3 fade_xyz = fade(Pf0);
  vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);
  vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
  float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x);
  return 2.2 * n_xyz;
}

#pragma glslify: export(pnoise)
`,`p_`)}
${`#pragma glslify: pnoise3D = require(glsl-noise/periodic/3d)
#pragma glslify: snoise3D = require(glsl-noise/simplex/3d)

float grain(vec2 texCoord, vec2 resolution, float frame, float multiplier) {
    vec2 mult = texCoord * resolution;
    float offset = snoise3D(vec3(mult / multiplier, frame));
    float n1 = pnoise3D(vec3(mult, offset), vec3(1.0/texCoord * resolution, 1.0));
    return n1 / 2.0 + 0.5;
}

float grain(vec2 texCoord, vec2 resolution, float frame) {
    return grain(texCoord, resolution, frame, 2.5);
}

float grain(vec2 texCoord, vec2 resolution) {
    return grain(texCoord, resolution, 0.0);
}

#pragma glslify: export(grain)`.replace(/^#pragma.*$/gm,``).replace(/snoise3D/g,`s_snoise`).replace(/pnoise3D/g,`p_pnoise`)}`,l={sun:o,sea:a,rain:i,mono:r},u=33,d=`
in vec2 aAt;
out vec2 vUv;
void main() { vUv = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`,f=`
in vec2 vUv; out vec4 outColor; uniform sampler2D uPic; uniform vec2 uCell;
void main() {
  vec3 c = vec3(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += pow(texture(uPic, vUv + vec2(x, y) * uCell).rgb, vec3(2.2));
  c /= 9.;
  float y = max(c.r, max(c.g, c.b));
  outColor = vec4(c * smoothstep(.42, .95, y), 1.);
}`,p=`
in vec2 vUv; out vec4 outColor; uniform sampler2D uPic; uniform vec2 uStep;
void main() {
  vec4 c = texture(uPic, vUv) * .196;
  c += (texture(uPic, vUv + uStep * 1.41) + texture(uPic, vUv - uStep * 1.41)) * .297;
  c += (texture(uPic, vUv + uStep * 3.29) + texture(uPic, vUv - uStep * 3.29)) * .094;
  c += (texture(uPic, vUv + uStep * 5.18) + texture(uPic, vUv - uStep * 5.18)) * .0105;
  outColor = c;
}`,m=`
precision highp sampler3D;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uPic, uNear, uFar, uDate;
uniform sampler3D uLut;
uniform vec2 uSize;        // 成品多大
uniform vec3 uWb, uHalation, uFade;
uniform float uGain, uHalo, uBloom, uGrain, uCoarse, uTint, uVignette, uSeed;
uniform vec4 uLeak;        // 从哪边漏进来、有多强、有多深、在哪一段
uniform float uStamp;
${c}
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float wave(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(i + uSeed), hash(i + 1. + uSeed), f); }
void main() {
  float aspect = uSize.x / uSize.y;
  vec2 p = (vUv - .5) * vec2(max(aspect, 1.), max(1. / aspect, 1.));
  float r = dot(p, p);
  // 便宜的镜头，四角有一点点软
  vec3 l = pow(mix(texture(uPic, vUv).rgb, textureLod(uPic, vUv, 1.6).rgb, smoothstep(.2, .7, r) * .55), vec3(2.2));
  // 光穿过胶片，从背面反回来，亮处外面多一圈红。只往暗的地方走，大片的白自己不会更白
  vec3 near = texture(uNear, vUv).rgb, far = texture(uFar, vUv).rgb;
  float own = dot(l, vec3(.3, .4, .3)), spill = max(dot(near, vec3(.45, .4, .15)) - own, 0.) * 1.5 + max(dot(far, vec3(.45, .4, .15)) - own * .8, 0.) * .9;
  l += uHalation * spill * uHalo + (max(near - l, 0.) * .6 + max(far - l * .5, 0.)) * uBloom;
  l *= uWb * uGain * (1. - uVignette * smoothstep(.12, .62, r));
  // 漏光：后盖没关严，暖色从一条边渗进来
  if (uLeak.y > 0.) {
    vec2 q = uLeak.x < .5 ? vec2(uLeak.x < .25 ? vUv.x : 1. - vUv.x, vUv.y) : vec2(1. - vUv.y, vUv.x);
    float edge = q.x / (uLeak.z * (.55 + .9 * wave(q.y * 2.6))), band = exp(-pow((q.y - uLeak.w) / .42, 2.));
    float hot = exp(-edge * edge * 2.2) * band, warm = exp(-edge * 1.5) * band;
    vec3 leak = vec3(1., .5, .1) * hot * .95 + vec3(.95, .13, .02) * warm * .8;
    l = 1. - (1. - clamp(l, 0., 1.)) * (1. - clamp(leak * uLeak.y, 0., 1.));
  }
  // 高光慢慢收，不会一下子死白
  l = mix(l, 1. - exp(-(l - .62) / .38) * .38, step(.62, l));
  vec3 s = pow(clamp(l, 0., 1.), vec3(1. / 2.2));
  s = texture(uLut, s * (32. / ${u}.) + .5 / ${u}.).rgb;
  s = uFade + s * (1. - uFade);
  // 颗粒：中间调最明显，最亮和最暗的地方都少。三个颜色各有一点自己的
  float y = dot(s, vec3(.299, .587, .114)), amount = uGrain * (.28 + .95 * smoothstep(0., .34, y) * (1. - smoothstep(.55, 1.05, y) * .72));
  vec2 res = uSize / max(uSize.x, uSize.y) * 1900. / uCoarse;
  // 转一点角度，不和照片的格子对齐，就没有编织一样的纹
  vec2 at = mat2(.8829, .4695, -.4695, .8829) * (vUv - .5) + 1.31;
  float g = grain(at, res, uSeed) - .5;
  vec3 dye = vec3(g);
  if (uTint > 0.) dye = mix(dye, vec3(g, grain(at, res, uSeed + 11.) - .5, grain(at, res, uSeed + 23.) - .5), uTint);
  vec3 a = clamp(.5 + dye * amount * 2.4, 0., 1.);
  s = mix(2. * s * a + s * s * (1. - 2. * a), sqrt(max(s, 0.)) * (2. * a - 1.) + 2. * s * (1. - a), step(.5, a));
  // 相机后背印上去的日期
  if (uStamp > 0.) { vec4 d = texture(uDate, vUv); s = 1. - (1. - clamp(s, 0., 1.)) * (1. - d.rgb * uStamp); }
  outColor = vec4(clamp(s, 0., 1.), 1.);
}`,h={0:`abcdef`,1:`bc`,2:`abged`,3:`abgcd`,4:`fgbc`,5:`afgcd`,6:`afgedc`,7:`abc`,8:`abcdefg`,9:`abcdfg`},g=new Map,_=e=>{let t=g.get(e);return t||((t=fetch(l[e]).then(e=>e.blob()).then(async e=>{let t=await createImageBitmap(e),n=document.createElement(`canvas`);n.width=t.width,n.height=t.height;let r=n.getContext(`2d`,{willReadFrequently:!0});r.drawImage(t,0,0);let i=r.getImageData(0,0,n.width,n.height).data,a=new Uint8Array(1089*u*4);for(let e=0;e<u;e++)for(let t=0;t<u;t++){let r=((Math.floor(e/6)*u+t)*n.width+e%6*u)*4;a.set(i.subarray(r,r+132),(e*u*u+t*u)*4)}return a})).catch(()=>g.delete(e)),g.set(e,t)),t},v=e=>void _(e).catch(()=>{}),y=e=>{let t=e+0x6d2b79f5|0;return t=Math.imul(t^t>>>15,1|t),(((t=t+Math.imul(t^t>>>7,61|t)^t)^t>>>14)>>>0)/4294967296};async function b(r,i,a){var o;let s=await _(i),c=document.createElement(`canvas`),l=c.width=r.width,g=c.height=r.height,v=n[i],b=c.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,preserveDrawingBuffer:!0,powerPreference:`high-performance`});if(!b)throw Error(`no-webgl`);let x=b.createVertexArray(),S=b.createBuffer();b.bindVertexArray(x),b.bindBuffer(b.ARRAY_BUFFER,S),b.bufferData(b.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),b.STATIC_DRAW),b.enableVertexAttribArray(0),b.vertexAttribPointer(0,2,b.FLOAT,!1,0,0);let C=b.createTexture();b.bindTexture(b.TEXTURE_3D,C),b.pixelStorei(b.UNPACK_ALIGNMENT,1),b.texImage3D(b.TEXTURE_3D,0,b.RGBA8,u,u,u,0,b.RGBA,b.UNSIGNED_BYTE,s);for(let e of[b.TEXTURE_WRAP_S,b.TEXTURE_WRAP_T,b.TEXTURE_WRAP_R])b.texParameteri(b.TEXTURE_3D,e,b.CLAMP_TO_EDGE);for(let e of[b.TEXTURE_MIN_FILTER,b.TEXTURE_MAG_FILTER])b.texParameteri(b.TEXTURE_3D,e,b.LINEAR);let w={tex:C,w:u,h:u,target:b.TEXTURE_3D},T=e(b,l,g,r,{flip:!0,mip:!0}),E=!!b.getExtension(`EXT_color_buffer_float`),D=(t,n)=>{let r=e(b,t,n,null,E?{format:`rgba16f`}:{}),i=b.createFramebuffer();return b.bindFramebuffer(b.FRAMEBUFFER,i),b.framebufferTexture2D(b.FRAMEBUFFER,b.COLOR_ATTACHMENT0,b.TEXTURE_2D,r.tex,0),{tex:r,frame:i,w:t,h:n}},O=Math.max(l,g),k=new t(b,d,f,`bright`),A=new t(b,d,p,`blur`),j=new t(b,d,m,`print`),M=(e,t,n)=>{b.bindFramebuffer(b.FRAMEBUFFER,(t==null?void 0:t.frame)??null),b.viewport(0,0,(t==null?void 0:t.w)??l,(t==null?void 0:t.h)??g),e.use(n),b.drawArrays(b.TRIANGLE_STRIP,0,4)},N=e=>[Math.max(1,Math.round(l*e/O)),Math.max(1,Math.round(g*e/O))],P=[D(...N(480)),D(...N(480))],F=[D(...N(160)),D(...N(160))];M(k,P[0],{uPic:T,uCell:[1.2/P[0].w,1.2/P[0].h]});let I=(e,t)=>{for(let n=0;n<t;n++)M(A,e[1],{uPic:e[0].tex,uStep:[1/e[0].w,0]}),M(A,e[0],{uPic:e[1].tex,uStep:[0,1/e[0].h]})};I(P,2),M(A,F[0],{uPic:P[0].tex,uStep:[1/P[0].w,0]}),I(F,4);let L=Math.floor(a.seed),R=y(L)<(a.edge?.9:v.leak),z=a.date?e(b,1,1,function(e,t,n){let r=document.createElement(`canvas`),i=Math.min(1,1400/Math.max(e,t));r.width=Math.round(e*i),r.height=Math.round(t*i);let a=r.getContext(`2d`),o=Math.min(r.width,r.height)*.033,s=o*.54,c=o*.27,l=o*.13,u=0;for(let e of n)u+=e===` `?s*.72:e===`'`?s*.42:s+c;let d=r.width-u-Math.min(r.width,r.height)*.075,f=r.height-o-Math.min(r.width,r.height)*.07,p=(e,t,n,r)=>{a.beginPath(),a.moveTo(e,t),a.lineTo(n,r),a.stroke()};a.fillStyle=`#000`,a.fillRect(0,0,r.width,r.height),a.lineCap=`round`;for(let[e,t,r]of[[`rgb(255 74 12 / .55)`,l*1.9,o*.42],[`rgb(255 126 38)`,l,o*.1],[`rgb(255 196 120)`,l*.42,0]]){a.strokeStyle=e,a.lineWidth=t,a.shadowColor=`rgb(255 72 10)`,a.shadowBlur=r;let i=d;for(let e of n){if(e===` `){i+=s*.72;continue}if(e===`'`){p(i+s*.2,f,i+s*.12,f+o*.2),i+=s*.42;continue}let t=.09*o,n=h[e]??``,r=f+o/2,a=i+s,u=l*.75,d=e=>(f+o-e)*.09;n.includes(`a`)&&p(i+u+d(f),f,a-u+d(f),f),n.includes(`g`)&&p(i+u+d(r),r,a-u+d(r),r),n.includes(`d`)&&p(i+u,f+o,a-u,f+o),n.includes(`f`)&&p(i+d(f+t),f+t,i+d(r-t),r-t),n.includes(`b`)&&p(a+d(f+t),f+t,a+d(r-t),r-t),n.includes(`e`)&&p(i+d(r+t),r+t,i+d(f+o-t),f+o-t),n.includes(`c`)&&p(a+d(r+t),r+t,a+d(f+o-t),f+o-t),i+=s+c}}return r}(l,g,a.date),{flip:!0}):T;M(j,null,{uPic:T,uNear:P[0].tex,uFar:F[0].tex,uDate:z,uLut:w,uSize:[l,g],uWb:v.wb,uHalation:v.halation,uFade:v.fade,uGain:v.gain,uHalo:v.halo,uBloom:v.bloom,uGrain:v.grain,uCoarse:v.size,uTint:v.tint,uVignette:v.vignette,uSeed:L%997/7,uLeak:[y(L+1),R?a.edge?.95:.45+y(L+2)*.4:0,.1+y(L+3)*(a.edge?.3:.16),.2+y(L+4)*.6],uStamp:+!!a.date});let B=document.createElement(`canvas`);return B.width=l,B.height=g,B.getContext(`2d`).drawImage(c,0,0),(o=b.getExtension(`WEBGL_lose_context`))==null||o.loseContext(),B}export{b as t,v as warm};