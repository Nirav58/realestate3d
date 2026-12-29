import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function makePost(renderer, scene, camera, good) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: good ? 4 : 2 });
  const c = new EffectComposer(renderer, rt);
  c.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .03, .4, 1.4);
  if (good) c.addPass(bloom);
  // camera motion blur while flying, and a soft vignette
  const blur = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector3() }, vig: { value: .32 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform vec3 vel; uniform float vig; varying vec2 u;
      void main(){ vec2 d = vel.xy + (u - .5) * vel.z; vec3 c = vec3(0.); 
        if (dot(d, d) < 1e-7) c = texture2D(tDiffuse, u).rgb;
        else { float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 9; i++) c += min(texture2D(tDiffuse, u + d * ((float(i) + j) / 9. - .5)).rgb, 6.); c /= 9.; }
        float L = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(L), c, 1.28), 0.); c = pow(c / .22, vec3(1.20)) * .22;
        vec2 q = u - .5; c *= 1. - vig * smoothstep(.12, .62, dot(q, q) * 1.7);
        gl_FragColor = vec4(c, 1.); }`,
  });
  c.addPass(blur); c.addPass(new OutputPass());
  return {
    render: () => c.render(), vel: blur.uniforms.vel.value, vignette: blur.uniforms.vig,
    size(w, h, r) { c.setPixelRatio(r); c.setSize(w, h); bloom.setSize(w * r / 2, h * r / 2); },
  };
}
