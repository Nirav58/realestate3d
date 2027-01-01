// Pictures arrive small first, then sharp. Decoding happens off the main thread and the upload is cut into strips,
// one per frame, so a 32 megapixel photograph never stalls the page.
import * as THREE from 'three';

const nextFrame = () => new Promise((r) => (document.hidden ? setTimeout(r, 30) : requestAnimationFrame(r)));
let line = Promise.resolve();
export class Pictures {
  constructor(gl) { this.gl = gl; this.c = gl.getContext(); this.all = new Map(); this.blobs = new Map(); }
  /** Resolves to a texture; asking twice gives the same one. mip: smooth when shown smaller than it is. */
  get(url, { mip = false } = {}) {
    let e = this.all.get(url); if (e) return e.p;
    e = { t: null }; this.all.set(url, e); e.p = this.make(url, mip, e).then((t) => { if (e.dead) { this.free(t); throw new Error('dropped'); } return (e.t = t); }); e.p.catch(() => { if (this.all.get(url) === e) this.all.delete(url); }); return e.p;
  }
  ready(url) { return this.all.get(url)?.t || null; }
  has(url) { return this.all.has(url); }
  /** Keeps the compressed files at hand, fetched one by one while nothing else is going on. */
  async hold(urls) { if (this.holding) return; this.holding = true; for (const u of urls) if (!this.blobs.has(u)) try { const r = await fetch(u, { priority: 'low' }); if (r.ok) this.blobs.set(u, await r.blob()); } catch { break; } }
  drop(url) { const e = this.all.get(url); if (!e) return; this.all.delete(url); e.dead = true; if (e.t) this.free(e.t); }
  free(t) { this.c.deleteTexture(t.raw); this.gl.properties.remove(t); }
  async make(url, mip, e) {
    let file = this.blobs.get(url); if (!file) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); file = await r.blob(); }
    const im = await createImageBitmap(file, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const job = line.then(() => this.upload(im, mip, e)); line = job.catch(() => {}); return job;
  }
  async upload(im, mip, e) {
    const { gl, c } = this, w = im.width, h = im.height, raw = c.createTexture(), bind = () => { gl.state.activeTexture(c.TEXTURE0); gl.state.bindTexture(c.TEXTURE_2D, raw); }, rows = Math.max(64, Math.ceil(2.2e6 / w));
    bind(); c.texStorage2D(c.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, c.RGBA8, w, h);
    for (const [k, v] of [[c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE], [c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE], [c.TEXTURE_MAG_FILTER, c.LINEAR], [c.TEXTURE_MIN_FILTER, mip ? c.LINEAR_MIPMAP_LINEAR : c.LINEAR]]) c.texParameteri(c.TEXTURE_2D, k, v);
    if (mip) { const x = c.getExtension('EXT_texture_filter_anisotropic'); x && c.texParameterf(c.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    for (let y = 0; y < h && !e.dead; y += rows) {
      const n = Math.min(rows, h - y), part = h > rows ? await createImageBitmap(im, 0, y, w, n) : im; if (h > rows) await nextFrame();
      bind(); gl.state.pixelStorei(c.UNPACK_FLIP_Y_WEBGL, false); gl.state.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.state.pixelStorei(c.UNPACK_COLORSPACE_CONVERSION_WEBGL, c.NONE); gl.state.pixelStorei(c.UNPACK_ALIGNMENT, 4); gl.state.pixelStorei(c.UNPACK_ROW_LENGTH, 0); gl.state.pixelStorei(c.UNPACK_SKIP_ROWS, 0); gl.state.pixelStorei(c.UNPACK_SKIP_PIXELS, 0);
      c.texSubImage2D(c.TEXTURE_2D, 0, 0, y, c.RGBA, c.UNSIGNED_BYTE, part); if (part !== im) part.close();
    }
    im.close(); if (mip && !e.dead) { bind(); c.generateMipmap(c.TEXTURE_2D); } gl.state.bindTexture(c.TEXTURE_2D, null);
    const t = new THREE.Texture(); t.raw = raw; t.size = [w, h]; const p = gl.properties.get(t); p.__webglTexture = raw; p.__webglInit = true; p.__version = t.version; return t;
  }
}
