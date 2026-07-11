// Aurora background: one quad, one fragment shader. Brand-green drift that
// follows scroll and pointer. Skips itself on reduced-motion or no WebGL.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora';
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  document.body.prepend(canvas);

  const frag = `
precision mediump float;
uniform vec2 u_res; uniform float u_t; uniform float u_scroll; uniform vec2 u_mouse;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.1; a *= 0.5; }
  return v;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.6;
  p.y += u_scroll * 0.00035;
  p += u_mouse * 0.12;
  float t = u_t * 0.045;
  float v = fbm(p + vec2(t * 0.6, -t * 0.3) + fbm(p * 1.7 - t * 0.2) * 0.6);
  float band = smoothstep(0.45, 0.85, v) * smoothstep(1.15, 0.72, v);
  float glow = pow(band, 1.6);
  vec3 bg = vec3(0.043, 0.051, 0.047);
  vec3 green = vec3(0.553, 0.780, 0.239);
  vec3 teal  = vec3(0.20, 0.55, 0.45);
  vec3 col = bg + green * glow * 0.14 + teal * band * 0.05;
  col += green * 0.02 * smoothstep(0.9, 0.0, uv.y); /* faint floor light */
  gl_FragColor = vec4(col, 1.0);
}`;
  const vert = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U('u_res'), uT = U('u_t'), uScroll = U('u_scroll'), uMouse = U('u_mouse');

  // Half-res render, upscaled by CSS: aurora is soft by nature, big perf win.
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * 0.5;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
  };
  resize();
  addEventListener('resize', resize);

  let mx = 0, my = 0, tmx = 0, tmy = 0;
  addEventListener('pointermove', (e) => { tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; }, { passive: true });

  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) requestAnimationFrame(draw); });
  const t0 = performance.now();
  function draw(now) {
    if (!running) return;
    mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04; /* springy pointer lag */
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform1f(uScroll, scrollY);
    gl.uniform2f(uMouse, mx, -my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
