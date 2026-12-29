// Shared dusk sky. The same function colours the dome, the river reflection and the haze.
import * as THREE from 'three';

export const SKY = /* glsl */`
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 17.; a *= .5; } return s; }
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.);
  float west = pow(max(dot(normalize(vec3(d.x, 0., d.z) + 1e-5), normalize(vec3(.62, 0., .78))), 0.), 3.);
  vec3 top = vec3(.004, .016, .10), mid = vec3(.010, .045, .25), low = vec3(.040, .105, .38);
  vec3 c = mix(low, mid, smoothstep(0., .22, y));
  c = mix(c, top, smoothstep(.15, .85, y));
  c += vec3(.80, .30, .12) * west * exp(-y * 15.) * .60;
  c += vec3(.24, .09, .22) * west * exp(-y * 5.) * .30;
  return c;
}
float ridge(float a, float s, float h){ return h * (.45 + .55 * fbm(vec2(a * s, s))); }
vec3 sky(vec3 d, float t){
  vec3 c = skyBase(d);
  float y = d.y;
  if (y > .0) {
    vec2 q = d.xz / (y + .12);
    float n = fbm(q * vec2(.55, 1.1) + vec2(t * .004, 0.));
    float cl = smoothstep(.50, .80, n) * smoothstep(.0, .18, y) * (1. - smoothstep(.55, .95, y));
    vec3 lit = mix(vec3(.03, .055, .18), vec3(.36, .22, .34), exp(-y * 5.) * .8);
    c = mix(c, lit, cl * .55);
    vec2 g = vec2(atan(d.x, d.z) * 160., asin(clamp(d.y, -1., 1.)) * 160.);
    vec2 id = floor(g); float r = h21(id);
    float st = step(.988, r) * smoothstep(.35, .0, length(fract(g) - .5)) * smoothstep(.25, .7, y) * (1. - cl);
    c += st * (.35 + .4 * sin(t * (1. + r * 3.) + r * 60.)) * .5;
  }
  float a = atan(d.x, d.z);
  float f = smoothstep(1.75, 1.2, abs(a));
  float r1 = ridge(a, 3.1, .062) * f, r2 = ridge(a + 4., 5.3, .040) * f;
  c = mix(c, vec3(.024, .058, .235), smoothstep(.0015, -.0015, y - r1) * step(0., y + .02) * step(.001, f));
  c = mix(c, vec3(.012, .032, .140), smoothstep(.0015, -.0015, y - r2) * step(0., y + .02) * step(.001, f));
  return c;
}`;

export function makeSky(time) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform float t; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(d), t), 1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
}
