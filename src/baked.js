// Materials that show light computed offline (tools/build_home.py, tools/site.py).
// A lightmap texel stores sqrt(light / 16), so 8 bits cover both dark corners and lamp glow.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();
const TEXTURED = ['teak', 'ash', 'deck', 'herring', 'floor', 'quartz', 'micro', 'plaster', 'linen', 'indigo', 'clay', 'sand', 'zellige', 'rug', 'print', 'print2', 'art1', 'art2', 'art3', 'art4', 'art5'];

export function tex(url, { srgb = true, aniso = 8, repeat = true, channel = 0 } = {}) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((ok) => {
    loader.load(url, (t) => {
      t.flipY = false; t.channel = channel;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      ok(t);
    }, undefined, () => ok(null));
  });
  cache.set(url, p);
  return p;
}

const LIGHTMAP = /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 baked = vec3( 1.0 );
  #ifdef USE_LIGHTMAP
    vec3 lt = texture2D( lightMap, vLightMapUv ).rgb;
    baked = lt * lt * 16.0 * uGain * uTint;
    #ifdef USE_INSTANCING_LIGHT
      baked = mix( baked, baked * vLit, step( baked.b, baked.r ) );
    #endif
    irradiance += baked * PI;
  #endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  float occ = clamp( dot( baked, vec3( .333 ) ) * 5.0 + .12, 0.0, 1.0 );
  occ = mix( occ, 1.0, metalnessFactor );   // metals have no diffuse light to judge by
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * occ;
#endif`;

/** probe = { box:[min,max], pos, uniforms } for parallax-corrected reflections. */
export function bake(mat, { gain = 1, probe = null, lit = false, tint = [1, 1, 1] } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGain = { value: gain }; s.uniforms.uTint = { value: new THREE.Vector3(...tint) };
    if (probe) Object.assign(s.uniforms, probe);
    let env = THREE.ShaderChunk.envmap_physical_pars_fragment;
    if (probe) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      env = env.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', /* glsl */`
        reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
        vec3 lp = ( vWPos - uOrigin ) * uMirror;
        vec3 rd = reflectVec * uMirror;
        rd += vec3( 1e-5 );
        vec3 fb = max( ( uBoxMax - lp ) / rd, ( uBoxMin - lp ) / rd );
        float fd = min( min( fb.x, fb.y ), fb.z );
        reflectVec = normalize( mix( rd, lp + rd * max( fd, 0.0 ) - uProbe, step( 0.0, fd ) ) );`);
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uGain; uniform vec3 uTint;
        ${lit ? '#define USE_INSTANCING_LIGHT\nvarying float vLit;' : ''}
        ${probe ? 'varying vec3 vWPos; uniform vec3 uOrigin, uMirror, uBoxMin, uBoxMax, uProbe;' : ''}`)
      .replace('#include <envmap_physical_pars_fragment>', env)
      .replace('#include <lights_fragment_maps>', LIGHTMAP);
    if (lit) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit; varying float vLit;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    }
  };
  mat.customProgramCacheKey = () => `baked-${!!probe}-${lit}`;
  return mat;
}

/** Leaves, chains and other tiny things carry their light per vertex. */
export function vertexBaked(mat, gain = 1) {
  mat.vertexColors = true;
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb * vColor.rgb * ${(16 * gain).toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => `veg-${gain}`;
  return mat;
}

export async function colourMap(base) {
  return TEXTURED.includes(base) ? tex(`assets/tex/${base}.webp`) : null;
}
