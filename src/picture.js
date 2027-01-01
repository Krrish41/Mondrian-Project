// Draws the painting with one WebGL program and no library.

import { PAINTING, WHOLE } from "./shaders.js";

// Some browsers draw WebGL on the processor if there is no graphics card. The lines would stutter.
function drawsOnProcessor(gl) {
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const name = gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}

export async function createPicture(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl || drawsOnProcessor(gl)) throw new Error("no WebGL with a graphics card");

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, WHOLE], [gl.FRAGMENT_SHADER, PAINTING]].map(([kind, source]) => {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  // The graphics card needs about a second for the program. Asking for the result any earlier would hold the whole page.
  while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => { setTimeout(done, 10); });
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error([gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))].join(" "));
  }
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const places = new Map();
  const place = (name) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name);
  };

  let ratio = 1;
  let size = [1, 1];

  function resize(width, height, pixelRatio) {
    ratio = pixelRatio;
    size = [width, height];
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  function draw({ box, lines, paint, under, strokes, areas, lamp }) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2fv(place("uSize"), size);
    gl.uniform1f(place("uRatio"), ratio);
    gl.uniform3fv(place("uBox"), box);
    gl.uniform4fv(place("uLines"), lines);
    gl.uniform3fv(place("uPaint"), paint);
    gl.uniform3fv(place("uUnder"), under);
    gl.uniform4fv(place("uStrokes"), strokes);
    gl.uniform4fv(place("uAreas"), areas);
    gl.uniform3fv(place("uLamp"), lamp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Reading a pixel waits until the picture is finished. The first one still prepares something.
  function isTooSlow(view) {
    const pixel = new Uint8Array(4);
    const times = [0, 1, 2, 3].map(() => {
      const start = performance.now();
      draw(view);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return performance.now() - start;
    });
    return Math.min(...times.slice(1)) >= 80;
  }

  return { resize, draw, isTooSlow };
}
