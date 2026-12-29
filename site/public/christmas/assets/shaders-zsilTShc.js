var e=`
const float PI = 3.14159265;
uniform sampler2D uNoise;
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
// 冲印：与 sky/grade.ts 的 develop 相同
vec3 develop(vec3 c) {
  vec3 x = max(c, 0.);
  vec3 v = min(vec3(1.), x * (1.18 + x * .42) / (1. + x * 1.36));
  float l = lum(v);
  v = clamp(l + (v - l) * 1.32, 0., 1.);
  return mix(v * 12.92, 1.055 * pow(max(v, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, v));
}
// 从 1 降到 0：a 以下是 1，b 以上是 0
float fall(float a, float b, float x) { return 1. - smoothstep(a, b, x); }
float sq(float x) { return x * x; }
/** 两个地方的光合在一起。按眼睛感受的明暗来混，不然亮的那边只来一点点，就会在暗的那边画出一道边。 */
vec3 blend(vec3 a, vec3 b, float w) { vec3 m = mix(sqrt(max(a, 0.)), sqrt(max(b, 0.)), w); return m * m; }
float dither(vec2 p) { return (texelFetch(uNoise, ivec2(p) & 255, 0).a - .5) / 255.; }
`,t=`
uniform float uAz0;
uniform vec3 uHome;   // 横向、纵向每弧度多少，地平线高度
uniform float uLook;  // 0 平视，1 抬头
uniform mat3 uCam;    // 抬头时的右、上、前
uniform vec2 uZoom;
vec3 along(float az, float alt) { float c = cos(alt); return vec3(c * sin(az), sin(alt), c * cos(az)); }
float turn(vec3 d) { return atan(d.x * cos(uAz0) - d.z * sin(uAz0), d.z * cos(uAz0) + d.x * sin(uAz0)); }
vec3 project(vec3 d, float daz, float alt) {
  vec2 home = vec2(daz * uHome.x, uHome.z + log(tan(PI * .25 + clamp(alt, -1.35, 1.5) * .5)) * uHome.y);
  vec3 r = d * uCam;
  vec2 up = r.xy * uZoom / max(1. + r.z, .02);
  return vec3(mix(home, up, uLook), mix(1., r.z, step(.5, uLook)));
}
`,n=`
uniform float uTime;
// 云量从 0 到 1。body 是厚度，lit 是向光的一面
float clouds(vec3 d, float cover, vec3 light, out float lit) {
  vec2 p = d.xz / (max(d.y, 0.) + .16), w = uTime * vec2(.0021, .0009);
  float a = textureLod(uNoise, p * .042 + w, 0.).r, b = textureLod(uNoise, p * .15 + w * 1.7, 0.).r, c = textureLod(uNoise, p * .46 + w * 2.6, 0.).g;
  float n = a * .58 + b * .29 + c * .13;
  vec2 q = p + normalize(light.xz + 1e-4) * .5;
  float n2 = textureLod(uNoise, q * .042 + w, 0.).r * .58 + textureLod(uNoise, q * .15 + w * 1.7, 0.).r * .29 + c * .13;
  float edge = .5 + (.5 - cover) * .62;
  lit = clamp(.55 + (n - n2) * 4.2, 0., 1.);
  return smoothstep(edge - .02, edge + mix(.13, .24, cover), n) * smoothstep(.0, .05, cover) * smoothstep(-.01, .05, d.y);
}
`,r=`
// 画面上的一点看向哪里
vec3 gazeAt(vec2 at, out float daz, out float alt) {
  daz = at.x / uHome.x; alt = 2. * atan(exp((at.y - uHome.z) / uHome.y)) - PI * .5;
  vec3 d = along(uAz0 + daz, alt);
  if (uLook > 0.) {
    vec2 q = at / uZoom;
    vec3 r = vec3(2. * q, 1. - dot(q, q)) / (1. + dot(q, q));
    d = normalize(mix(d, uCam * r, uLook));
    alt = asin(clamp(d.y, -1., 1.));
    daz = turn(d);
  }
  return d;
}
float ridge(float x, float f, float s) {
  return textureLod(uNoise, vec2(x * f + s, s * .37 + .11), 0.).r * .8 + textureLod(uNoise, vec2(x * f * 4.3 + s, s * .71 + .43), 0.).r * .2;
}
// 三层远山各自的高度
float hill(float daz, float k) { return (.085 - k * .024) * smoothstep(.12, .85, ridge(daz, .42 + k * .23, 3.1 + k * 1.7)) + .004; }
`,i=`
in vec2 aAt;
out vec2 vAt;
void main() { vAt = aAt; gl_Position = vec4(aAt, 0., 1.); }`,a=e+t+n+r+`
in vec2 vAt;
out vec4 outColor;
uniform vec2 uSplit;                 // 两片天空的分界与过渡宽度
uniform sampler2D uSkyA, uSkyB;
uniform vec3 uSunA, uSunB, uGlowA, uGlowB, uLitA, uLitB, uShadeA, uShadeB, uAmbA, uAmbB;
uniform vec2 uAirA, uAirB;           // 云量，阴沉
uniform vec3 uMoonDir, uMoonGlow;
uniform mat3 uStars;
uniform float uDark;
uniform vec3 uStage;                 // 远处舞台：方位，高度，亮度

vec3 heaven(vec3 d, float alt, sampler2D sky, vec3 sun, vec3 glow, vec3 lit, vec3 shade, vec2 air) {
  float rel = acos(clamp(dot(normalize(d.xz + 1e-5), normalize(sun.xz + 1e-5)), -1., 1.)) / PI;
  vec3 c = texture(sky, vec2(pow(rel, .6667) * .9583 + .0208, sqrt(clamp(alt / (PI * .5), 0., 1.)) * .96875 + .0156)).rgb;
  float s = max(dot(d, sun), 0.);
  // 太阳本身，外面一圈柔光
  c += glow * (smoothstep(.99955, .99985, s) * 9. + pow(s, 420.) * .9 + pow(s, 24.) * .07) * (1. - air.y);
  vec3 grey = vec3(lum(c)) * vec3(.94, .97, 1.04);
  c = mix(c, mix(grey, shade, .55), air.y * .85);
  float side, body = clouds(d, air.x, sun, side);
  float m = max(dot(d, uMoonDir), 0.);
  vec3 cloud = mix(shade, lit, side) + uMoonGlow * (pow(m, 90.) * 1.4 + pow(m, 9.) * .35) * (.4 + side);
  return mix(c, cloud, body * mix(.82, .96, air.y));
}
void main() {
  float daz, alt;
  vec3 d = gazeAt(vAt, daz, alt);
  float half_ = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, vAt.x);
  float up = max(alt, .002);
  vec3 a = vec3(0.), b = vec3(0.);
  if (half_ < .999) a = heaven(d, up, uSkyA, uSunA, uGlowA, uLitA, uShadeA, uAirA);
  if (half_ > .001) b = heaven(d, up, uSkyB, uSunB, uGlowB, uLitB, uShadeB, uAirB);
  vec3 c = half_ < .001 ? a : half_ > .999 ? b : blend(a, b, half_);
  vec2 air = mix(uAirA, uAirB, half_);
  vec3 amb = blend(uAmbA, uAmbB, half_);
  // 月亮照亮的空气
  float m = max(dot(d, uMoonDir), 0.);
  c += uMoonGlow * (pow(m, 1400.) * .55 + pow(m, 160.) * .2 + pow(m, 12.) * .05) * (1. - air.x * .5);
  // 银河
  if (uDark > .01 && alt > 0.) {
    vec3 e = d * uStars;
    float b = asin(clamp(dot(e, vec3(-.86766, -.19808, .45598)), -1., 1.));
    float l = atan(dot(e, vec3(.49411, -.44483, .74698)), dot(e, vec3(-.05488, -.87344, -.48384)));
    float wisps = texture(uNoise, vec2(l * .32, b * .9)).r * .7 + texture(uNoise, vec2(l * 1.1, b * 2.7 + .3)).g * .3;
    float rift = smoothstep(.38, .62, texture(uNoise, vec2(l * .55 + .2, b * 1.6)).r) * exp(-sq(b / .09));
    float way = exp(-sq(b / .2)) * (.35 + .65 * fall(0., 1.9, abs(l))) * smoothstep(.25, .75, wisps) * (1. - rift * .75);
    c += vec3(.017, .0165, .021) * way * uDark * (1. - air.x) * smoothstep(0., .5, alt);
  }
  // 远山，一层比一层淡
  vec3 far = c;
  float edge = fwidth(alt) + 1e-4;
  for (int i = 0; i < 3; i++) {
    float k = float(i), inside = fall(-edge, edge, alt - hill(daz, k));
    vec3 slope = amb * mix(vec3(.05, .075, .07), vec3(.15, .055, .075), k * .5);
    c = mix(c, mix(slope, far, .74 - k * .22), inside);
  }
  // 山后面有光，像演出还没散场
  float s = length(vec2((daz - uStage.x) * .55, max(alt - uStage.y * .6, 0.)));
  c += vec3(1., .5, .42) * uStage.z * .06 * exp(-s * 13.) * smoothstep(-.01, .01, alt);
  if (alt < 0.) c = mix(c, amb * vec3(.34, .11, .15) + vec3(.009, .004, .009), fall(-.03, 0., alt));
  outColor = vec4(develop(c) + dither(gl_FragCoord.xy) * 1.4, 1.);
}`,o=e+t+n+`
in vec4 aStar;   // 赤经、赤纬、星等、色指数
uniform mat3 uStars;
uniform vec2 uSplit, uCloud;
uniform float uLimit, uPx, uGain;
out vec4 vColor;
vec3 tint(float bv) {
  return bv < .4 ? mix(vec3(.66, .77, 1.), vec3(1., .985, .97), clamp((bv + .3) / .7, 0., 1.)) : mix(vec3(1., .985, .97), vec3(1., .74, .48), clamp((bv - .4) / 1.4, 0., 1.));
}
void main() {
  float ca = cos(aStar.y);
  vec3 d = uStars * vec3(ca * cos(aStar.x), ca * sin(aStar.x), sin(aStar.y));
  float alt = asin(clamp(d.y, -1., 1.)), daz = turn(d);
  vec3 p = project(d, daz, alt);
  float seen = clamp((uLimit - aStar.z) * .9, 0., 1.);
  gl_Position = vec4(p.xy, 0., 1.);
  float side, w = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, p.x);
  float cover = clouds(d, mix(uCloud.x, uCloud.y, w), vec3(1., 0., 0.), side);
  // 越靠近地平线，空气越厚，闪得越厉害
  float phase = aStar.x * 91. + aStar.y * 57.;
  float flicker = 1. - (.12 + .38 * exp(-alt * 4.)) * (.5 + .5 * sin(uTime * (3.1 + fract(phase) * 4.) + phase));
  float power = pow(10., -.17 * (aStar.z - 1.)) * uGain;
  float size = clamp(1.7 + power * 1.5, 1.5, 6.5);
  gl_PointSize = size * uPx;
  float a = seen * flicker * (1. - cover) * smoothstep(.035, .16, alt) * min(1., .35 + power * .6);
  if (a < .01 || p.z < -.2) gl_Position = vec4(3., 3., 0., 1.);
  vColor = vec4(tint(aStar.w), a);
}`,s=`
in vec4 vColor;
out vec4 outColor;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float core = exp(-r * r * 9.), halo = exp(-r * r * 2.6) * .28 * (1. - r);
  outColor = vec4(vColor.rgb * vColor.a * max(core + halo, 0.), 0.);
}`,c=e+t+`
in vec2 aStar;
uniform mat3 uStars;
out float vA;
void main() {
  float ca = cos(aStar.y);
  vec3 d = uStars * vec3(ca * cos(aStar.x), ca * sin(aStar.x), sin(aStar.y));
  float alt = asin(clamp(d.y, -1., 1.));
  vec3 p = project(d, turn(d), alt);
  vA = smoothstep(.0, .12, alt) * smoothstep(-.1, .25, p.z);
  gl_Position = vec4(p.xy, 0., 1.);
}`,l=`
in float vA;
uniform float uAlpha;
out vec4 outColor;
void main() { outColor = vec4(vec3(.80, .84, 1.) * vA * uAlpha, 0.); }`,u=`
in vec2 aAt;
uniform vec2 uAt, uSize;
out vec2 vAt;
void main() { vAt = aAt; gl_Position = vec4(uAt + aAt * uSize, 0., 1.); }`,d=e+t+n+r+`
in vec2 vAt;
out vec4 outColor;
uniform sampler2D uMap;
uniform vec3 uLight, uDirection, uTint;
uniform vec3 uTurn;     // 自转轴的倾斜、天平动的纬度与经度
uniform float uNight, uCover, uSoft;
uniform vec2 uAt, uSize;
void main() {
  vec2 p = vAt * 1.06;
  float r = length(p);
  if (r > 1.06) discard;
  vec3 n = vec3(p, sqrt(max(0., 1. - min(r, 1.) * min(r, 1.))));
  float c = cos(-uTurn.x), s = sin(-uTurn.x);
  vec3 q = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z);
  c = cos(uTurn.y); s = sin(uTurn.y);
  q = vec3(q.x, c * q.y + s * q.z, -s * q.y + c * q.z);
  float lon = atan(q.x, q.z) + uTurn.z, lat = asin(clamp(q.y, -1., 1.));
  // 接缝处经度会跳一圈，按两种算法里变化小的那个取贴图层级
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
  vec3 map = textureGrad(uMap, uv, vec2(fwidth(p.x) * .16, 0.), vec2(0., fwidth(p.y) * .32)).rgb;
  float rock = lum(pow(map, vec3(2.2)));
  // 月面像撒了粉，边缘不会变暗
  float mu0 = dot(n, uLight), face = max(n.z, .02);
  float lit = max(mu0, 0.) / (max(mu0, 0.) + face) * 2.;
  lit = mix(lit, smoothstep(0., .14, mu0), .55);
  vec3 col = mix(vec3(rock), vec3(1.), .1) * uTint * (lit * 1.75 + .012 * uNight);
  float side, cover = clouds(uDirection, uCover, uLight, side);
  // 云很厚的时候，看不清月面，只剩一团柔光
  float veil = smoothstep(.7, 1., uCover), soft = uSoft + veil * .34;
  col = mix(col, vec3(lum(col)) * uTint, veil * .5);
  float a = fall(1. - soft, 1. + min(soft, .05), r);
  float solid = smoothstep(-.03, .12, mu0) * mix(.9, 1., uNight);
  a *= 1. - max(cover, veil * .8) * .9;
  // 快落山的时候，远山会挡住它
  float daz, alt;
  gazeAt(uAt + vAt * uSize, daz, alt);
  if (alt < .1) { float e = fwidth(alt) + 1e-4; a *= smoothstep(-e, e, alt - max(hill(daz, 0.), max(hill(daz, 1.), hill(daz, 2.)))); }
  outColor = vec4(develop(col * mix(1.1, 1.35, uNight)) * a, a * solid);
}`,f=`
in vec2 vAt;
out vec4 outColor;
uniform vec4 uColor;
void main() { float r = length(vAt); outColor = vec4(uColor.rgb * uColor.a * (exp(-r * r * 60.) + exp(-r * r * 7.) * .22 * (1. - r)), 0.); }`,p=`
uniform vec4 uEye;       // 眼睛高度，横向与纵向焦距，地平线
uniform float uDrop;     // 抬头时草地往下退
uniform vec2 uTurn;      // 抬头左右看时草地转过的量，和一圈有多宽
uniform vec2 uSplit;
uniform vec3 uAmbA, uAmbB, uSunLightA, uSunLightB, uMoonLight, uHazeA, uHazeB;
uniform vec4 uSunViewA, uSunViewB;   // 视空间里的太阳方向，w 是逆光强度
uniform vec3 uMoonView;
uniform vec4 uLamp;      // 灯的位置和亮度
uniform vec2 uFrost;     // 左右两边落了多少雪
const vec3 SNOW = vec3(.84, .88, .96);
float ground(vec2 p) {
  return .16 * sin(p.x * .42 + 1.3) * sin(p.y * .31 + .4) + .1 * sin(p.x * .9 - p.y * .5) + .34 * exp(-(p.x * p.x * .05 + (p.y - 8.2) * (p.y - 8.2) * .16)) - .06;
}
vec2 toScreen(vec3 w) { return vec2(w.x / w.z * uEye.y, uEye.w + (w.y - uEye.x) / w.z * uEye.z - uDrop); }
`,m=`
in vec2 aAt;
uniform vec4 uEye;
uniform float uDrop;
out vec2 vAt;
void main() { vAt = vec2(aAt.x, mix(-1.3, uEye.w + .004, aAt.y * .5 + .5)); gl_Position = vec4(vAt.x, vAt.y - uDrop, 0., 1.); }`,h=e+p+`
in vec2 vAt;
out vec4 outColor;
uniform float uTime;
void main() {
  float z = uEye.x * uEye.z / max(uEye.w + .012 - vAt.y, .012), x = vAt.x * z / uEye.y;
  float half_ = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, vAt.x);
  vec3 amb = blend(uAmbA, uAmbB, half_), sun = blend(uSunLightA, uSunLightB, half_), haze = blend(uHazeA, uHazeB, half_);
  vec2 p = vec2(x, z);
  float n = texture(uNoise, p * vec2(.05, .032)).r, f = texture(uNoise, p * vec2(.21, .09)).g;
  vec3 pink = mix(vec3(.25, .045, .08), vec3(.56, .15, .2), smoothstep(.3, .72, n * .6 + f * .4));
  vec3 alb = mix(pink, vec3(.09, .115, .07), fall(.3, .56, n) * .5);
  alb = mix(alb, SNOW, mix(uFrost.x, uFrost.y, half_) * (.24 + .4 * smoothstep(.35, .7, f)));
  float wave = texture(uNoise, vec2(x * .03 - uTime * .012, z * .02)).r;
  vec3 c = alb * (amb + sun * (.5 + .4 * wave) + uMoonLight * (.5 + .7 * wave));
  // 横着的一条条深浅，是远处一垄一垄的草
  float row = texture(uNoise, vec2(vAt.x * .9 / uEye.y * .4, log(z) * 1.9)).r;
  c *= .72 + .56 * smoothstep(.3, .7, row);
  c = mix(c, haze, (1. - exp(-z * .009)) * .62);
  outColor = vec4(develop(c) + dither(gl_FragCoord.xy), 1.);
}`,g=`
uniform vec3 uNest;      // 小家伙坐的地方：横着的角度、多远、占多宽（米，0 是没有它）
uniform sampler2D uWind;
uniform float uTime;
uniform vec4 uWave[3];   // 想你：圆心 x、z，半径，力度
uniform vec4 uField;     // 风场覆盖的范围：x 半宽、z 起、z 止
float gustAt(vec2 p) { return textureLod(uNoise, vec2(p.x * .022 - uTime * .031, p.y * .03 + uTime * .006), 0.).r; }
// 往哪边推，和那一圈有多亮
vec3 pushAt(vec2 p) {
  vec2 cell = vec2(p.x / uField.x * .5 + .5, (p.y - uField.y) / (uField.z - uField.y));
  vec3 push = vec3(textureLod(uWind, clamp(cell, 0., 1.), 0.).xy, 0.);
  for (int i = 0; i < 3; i++) {
    vec2 to = p - uWave[i].xy;
    float r = length(to), ring = exp(-sq((r - uWave[i].z) / .55)) * uWave[i].w;
    push += vec3(to / max(r, .2) * ring * .85, ring);
  }
  return push;
}
// 弯曲而不是平移：根不动，梢走得最远，总长不变
vec3 stalk(vec2 p, float h, float y, float bend, float deep) {
  float k = y * y * (1.6 - .6 * y), drop = (1. - cos(bend * y)) * .5 + abs(deep) * .22 * y;
  return vec3(p.x + sin(bend) * k * h, ground(p) + y * h * (1. - drop) - .04, p.y - deep * k * h * .4);
}
`,_=e+p+g+`
in vec2 aAt;             // x -1..1，y 0..1
in vec4 aPlace;          // x、z、高、宽
in vec4 aKind;           // 图案，明暗，粉的程度，相位
out vec3 vUv;
out vec4 vShade;
out vec3 vLight;
out vec3 vBack;
out vec3 vHaze;
out float vFrost;
void main() {
  vec2 p = aPlace.xy;
  if (uTurn.y > 0.) p.x = (mod(p.x / p.y - uTurn.x + uTurn.y * .5, uTurn.y) - uTurn.y * .5) * p.y;
  float h = aPlace.z, y = aAt.y;
  // 大风一阵一阵扫过去，草自己再轻轻晃
  float gust = gustAt(p);
  vec3 push = pushAt(p);
  float lean = (gust - .42) * .85 + sin(uTime * (1.1 + aKind.y * .5) + aKind.w * 6.28) * .035 + push.x, deep = (gust - .5) * .2 + push.y, glow = push.z;
  vec3 w = stalk(p, h, y, clamp(lean, -1.25, 1.25), deep);
  w.x += aAt.x * aPlace.w * .5;
  vec2 s = toScreen(w);
  gl_Position = vec4(s, 0., 1.);
  float half_ = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, s.x);
  vec3 amb = blend(uAmbA, uAmbB, half_), sun = blend(uSunLightA, uSunLightB, half_);
  vec4 view = mix(uSunViewA, uSunViewB, half_);
  float side = aAt.x * .5;
  float facing = .5 + .32 * side * sign(view.x) + .25 * lean;
  float lampAt = length(vec3(w.x, w.y, w.z) - uLamp.xyz);
  vec3 lamp = vec3(1., .56, .24) * uLamp.w / (.25 + lampAt * lampAt * 1.6);
  vLight = amb * (.55 + .5 * y) + sun * facing * (.35 + .65 * y) + uMoonLight * (.4 + .6 * y) * (.62 + .55 * gust) + lamp + vec3(1., .5, .46) * glow * .07;
  // 逆光时草尖会透亮
  vec3 dir = normalize(vec3(s.x / uEye.y, (s.y - uEye.w) / uEye.z, 1.));
  vBack = sun * view.w * pow(max(dot(dir, view.xyz), 0.), 5.) * .8 + uMoonLight * pow(max(dot(dir, uMoonView), 0.), 6.) * 1.4;
  vUv = vec3(aAt.x * .5 + .5, y, aKind.x);
  float patch_ = textureLod(uNoise, p * vec2(.11, .085) + .37, 0.).r;
  vShade = vec4(clamp(aKind.y * .55 + smoothstep(.34, .66, patch_) * .6 - .06, 0., 1.), aKind.z, smoothstep(1.15, 2.3, p.y), (1. - exp(-p.y * .011)) * .7);
  vHaze = mix(uHazeA, uHazeB, half_);
  // 雪落在草尖上，有的地方多，有的地方少
  vFrost = mix(uFrost.x, uFrost.y, half_) * (.35 + .65 * smoothstep(.3, .66, patch_)) * smoothstep(.42, 1., y);
}`,v=e+`
in vec3 vUv;
in vec4 vShade;
in vec3 vLight;
in vec3 vBack;
in vec3 vHaze;
in float vFrost;
out vec4 outColor;
uniform sampler2D uTuft;
uniform float uDusk;
void main() {
  vec4 t = texture(uTuft, vec2((vUv.x + vUv.z) * .25, 1. - vUv.y));
  float a = t.a * vShade.z;
  if (a < .012) discard;
  vec3 m = t.rgb / max(t.a, .02);          // r 粉，g 明暗，b 透光
  vec3 leaf = mix(vec3(.055, .075, .035), vec3(.16, .16, .075), m.g);
  vec3 pink = mix(mix(vec3(.27, .035, .075), vec3(.68, .19, .25), m.g), mix(vec3(.33, .05, .06), vec3(.74, .27, .25), m.g), vShade.y);
  vec3 alb = mix(leaf, pink, m.r) * mix(.46, 1.24, vShade.x);
  // 夜里眼睛分不清那么多颜色
  alb = mix(alb, vec3(lum(alb)) * vec3(1.02, .9, 1.06), uDusk * .34);
  alb = mix(alb, vec3(.84, .88, .96), vFrost * (.3 + .5 * m.g));
  vec3 c = alb * vLight * mix(.16, 1.06, smoothstep(.05, .9, vUv.y)) + alb * vBack * m.b;
  c = mix(c, vHaze, vShade.w);
  outColor = vec4(develop(c) * a, a);
}`,y=e+p+g+`
in vec3 aAt;             // x、y；z 是 0 画茎，1 画花
in vec4 aPlace;          // 横着的角度，多远，多高，花有多大
in vec4 aSeed;           // 左右转，仰头，相位，哪一刻开的
in vec4 aInk;            // 左边瓣尖、瓣根，右边瓣尖、瓣根
in float aDouble;
uniform float uPx;       // 一米远处一个像素有多宽
out vec2 vAt;
out vec3 vLight, vBack, vHaze;
out float vFrost;
flat out float vPart, vDouble, vFar;
flat out vec2 vLift, vGrad;
flat out vec3 vTipA, vRootA, vTipB, vRootB;
vec3 ink(float f) { return pow(vec3(floor(f / 65536.), mod(floor(f / 256.), 256.), mod(f, 256.)) / 255., vec3(2.2)); }
void main() {
  float z = aPlace.y, t = aPlace.x;
  if (uTurn.y > 0.) t = mod(t - uTurn.x + uTurn.y * .5, uTurn.y) - uTurn.y * .5;
  // 正好挡在小家伙前面的，往旁边让一点
  float off = t - uNest.x, room = uNest.z / uNest.y + aPlace.w / z;
  if (uNest.z > 0. && z < uNest.y && abs(off) < room) t += (off < 0. ? -1. : 1.) * (room - abs(off));
  vec2 p = vec2(t * z, z);
  // 新的这一朵：茎先抽高，花再打开，开的那一下轻轻弹一弹
  float age = max(uTime - aSeed.w, 0.), rise = 1. - exp(-age * 1.7) * (1. + age * 1.7), at = max(age - 1.5, 0.), open_ = 1. - exp(-at * 2.6) * (cos(at * 4.2) + .3 * sin(at * 4.2));
  float h = aPlace.z * mix(.2, 1., rise), gust = gustAt(p);
  vec3 push = pushAt(p);
  float lean = clamp((gust - .42) * .8 + sin(uTime * (1.2 + aSeed.z * .7) + aSeed.z * 40.) * .055 + push.x, -1.1, 1.1), deep = (gust - .5) * .2 + push.y;
  vec3 w;
  // 花的右、上、正面
  float yaw = aSeed.x + sin(uTime * .7 + aSeed.z * 20.) * .05, up = aSeed.y - deep * .5 - (1. - open_) * .5, ca = cos(lean * .9), sa = sin(lean * .9);
  vec3 r = vec3(cos(yaw), 0., sin(yaw)), u = vec3(-sin(up) * sin(yaw), cos(up), sin(up) * cos(yaw)), n = vec3(cos(up) * sin(yaw), sin(up), -cos(up) * cos(yaw));
  mat2 roll = mat2(ca, -sa, sa, ca);
  r.xy = roll * r.xy; u.xy = roll * u.xy; n.xy = roll * n.xy;
  if (aAt.z < .5) { w = stalk(p, h, aAt.y, lean, deep); w.x += aAt.x * max(.0052, z * uPx * .75); }
  else w = stalk(p, h, 1., lean, deep) + (r * aAt.x * mix(.3, 1., clamp(open_, 0., 1.2)) + u * aAt.y * mix(.62, 1., clamp(open_, 0., 1.1))) * aPlace.w * mix(.34, 1., rise);
  vec2 s = toScreen(w);
  gl_Position = vec4(s, 0., 1.);
  float half_ = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, s.x);
  vec3 amb = blend(uAmbA, uAmbB, half_), sun = blend(uSunLightA, uSunLightB, half_);
  vec4 view = mix(uSunViewA, uSunViewB, half_);
  vec3 l = vec3(view.xy, view.z), lamp = vec3(1., .56, .24) * uLamp.w / (.3 + dot(w - uLamp.xyz, w - uLamp.xyz) * 1.5);
  float y = aAt.z < .5 ? aAt.y : 1.;
  // 花瓣很薄，背着光也是亮的
  vLight = amb * (.86 + .5 * max(n.y, 0.)) + sun * (.52 + .5 * abs(dot(n, l))) + uMoonLight * (1.9 + 1.2 * max(dot(n, uMoonView), 0.)) + lamp * 1.3 + vec3(1., .5, .46) * push.z * .1;
  vec3 dir = normalize(vec3(s.x / uEye.y, (s.y - uEye.w) / uEye.z, 1.));
  vBack = sun * view.w * pow(max(dot(dir, view.xyz), 0.), 4.) * .9 + uMoonLight * pow(max(dot(dir, uMoonView), 0.), 6.) * 1.2;
  vHaze = mix(uHazeA, uHazeB, half_);
  vFrost = mix(uFrost.x, uFrost.y, half_) * .5;
  vAt = aAt.z < .5 ? vec2(aAt.x, aAt.y) : aAt.xy;
  vPart = aAt.z; vDouble = aDouble; vFar = (1. - exp(-z * .011)) * .7;
  // 花心比花瓣高出一点，侧着看就会错开；花瓣往里收，背着光的那几片反而亮
  float det = r.x * u.y - u.x * r.y;
  vLift = vec2(n.x * u.y - u.x * n.y, r.x * n.y - n.x * r.y) / (abs(det) < .2 ? .2 : det) * .1;
  vGrad = -vec2(dot(r, l), dot(u, l)) * .3;
  vTipA = ink(aInk.x); vRootA = ink(aInk.y); vTipB = ink(aInk.z); vRootB = ink(aInk.w);
}`,b=e+`
in vec2 vAt;
in vec3 vLight, vBack, vHaze;
in float vFrost;
flat in float vPart, vDouble, vFar;
flat in vec2 vLift, vGrad;
flat in vec3 vTipA, vRootA, vTipB, vRootB;
out vec4 outColor;
uniform sampler2D uBloom;
uniform float uDusk;
void main() {
  vec3 c;
  float a;
  if (vPart < .5) {
    a = (1. - vAt.x * vAt.x) * smoothstep(.12, .5, vAt.y);
    c = vec3(.13, .17, .075) * vLight * mix(.4, 1., vAt.y);
  } else {
    vec2 uv = clamp(vAt * .5 + .5, .004, .996), q = vAt - vLift, cv = q / .2 * .5 + .5;
    vec2 dx = dFdx(vAt), dy = dFdy(vAt);
    vec4 t = textureGrad(uBloom, vec2((uv.x + step(.5, vDouble)) / 3., 1. - uv.y), dx * vec2(.5 / 3., .5), dy * vec2(.5 / 3., .5));
    float r = length(vAt), light = t.g / max(t.a, .05) * (1. + dot(vAt, vGrad));
    float side = smoothstep(-.012, .012, vAt.x);
    vec3 alb = mix(mix(vRootA, vTipA, smoothstep(.2, .92, r)), mix(vRootB, vTipB, smoothstep(.2, .92, r)), side);
    alb = mix(alb, vec3(lum(alb)) * vec3(1., .96, 1.06), uDusk * .16);
    alb = mix(alb, vec3(.84, .88, .96), vFrost * smoothstep(.4, 1., r));
    c = alb * vLight * mix(.5, 1.46, light) + alb * vBack * light;
    a = t.a;
    // 花心
    if (dot(q, q) < .04) {
      vec4 m = textureGrad(uBloom, vec2((clamp(cv.x, 0., 1.) + 2.) / 3., 1. - clamp(cv.y, 0., 1.)), dx / .2 * vec2(.5 / 3., .5), dy / .2 * vec2(.5 / 3., .5));
      vec3 core = mix(vec3(.36, .13, .015), vec3(.98, .66, .1), m.g / max(m.a, .05)) * vLight * 1.1;
      c = mix(c, core, m.a); a = max(a, m.a);
    }
  }
  if (a < .012) discard;
  c = mix(c, vHaze, vFar);
  outColor = vec4(develop(c) * a, a);
}`,x=`
in vec2 aAt;
out vec2 vAt;
void main() { vAt = aAt; gl_Position = vec4(aAt, 0., 1.); }`,S=`
in vec2 vAt;
out vec4 outColor;
uniform vec4 uPose;   // 歪头靠过去的角度，抬头，大小，躺下的角度
const float W = .56, H = 1.12;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * h * k / 6.; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a, pa = p - a;
  float l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1. / l2, y = dot(pa, ba), z = y - l2;
  vec3 q = pa * l2 - ba * y;
  float x2 = dot(q, q), y2 = y * y * l2, z2 = z * z * l2, k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
// 从背后看：坐着，抱着膝盖，戴着帽子。p.z 朝向我们
float body(vec3 p) {
  vec3 q = p;
  // 上半身从腰往上慢慢歪过去
  float t = smoothstep(.1, .9, q.y);
  q.xy = rot(uPose.x * t) * (q.xy - vec2(0., .1)) + vec2(0., .1);
  vec3 s = vec3(q.x, q.y, q.z * 1.18);
  float d = cone(s, vec3(0., .12, 0.), vec3(0., .5, .0), .285, .165);
  d = smin(d, cone(s, vec3(0., .02, -.12), vec3(0., .05, -.02), .31, .30), .12);
  for (float i = -1.; i < 2.; i += 2.) {
    d = smin(d, cone(s, vec3(.15 * i, .53, .0), vec3(.245 * i, .27, -.10), .085, .078), .09);
    d = smin(d, cone(s, vec3(.245 * i, .27, -.10), vec3(.10 * i, .22, -.34), .078, .06), .06);
  }
  // 布的褶子：从肩往下散开
  float a = atan(q.x, q.z), fold = (1. - smoothstep(.12, .56, q.y));
  d -= .0125 * fold * sin(a * 9. + sin(q.y * 7.) * 1.1) + .006 * fold * sin(a * 19. + q.y * 8.) + .0045 * (1. - smoothstep(.42, .5, abs(q.y - .45) * 4.)) * sin(q.x * 38. + q.y * 26.);
  // 帽子：后脑圆，顶上有一点尖，帽檐在前面
  vec3 h = q - vec3(0., .735, .0);
  h.yz = rot(uPose.y) * h.yz;
  float hood = length(h * vec3(1.03, .97, 1.)) - .168;
  hood = smin(hood, cone(h, vec3(0., .05, .02), vec3(0., .165, -.015), .12, .035), .1);
  hood = smin(hood, length((h - vec3(0., -.1, .015)) * vec3(1., 1.5, 1.)) - .115, .09);
  // 帽子中间那道缝
  hood += .0035 * (1. - smoothstep(0., .014, abs(h.x))) * step(0., h.z);
  d = smin(d, hood, .055);
  return d * .82;
}
float scene(vec3 p) {
  vec3 q = p / uPose.z;
  // 躺下：整个人转过去，头枕在草里，只比脚高一点
  if (uPose.w != 0.) q.xy = rot(uPose.w) * (q.xy - vec2(0., .25)) + vec2(0., .42);
  return max(body(q) * uPose.z, -p.y - .02);
}
void main() {
  vec4 sum = vec4(0.);
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.) / 3.;
    vec2 uv = vAt + o * vec2(dFdx(vAt.x), dFdy(vAt.y));
    vec3 ro = vec3(uv.x * W, (uv.y * .5 + .5) * H - .02, 1.5);
    float t = 0.;
    bool hit = false;
    for (int k = 0; k < 90; k++) { float d = scene(ro - vec3(0., 0., t)); if (d < .0008) { hit = true; break; } t += d; if (t > 3.) break; }
    if (!hit) continue;
    vec3 p = ro - vec3(0., 0., t);
    vec2 e = vec2(.0022, 0.);
    vec3 n = normalize(vec3(scene(p + e.xyy) - scene(p - e.xyy), scene(p + e.yxy) - scene(p - e.yxy), scene(p + e.yyx) - scene(p - e.yyx)));
    float ao = 1.;
    for (int k = 1; k < 6; k++) { float s = float(k) * .035; ao -= max(s - scene(p + n * s), 0.) * 3.2 / float(k + 1); }
    ao *= smoothstep(-.12, .3, p.y);
    sum += vec4(n.xy * .5 + .5, clamp(ao, 0., 1.), 1.);
  }
  outColor = vec4(sum.rgb / max(sum.a, 1.), sum.a / 9.);
}`,C=e+p+`
in vec2 aAt;
uniform vec3 uFoot;    // 坐的位置和大小
out vec2 vUv;
out vec3 vWorld;
void main() {
  vec3 w = vec3(uFoot.x - uTurn.x * uFoot.y + aAt.x * .56 * uFoot.z, ground(uFoot.xy) + (aAt.y * .5 + .5) * 1.12 * uFoot.z - .06, uFoot.y);
  vUv = aAt * .5 + .5;
  vWorld = w;
  gl_Position = vec4(toScreen(w), 0., 1.);
}`,w=e+p+`
in vec2 vUv;
in vec3 vWorld;
out vec4 outColor;
uniform sampler2D uBake;
uniform vec3 uCoat;
uniform float uSide, uAlpha;
void main() {
  vec4 g = texture(uBake, vUv);
  if (g.a < .01) discard;
  vec3 n = vec3(g.xy * 2. - 1., 0.);
  n.z = sqrt(max(0., 1. - dot(n.xy, n.xy)));
  vec3 amb = mix(uAmbA, uAmbB, uSide), sun = mix(uSunLightA, uSunLightB, uSide), haze = mix(uHazeA, uHazeB, uSide);
  vec4 sv = mix(uSunViewA, uSunViewB, uSide);
  // 视空间里 z 朝前，法线朝我们
  vec3 l = vec3(sv.xy, -sv.z), m = vec3(uMoonView.xy, -uMoonView.z);
  float ao = g.b, sky = .5 + .5 * n.y, rim = pow(1. - n.z, 2.6);
  vec3 lampTo = uLamp.xyz - vWorld;
  float lampD = dot(lampTo, lampTo);
  vec3 ld = normalize(vec3(lampTo.xy, -lampTo.z));
  vec3 lamp = vec3(1., .66, .46) * uLamp.w / (.3 + lampD * 1.2);
  vec3 lit = amb * (.45 + .75 * sky) * ao + sun * (max(dot(n, l) * .75 + .25, 0.) * mix(ao, 1., .5)) + uMoonLight * (max(dot(n, m) * .6 + .4, 0.) * 1.15) * ao + lamp * max(dot(n, ld) * .7 + .3, 0.);
  // 帽子顶上和肩上会积一点雪
  vec3 c = mix(uCoat, SNOW, (uSide < .5 ? uFrost.x : uFrost.y) * smoothstep(.3, .8, n.y) * .82) * lit;
  // 雨衣是半透的：背光的边会亮
  c += uCoat * (sun * sv.w * 1.3 + uMoonLight * 2.4) * rim * (.35 + .65 * sky);
  // 塑料面上的反光
  vec3 v = vec3(0., 0., 1.);
  float gloss = pow(max(dot(n, normalize(l + v)), 0.), 48.) * lum(sun) * .55 + pow(max(dot(n, normalize(m + v)), 0.), 26.) * lum(uMoonLight) * 2.6;
  c += (vec3(1., .97, .92) * gloss + amb * (.05 + .3 * rim) * sky + lamp * pow(max(dot(n, normalize(ld + v)), 0.), 22.) * .5) * ao;
  c = mix(c, haze, .035);
  outColor = vec4(develop(c) * g.a, g.a) * uAlpha;
}`,T=e+p+`
in vec2 aAt;
uniform vec3 uFoot;
uniform vec2 uOpen;    // 张开多少、人躺着时低多少
out vec2 vAt;
void main() {
  // 先举起来，再撑开
  vAt = aAt * vec2(.76, .74);
  float up = smoothstep(0., .5, uOpen.x);
  vec3 w = vec3(uFoot.x - uTurn.x * uFoot.y + vAt.x, ground(uFoot.xy) + mix(.42, .9, up) - uOpen.y + vAt.y, uFoot.y);
  gl_Position = vec4(toScreen(w), 0., 1.);
}`,E=e+p+`
in vec2 vAt;
out vec4 outColor;
uniform vec2 uOpen;
uniform vec3 uInk, uInkB; // 撑伞的人的颜色；两个人合撑一把，左右各一半
uniform float uSide, uWet, uTime;
float ring(float phi) { return abs(sin(phi * 4.)); }
void main() {
  float o = smoothstep(.3, 1., uOpen.x), a = mix(.055, .66, o), b = mix(.5, .37, o);
  vec2 q = vAt;
  q.x += q.y * .05;
  vec3 amb = mix(uAmbA, uAmbB, uSide), sun = mix(uSunLightA, uSunLightB, uSide);
  vec3 light = amb * 1.2 + uMoonLight * 1.8 + sun * .5 + vec3(1., .74, .56) * uLamp.w * .34;
  vec4 c = vec4(0.);
  // 伞杆，和顶上那一小截
  float pole = (1. - smoothstep(.004, .0085, abs(q.x))) * step(q.y, b * .98) * smoothstep(-.74, -.6, q.y);
  c = mix(c, vec4(light * .55, 1.), pole * .85);
  float tip = (1. - smoothstep(.006, .011, abs(q.x))) * step(b * .96, q.y) * step(q.y, b + .055);
  c = mix(c, vec4(light * .8, 1.), tip);
  float x = q.x / a, y = q.y / b, r = x * x + y * y;
  if (y > -.02 && r < 1.) {
    float z = sqrt(1. - r), edgeAA = smoothstep(1., .965, r);
    // 前后两层塑料：前面一层看得见边，后面一层透过来
    for (float i = -1.; i < 2.; i += 2.) {
      float phi = atan(x, z * i) + .2, s = ring(phi), hem = .17 * pow(s, .8);
      float over = smoothstep(hem - .012, hem + .012, y);
      if (over < .01) continue;
      float fres = pow(1. - z, 2.4), rib = 1. - smoothstep(.0, .055, s * sqrt(max(1. - y * y, 0.)));
      float band = (1. - smoothstep(.02, .085, y - hem)) * over;
      // 塑料上的反光，顺着伞骨弯过去
      float shine = exp(-pow((phi - .95) / .16, 2.)) * smoothstep(.12, .7, y) * smoothstep(1., .75, y) + exp(-pow((phi + .85) / .09, 2.)) * smoothstep(.2, .6, y) * smoothstep(.95, .7, y) * .6;
      float front = step(0., i);
      vec3 k = light * (.55 + .4 * fres) + (uMoonLight * 5. + amb * .8 + sun * .4) * shine * front;
      k = mix(k, mix(uInk, uInkB, smoothstep(-.015, .015, q.x)) * (light * 2.2 + .12), band * .94);
      k = mix(k, light * .95, rib * .5 * (1. - band));
      float al = (.075 + .42 * fres + shine * .4 * front + rib * .34 + band * .74) * mix(.45, 1., front) * over * edgeAA;
      // 落在伞面上的雨珠
      vec2 g = vec2(phi * 9., y * 13. + uTime * .5 * (.4 + s)); vec2 id = floor(g); vec4 h = fract(sin(vec4(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)), dot(id, vec2(7.7, 51.3)), dot(id, vec2(91.7, 3.1)))) * 43758.5);
      float bead = (1. - smoothstep(.1, .24, length(fract(g) - .3 - h.xy * .4))) * step(.62, h.z) * uWet * front * (1. - band);
      k = mix(k, light * 1.5 + uMoonLight * 2., bead * .8); al = max(al, bead * .5 * edgeAA);
      c = mix(c, vec4(k, 1.), clamp(al, 0., 1.) * smoothstep(0., .25, uOpen.x));
    }
  }
  if (c.a < .004) discard;
  outColor = vec4(develop(c.rgb / max(c.a, .001)) * c.a, c.a) * smoothstep(0., .12, uOpen.x);
}`,D=p+`
in vec4 aLight;   // x、离地多高、z、相位
in vec2 aAt;
uniform float uTime, uGlow, uBig;
out vec2 vAt;
out float vA;
void main() {
  float life = clamp(uGlow, 0., 1.), beat = .82 + .18 * sin(uTime * .9 + aLight.w * 6.28);
  vec3 w = vec3(aLight.x + sin(uTime * .31 + aLight.w * 9.) * .03, ground(aLight.xz) + aLight.y + sin(uTime * .43 + aLight.w * 5.) * .02, aLight.z);
  w.x -= uTurn.x * w.z;
  vAt = aAt;
  vA = life * beat;
  // 走远了的灯也还看得见
  gl_Position = vec4(toScreen(w) + aAt * vec2(uEye.y, uEye.z) * max(.17 * uBig / aLight.z, .011), 0., 1.);
}`,O=`
in vec2 vAt;
in float vA;
uniform vec3 uInk;     // 灯的颜色
out vec4 outColor;
void main() {
  float r = length(vAt);
  outColor = vec4((mix(uInk, vec3(1.), .55) * exp(-r * r * 90.) + uInk * exp(-r * r * 9.) * .3 * max(1. - r, 0.)) * vA, 0.);
}`,k=`
in vec2 aAt;
in vec4 aDrop;
uniform float uTime, uAspect, uDrop;
uniform vec4 uFall;    // 左雨、右雨、左雪、右雪
uniform vec4 uDry[2];  // 伞底下：横向正中、伞顶、半宽、撑开多少
uniform vec2 uSplit;
out vec3 vAt;
out float vSnow;
void main() {
  float near = aDrop.z, x = aDrop.x * 2.4 - 1.2;
  float w = smoothstep(uSplit.x - uSplit.y, uSplit.x + uSplit.y, x);
  float rain = mix(uFall.x, uFall.y, w), snow = mix(uFall.z, uFall.w, w), isSnow = step(rain, snow);
  float speed = mix(mix(1.5, 2.9, near), mix(.09, .19, near), isSnow);
  float y = fract(aDrop.y - uTime * speed * .5) * 2.5 - 1.25;
  float drift = mix(.07, sin(uTime * .8 + aDrop.w * 20.) * .05, isSnow);
  // 有几片离眼睛很近，虚成一团
  float close = smoothstep(.95, .99, near) * isSnow;
  vec2 size = mix(vec2(.0013 + near * .0011, .045 + near * .075), vec2(.0042 + near * near * .0088 + close * .02), isSnow);
  size.x /= uAspect;
  vec2 p = vec2(x + (y * .035 + drift * isSnow) / uAspect, y) + vec2(aAt.x * size.x + aAt.y * size.y * .06 * (1. - isSnow) / uAspect, aAt.y * size.y);
  // 雨滴用不了这么多，雪要密一点才像
  float level = max(rain * .66, snow);
  float shut = 0.;
  for (int i = 0; i < 2; i++) shut = max(shut, uDry[i].w * smoothstep(uDry[i].z, uDry[i].z * .84, abs(p.x - uDry[i].x - (p.y - uDry[i].y) * .035)) * step(p.y, uDry[i].y));
  vAt = vec3(aAt, step(aDrop.w, level) * mix(.16 + .24 * near, (.55 + .4 * near) * (1. - close * .68), isSnow) * (1. - shut * step(near, .86)));
  vSnow = isSnow;
  gl_Position = vec4(p, 0., 1.);
}`,A=`
in vec3 vAt;
in float vSnow;
out vec4 outColor;
uniform vec3 uTint, uFlake;
void main() {
  if (vAt.z < .001) discard;
  float r = dot(vAt.xy, vAt.xy), a = vSnow > .5 ? exp(-r * 2.6) * (1. - smoothstep(.6, 1., r)) : (1. - abs(vAt.x)) * (1. - smoothstep(.2, 1., abs(vAt.y)));
  outColor = vec4(vSnow > .5 ? uFlake : uTint, 1.) * a * vAt.z;
}`,j=e+t+`
in vec2 aAt;
uniform vec4 uSign;   // 方位、高度、半宽、半高
out vec2 vUv;
void main() {
  float daz = uSign.x + aAt.x * uSign.z, alt = uSign.y + aAt.y * uSign.w;
  vec3 p = project(along(uAz0 + daz, alt), daz, alt);
  vUv = aAt * .5 + .5;
  gl_Position = vec4(p.z < -.2 ? vec2(3.) : p.xy, 0., 1.);
}`,M=e+`
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uText;
uniform vec3 uFace;
uniform float uLit;
void main() {
  vec4 t = texture(uText, vec2(vUv.x, 1. - vUv.y));
  vec3 c = uFace * .55 + vec3(1., .78, .62) * uLit * 1.1;
  outColor = vec4(develop(c) * t.r + vec3(1., .5, .4) * t.g * uLit * .35, t.r);
}`;export{f as C,_ as D,v as E,E as O,j as S,o as T,d as _,C as a,k as b,a as c,h as d,m as f,c as g,l as h,w as i,T as k,i as l,D as m,b as n,e as o,O as p,y as r,u as s,S as t,p as u,x as v,s as w,M as x,A as y};