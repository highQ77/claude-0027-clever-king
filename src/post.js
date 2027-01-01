// 後製：螢幕空間環境光遮蔽（AO）＋電影感（色差、暗角、調色、底片顆粒）
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
const HF = { type: THREE.HalfFloatType, depthBuffer: false };

/** 渲染場景（MSAA）→ 由深度重建法線並計算 AO（半解析度）→ 保邊模糊 → 合成 */
export class ScenePass extends Pass {
  constructor(scene, camera) {
    super(); Object.assign(this, { scene, camera, intensity: 1 });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.a = new THREE.WebGLRenderTarget(4, 4, HF); this.b = new THREE.WebGLRenderTarget(4, 4, HF); this.quad = new FullScreenQuad();
    this.ao = mat(`varying vec2 u; uniform sampler2D d; uniform mat4 pi; uniform vec2 px; uniform float k;
      vec3 P(vec2 c){ vec4 v=pi*vec4(vec3(c,texture2D(d,c).r)*2.-1.,1.); return v.xyz/v.w; }
      void main(){ if(texture2D(d,u).r>=.99999){ gl_FragColor=vec4(1.,1e4,0.,1.); return; }
        vec3 p=P(u), l=p-P(u-vec2(px.x,0.)), r=P(u+vec2(px.x,0.))-p, b=p-P(u-vec2(0.,px.y)), t=P(u+vec2(0.,px.y))-p;
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
        float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, s=0.;
        const float R=1.5; float sr=min(R*k/-p.z,.22);
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., a=a0+f*6.2832*4.; vec2 q=u+vec2(cos(a),sin(a))*vec2(px.x/px.y,1.)*sr*f*sqrt(f);
          vec3 v=P(q)-p; float vv=dot(v,v), w=max(0.,1.-vv/(R*R)); s+=w*w*max(0.,dot(v,n)-.012-.0009*-p.z)/(sqrt(vv)+.02); }
        gl_FragColor=vec4(clamp(1.-s/12.*12.,0.,1.),-p.z,0.,1.); }`, { d: this.rt.depthTexture, pi: new THREE.Matrix4(), px: new THREE.Vector2(), k: 1 });
    this.blur = mat(`varying vec2 u; uniform sampler2D m; uniform vec2 dir; void main(){ vec2 c=texture2D(m,u).rg; float s=c.r,w=1.;
        for(int i=-4;i<=4;i++){ if(i==0) continue; vec2 q=texture2D(m,u+dir*float(i)).rg; float g=exp(-float(i*i)*.09)*max(0.,1.-abs(q.g-c.g)*2.5); s+=q.r*g; w+=g; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { m: null, dir: new THREE.Vector2() });
    // 遮蔽偏暖褐而非純黑；自發光與強高光不壓暗
    this.mix = mat(`varying vec2 u; uniform sampler2D c,m; uniform float k; void main(){ vec4 x=texture2D(c,u); float a=pow(texture2D(m,u).r,1.35); float l=max(x.r,max(x.g,x.b)); a=mix(1.,mix(a,1.,smoothstep(1.,2.2,l)),k); gl_FragColor=vec4(x.rgb*mix(vec3(.10,.035,.03),vec3(1.),a),1.); }`, { c: this.rt.texture, m: this.a.texture, k: 1 });
  }
  setSamples(n) { if (this.rt.samples !== n) { this.rt.samples = n; this.rt.dispose(); } }
  setSize(w, h) { this.rt.setSize(w, h); const W = Math.ceil(w / 2), H = Math.ceil(h / 2); this.a.setSize(W, H); this.b.setSize(W, H); this.ao.uniforms.px.value.set(1 / W, 1 / H); }
  draw(r, m, t) { this.quad.material = m; r.setRenderTarget(t); this.quad.render(r); }
  render(r, write) {
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera);
    const c = this.camera, au = this.ao.uniforms, bu = this.blur.uniforms, px = au.px.value; au.pi.value.copy(c.projectionMatrixInverse); au.k.value = c.projectionMatrix.elements[5] * 0.5;
    this.draw(r, this.ao, this.a); bu.m.value = this.a.texture; bu.dir.value.set(px.x, 0); this.draw(r, this.blur, this.b); bu.m.value = this.b.texture; bu.dir.value.set(0, px.y); this.draw(r, this.blur, this.a);
    this.mix.uniforms.k.value = this.intensity; this.draw(r, this.mix, this.renderToScreen ? null : write);
  }
}

/** 顯示色彩空間的最後一道：徑向色差、分離色調、暗角、顆粒 */
export class CinemaPass extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.quad = new FullScreenQuad(this.m = mat(`varying vec2 u; uniform sampler2D c; uniform float ca,vg,t,as,gr,on;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 d=u-.5; float r2=dot(d,d); vec2 o=d*r2*ca; vec3 x=vec3(0.),w=vec3(0.);
        for(int i=0;i<6;i++){ float f=float(i)/5.; vec3 k=vec3(max(0.,1.-f*2.),1.-abs(f*2.-1.),max(0.,f*2.-1.)); x+=texture2D(c,u-o*(f*2.-1.)).rgb*k; w+=k; } x/=w; // 光譜式取樣，邊緣色散平滑
        float l=dot(x,vec3(.2126,.7152,.0722));
        x+=mix(vec3(-.006,.006,.018),vec3(.020,.006,-.016),smoothstep(.05,.75,l))*smoothstep(0.,.12,l); // 暗部偏青、亮部偏暖
        x=mix(vec3(l),x,1.06); x=mix(x,x*x*(3.-2.*x),.22);
        vec2 e=d*vec2(mix(1.,min(as,1.5),.55),1.); float v=smoothstep(.28,.86,length(e)); x*=1.-v*vg; x+=(h(gl_FragCoord.xy+fract(t)*917.)-.5)*gr*(1.-l*.6);
        gl_FragColor=vec4(mix(texture2D(c,u).rgb,x,on),1.); }`, { c: null, ca: 0.016, vg: 0.8, t: 0, as: 1, gr: 0.045, on: 1 }));
    this.u = this.m.uniforms;
  }
  setSize(w, h) { this.u.as.value = w / h; }
  render(r, write, read) { this.u.c.value = read.texture; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r); }
}
