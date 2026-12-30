// The tower and its city: a handful of 4K photographs projected on a simple model of the same scene.
// Between two camera points both photographs are used, each only where that camera really saw the surface.
import * as THREE from 'three';

const rad = Math.PI / 180;
export class City {
  constructor(gl, o) {
    this.gl = gl; this.o = o; this.scene = new THREE.Scene(); this.depth = new THREE.Scene(); this.slot = [-1, -1];
    this.cams = o.views.map((v) => { const c = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(o.fov / 2 * rad) * 9 / 16) / rad, 16 / 9, 40, 14000); this.stand(c, v); c.updateMatrixWorld(); c.vp = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); return c; });
    this.rt = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(2048, 1152, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(2048, 1152, THREE.UnsignedIntType); return t; });
    this.u = { a: { value: null }, b: { value: null }, za: { value: this.rt[0].depthTexture }, zb: { value: this.rt[1].depthTexture }, ma: { value: new THREE.Matrix4() }, mb: { value: new THREE.Matrix4() }, pa: { value: new THREE.Vector3() }, pb: { value: new THREE.Vector3() }, k: { value: 0 }, clear: { value: null }, still: { value: new THREE.Vector2(1, 0) } };
    this.flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    const mat = (sky) => new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, depthWrite: !sky, defines: sky ? { SKY: 1 } : {}, vertexShader: `varying vec3 w; void main(){
      #ifdef SKY
        w = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      #else
        vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
      #endif
    }`, fragmentShader: `uniform sampler2D a, b, clear; uniform highp sampler2D za, zb; uniform mat4 ma, mb; uniform vec3 pa, pb; uniform float k; uniform vec2 still; varying vec3 w;
    float lin(float z){ return 2. * 40. * 14000. / (14040. - (z * 2. - 1.) * 13960.); }
    // Water mirrors what stands behind it, so its picture belongs to the mirrored towers, not to the surface.
    vec3 mirror(vec3 far, vec3 eye){ vec3 d = far - eye; return eye + d * ((-3.2 - eye.y) / d.y); }
    vec3 see(mat4 m, vec3 w, highp sampler2D z, out float ok, out float in_){
      #ifdef SKY
        vec4 p = m * vec4(w, 0.);
      #else
        vec4 p = m * vec4(w, 1.);
      #endif
      vec2 u = p.xy / max(p.w, 1e-4) * .5 + .5; vec2 e = min(u, 1. - u); in_ = p.w > 0. ? smoothstep(0., .03, min(e.x, e.y)) : 0.; ok = in_;
      #ifdef SKY
        float n = 1.; for (int i = 0; i < 8; i++) { float q = float(i) * .7854; n = min(n, texture2D(z, u + vec2(cos(q), sin(q) * 1.78) * .0016).r); } ok *= step(.99999, n);
      #else
        float d = lin(texture2D(z, u).r);
        if (w.y < -3.1 && w.y > -3.3) for (int i = 0; i < 8; i++) { float q = float(i) * .7854; d = min(d, lin(texture2D(z, u + vec2(cos(q), sin(q) * .5) * .0022).r) + (sin(q) < 0. ? p.w * .03 : 0.) + 1.); }
        ok *= 1. - smoothstep(.0, 1., (p.w - d - .5 - p.w * .004) / (.4 + p.w * .003));
      #endif
      return vec3(clamp(u, .001, .999), p.w);
    }
    void main(){
      float oa, ob, ia, ib; vec3 wa = w, wb = w;
      #ifndef SKY
        if (w.y < -3.1 && w.y > -3.3) { vec3 d = normalize(w - cameraPosition), far = w + d * clamp(w.z / max(-d.z, .15), 1., 600.); wa = mirror(far, pa); wb = mirror(far, pb); }
      #endif
      vec3 ua = see(ma, wa, za, oa, ia), ub = see(mb, wb, zb, ob, ib); vec2 g = vec2(1. - k, k), s = g * vec2(oa, ob); float t = s.x + s.y;
      #ifdef SKY
        vec3 d = normalize(w); vec3 e = texture2D(clear, vec2(.5 + atan(d.x, -d.z) * .15915494, .5 + asin(d.y) * .31830989)).rgb; s = still * vec2(oa, ob);
        gl_FragColor = vec4(e * (1. - s.x - s.y) + texture2D(a, ua.xy).rgb * s.x + texture2D(b, ub.xy).rgb * s.y, 1.); return;
      #endif
      vec3 out_; if (t < .02) {
        // hidden from both cameras: stretch what stood next to the thing in front, taken from the nearer photograph
        bool first = k < .5; vec3 h = first ? ua : ub; float lim = h.z - .5 - h.z * .012 - 2.;
        for (int i = 1; i <= 40; i++) { float q = float(i) * .003; vec2 l = vec2(h.x - q, h.y), r = vec2(h.x + q, h.y);
          if (l.x > 0. && lin(first ? texture2D(za, l).r : texture2D(zb, l).r) > lim) { h.xy = l - vec2(.006, 0.); break; }
          if (r.x < 1. && lin(first ? texture2D(za, r).r : texture2D(zb, r).r) > lim) { h.xy = r + vec2(.006, 0.); break; } }
        out_ = first ? texture2D(a, h.xy).rgb : texture2D(b, h.xy).rgb; }
      else out_ = (texture2D(a, ua.xy).rgb * s.x + texture2D(b, ub.xy).rgb * s.y) / t;
      // standing exactly at a camera point: the untouched photograph
      gl_FragColor = vec4(mix(mix(out_, texture2D(a, ua.xy).rgb, still.x), texture2D(b, ub.xy).rgb, still.y), 1.); }` });
    this.mat = mat(false); const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat(true)); sky.frustumCulled = false; sky.renderOrder = -1; this.scene.add(sky);
  }
  add(root) { root.updateMatrixWorld(true); root.traverse((m) => { if (!m.isMesh) return; for (const [s, mt] of [[this.scene, this.mat], [this.depth, this.flat]]) { const n = new THREE.Mesh(m.geometry, mt); n.applyMatrix4(m.matrixWorld); n.frustumCulled = false; s.add(n); } }); }
  /** Puts a camera on the circle around the tower. */
  stand(c, deg) { const o = this.o, t = deg * rad; c.position.set(o.radius * Math.sin(t), o.eye, o.radius * Math.cos(t) - 4); c.up.set(0, 1, 0); c.lookAt(0, o.aim, -4); }
  /** at: place between the photographs, 0 to n-1. pic(i) gives the best picture there is of view i. */
  draw(at, cam, pic) {
    const n = this.cams.length, i = Math.min(Math.floor(at), n - 2), f = at - i, use = [i, i + 1], u = this.u; let k = THREE.MathUtils.smoothstep(f, .25, .75), t = use.map(pic); if (!t[0] && !t[1]) return false; if (!t[0]) k = 1; if (!t[1]) k = 0;
    // each view keeps its own depth map, so turning only ever redraws one of them
    const s = i % 2; for (const j of use) { const q = j % 2; if (this.slot[q] !== j) { this.slot[q] = j; this.gl.setRenderTarget(this.rt[q]); this.gl.clear(); this.gl.render(this.depth, this.cams[j]); this.gl.setRenderTarget(null); } }
    u.za.value = this.rt[s].depthTexture; u.zb.value = this.rt[1 - s].depthTexture; u.a.value = t[0] || t[1]; u.b.value = t[1] || t[0]; u.ma.value.copy(this.cams[i].vp); u.mb.value.copy(this.cams[i + 1].vp); u.pa.value.copy(this.cams[i].position); u.pb.value.copy(this.cams[i + 1].position); u.k.value = k; u.still.value.set(t[0] ? 1 - THREE.MathUtils.smoothstep(f, 0, .07) : 0, t[1] ? THREE.MathUtils.smoothstep(f, .93, 1) : 0); this.gl.render(this.scene, cam); return true;
  }
}
