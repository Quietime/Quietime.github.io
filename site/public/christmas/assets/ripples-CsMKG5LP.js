import{a as e,n as t}from"./gl-C4IzOww3.js";import{Wo as n}from"./index-sfnv2bP9.js";var r=`
in vec2 aAt;
out vec2 vUv;
void main() { vUv = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`,i=`
in vec2 vUv;
out vec2 outField;
uniform sampler2D uField;
uniform vec2 uCell;       // 一格有多大
uniform float uAspect;
uniform vec4 uDrop[10];   // x、y、半径、力度
vec2 at(float x, float y) { return textureLod(uField, vUv + vec2(x, y) * uCell, 0.).rg; }
void main() {
  vec2 f = textureLod(uField, vUv, 0.).rg;
  // 九点拉普拉斯，各个方向传得一样快，圈才是圆的
  vec2 l = (at(1., 0.) + at(-1., 0.) + at(0., 1.) + at(0., -1.)) * .6667 + (at(1., 1.) + at(-1., 1.) + at(1., -1.) + at(-1., -1.)) * .16667 - f * 3.3333;
  // 靠近边缘时慢慢吸掉，不会弹回来
  vec2 b = min(vUv, 1. - vUv) / uCell;
  float rim = smoothstep(0., 14., min(b.x, b.y));
  // 第二项是水的黏性：越细的波纹消得越快，大圈传得远，小雨点一会儿就平了
  float v = (f.g + l.r * .36 + l.g * .022) * mix(.9, .9975, rim), h = (f.r + v) * mix(.96, .9992, rim);
  for (int i = 0; i < 10; i++) {
    if (uDrop[i].w == 0.) continue;
    vec2 d = (vUv - uDrop[i].xy) * vec2(uAspect, 1.) / uDrop[i].z;
    // 中间按下去，旁边鼓起来，水的总量不变
    float r = dot(d, d);
    h -= uDrop[i].w * (1. - r) * exp(-r);
  }
  outField = vec2(h, v);
}`,a=class{constructor(e,a,o,s=300){n(this,`time`,0),n(this,`ok`,void 0),n(this,`cells`,[0,0]),n(this,`fields`,[]),n(this,`queue`,[]),n(this,`left`,0),n(this,`aspect`,1),n(this,`gl`,void 0),n(this,`program`,void 0),n(this,`long`,void 0),this.gl=e,this.long=s;let c=!!(e.getExtension(`EXT_color_buffer_float`)??e.getExtension(`EXT_color_buffer_half_float`));this.program=new t(e,r,i,`step`);let l=e.createVertexArray(),u=e.createBuffer();e.bindVertexArray(l),e.bindBuffer(e.ARRAY_BUFFER,u),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),this.resize(a,o),this.ok=c&&(!this.fields.length||e.checkFramebufferStatus(e.FRAMEBUFFER)===e.FRAMEBUFFER_COMPLETE)}get field(){return this.fields[0].tex}get cell(){return[1/this.cells[0],1/this.cells[1]]}resize(t,n){if(!t||!n)return;let r=this.gl,i=this.long/Math.max(t,n),a=Math.round(t*i),o=Math.round(n*i);if(this.aspect=t/n,a!==this.cells[0]||o!==this.cells[1]){this.cells=[a,o];for(let e of this.fields)r.deleteFramebuffer(e.frame),r.deleteTexture(e.tex.tex);this.fields=[0,1].map(()=>{let t=e(r,a,o,null,{format:`rg16f`}),n=r.createFramebuffer();return r.bindFramebuffer(r.FRAMEBUFFER,n),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,t.tex,0),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT),{tex:t,frame:n}})}}push(e,t,n,r,i=0){this.queue.push({x:e,y:t,r:n,k:r,at:this.time+i})}step(e){let t=this.gl;for(this.time+=e,t.disable(t.BLEND),t.viewport(0,0,...this.cells),this.left=Math.min(this.left+e,.05);this.left>=1/120;this.left-=1/120){let e=new Float32Array(40),n=this.time-this.left+1/120,r=this.queue.filter(e=>e.at<=n).slice(0,10);r.length&&(this.queue=this.queue.filter(e=>!r.includes(e))),r.forEach((t,n)=>e.set([t.x,t.y,t.r,t.k],n*4)),t.bindFramebuffer(t.FRAMEBUFFER,this.fields[1].frame),this.program.use({uField:this.fields[0].tex,uCell:this.cell,uAspect:this.aspect,uDrop:e}),t.drawArrays(t.TRIANGLE_STRIP,0,4),this.fields.reverse()}t.bindFramebuffer(t.FRAMEBUFFER,null)}};export{a as n,r as t};