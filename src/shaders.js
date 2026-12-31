export const WHOLE = `#version 300 es
precision highp float;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// Linen, charcoal, oil paint and the light on them. One unit is a 748th of the side of the painting.
export const PAINTING = `#version 300 es
precision highp float;

uniform vec2 uSize;        // of the window, in CSS pixels
uniform float uRatio;
uniform vec3 uBox;         // left, top and side of the painting
uniform vec4 uLines[6];    // place, bend, where it is held, how much of it is painted
uniform vec3 uPaint[9];
uniform vec3 uUnder[9];
uniform vec4 uStrokes[9];  // how much is painted, first place x and y, 1 if there is paint below
uniform vec4 uAreas[9];
uniform vec3 uLamp;        // x, y and height, in units
out vec4 color;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
// For neighbouring rows, which hash() would make too similar
float chance(float a, float b) { return fract(sin(a * 91.17 + b * 37.71 + 4.3) * 24634.63); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

float lineAt(int i, float along) {
  vec4 line = uLines[i];
  float far = (along - line.z) / 150.0;
  return line.x + line.y * exp(-far * far);
}

// Height of the threads. Thinner than about three pixels they would make a pattern of their own, so on small screens they are thicker.
float linen(vec2 p) {
  vec2 q = p * min(0.42, 0.36 * uBox.z * uRatio / 748.0) + 0.25 * vec2(noise(p * 0.03), noise(p.yx * 0.03 + 7.0));
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  float over = mod(cell.x + cell.y, 2.0);
  float across = 1.0 - 3.2 * f.y * f.y, down = 1.0 - 3.2 * f.x * f.x;
  float thick = 0.75 + 0.5 * mix(noise(vec2(cell.x, 3.0)), noise(vec2(cell.y, 9.0)), over);
  return mix(across, down, over) * thick;
}

// Along and across the brush, with slightly shaky hands
vec2 brushWay(vec2 p, int area) {
  bool isFlat = area == 1 || area == 6 || area == 7 || area == 8 || area == 3;
  vec2 q = isFlat ? p : p.yx;
  q.y += 5.0 * noise(vec2(q.x * 0.011, floor(q.y / 90.0) + float(area) * 7.0)) + 2.0 * noise(q * 0.03);
  return q;
}

// Bristles leave long grooves, some strokes are thick and others nearly smooth, and a stroke ends where the paint is pushed up.
float oil(vec2 p, int area) {
  vec2 q = brushWay(p, area);
  float id = float(area) * 13.0;
  q.y += 14.0 * noise(vec2(q.y * 0.031, id));
  float rowAt = q.y / 31.0;
  float row = floor(rowAt);
  float inRow = fract(rowAt);
  float seed = chance(row, id);
  float ragged = 30.0 * noise(vec2(q.y * 0.21, id)) + 9.0 * noise(vec2(q.y * 0.9, id));
  float strokeAt = (q.x + seed * 900.0 + ragged) / (210.0 + 170.0 * chance(row, id + 1.0));
  float end = 1.0 - fract(strokeAt);
  float one = chance(floor(strokeAt), row + id);
  float load = 0.35 + 0.9 * noise(vec2(q.x * 0.009 + one * 20.0, rowAt * 1.3));
  float bristles = noise(vec2(q.x * 0.013 + one * 40.0, q.y * 0.46)) * 0.65 + noise(vec2(q.x * 0.03 + seed * 11.0, q.y * 1.02)) * 0.35;
  float ridge = exp(-min(inRow, 1.0 - inRow) * 15.0) * (0.25 + 0.75 * noise(vec2(q.x * 0.03, row)));
  float push = smoothstep(0.0, 0.012, end) * exp(-end * 24.0) * one;
  return 0.55 + bristles * load * 1.25 + ridge * 0.38 + push * 0.42 + 0.35 * noise(p * 0.035);
}
int areaAt(vec2 p) {
  float a = lineAt(0, p.y), b = lineAt(1, p.y), c = lineAt(2, p.y);
  if (p.y < lineAt(3, p.x)) return p.x < a ? 0 : 1;
  if (p.x > c) return p.y < lineAt(4, p.x) ? 4 : 5;
  if (p.y < lineAt(5, p.x)) return p.x < a ? 2 : 3;
  return p.x < a ? 6 : p.x < b ? 7 : 8;
}

// How much black lies here. The lines are painted one after the other, from their beginning.
float blackAt(vec2 p, float soft) {
  float shaky = 0.9 * (noise(p * 0.09) - 0.5) + 0.4 * (noise(p * 0.4) - 0.5);
  float black = 0.0;
  for (int i = 0; i < 6; i++) {
    bool isUpright = i < 3;
    float along = isUpright ? p.y : p.x;
    float across = (isUpright ? p.x : p.y) - lineAt(i, along);
    float from = 0.0, to = 748.0;
    if (i == 1) from = lineAt(5, p.x);
    if (i == 2) from = lineAt(3, p.x);
    if (i == 4) from = lineAt(2, p.y);
    if (i == 5) to = lineAt(2, p.y);
    float painted = from + (to - from) * uLines[i].w * 1.06 - 24.0 * noise(vec2(across * 1.4, float(i) * 5.0)) * step(uLines[i].w, 0.999);
    float half_ = i == 4 ? 9.5 : 4.5;
    float cover = smoothstep(half_ + soft, half_ - soft, abs(across) + shaky);
    cover *= step(from, along) * step(along, to) * step(along, painted);
    black = max(black, cover);
  }
  return black;
}

// The drawing below, and what goes on beyond the edge of the paint
float charcoalAt(vec2 p) {
  float dark = 0.0;
  for (int i = 0; i < 6; i++) {
    bool isUpright = i < 3;
    float along = isUpright ? p.y : p.x;
    float across = (isUpright ? p.x : p.y) - lineAt(i, along);
    float from = -70.0, to = 818.0;
    if (i == 1) from = uLines[5].x - 6.0;
    if (i == 2) from = uLines[3].x - 6.0;
    if (i == 4) from = uLines[2].x - 6.0;
    if (i == 5) to = uLines[2].x + 6.0;
    float ends = smoothstep(from, from + 60.0, along) * smoothstep(to, to - 60.0, along);
    dark = max(dark, ends * smoothstep(3.4, 0.6, abs(across + 1.6 * (noise(vec2(along * 0.02, float(i))) - 0.5))));
  }
  return dark;
}

// Height and what is painted: x is the height, y the share of paint, z the share of the new colour, w the black
vec4 surface(vec2 p, float soft, out int area) {
  area = areaAt(p);
  float cloth = linen(p);
  float outside = max(max(-p.x, p.x - 748.0), max(-p.y, p.y - 748.0)) + 2.6 * (noise(p * 0.16) - 0.35);
  float inside = smoothstep(soft, -soft, outside);
  if (inside <= 0.0) return vec4(cloth * 0.55, 0, 0, 0);

  vec4 stroke = uStrokes[area];
  vec2 q = brushWay(p, area);
  vec2 first = brushWay(stroke.yz, area);
  float paint = oil(p, area);
  float fresh = 1.0;
  if (stroke.x < 1.0) {
    // Rows of strokes grow away from the place where the brush came down.
    vec4 box = uAreas[area];
    float most = max(length(box.xy - stroke.yz), length(box.zw - stroke.yz));
    most = max(most, max(length(box.xw - stroke.yz), length(box.zy - stroke.yz)));
    float rows = abs(floor(q.y / 31.0) - floor(first.y / 31.0));
    float side = sign(q.x - first.x) * 5.0;
    float front = stroke.x * (most * 1.55 + 170.0) - rows * 31.0 * 0.5 - 110.0 * chance(floor(q.y / 31.0), stroke.y);
    // Both ends of a row begin together, and then one is faster.
    front *= 0.8 + 0.4 * chance(floor(q.y / 31.0), stroke.y + side);
    float ragged = 34.0 * noise(vec2(q.y * 0.5, 12.0 + side)) + 14.0 * noise(vec2(q.y * 1.4, 28.0 + side));
    ragged *= clamp(front / 80.0, 0.0, 1.0);
    fresh = smoothstep(0.0, 5.0, front - abs(q.x - first.x) - ragged);
    float lip = fresh * exp(-max(front - abs(q.x - first.x) - ragged, 0.0) * 0.07);
    paint += lip * 1.6;
  }
  float black = blackAt(p, soft);
  float covered = inside * max(max(fresh, stroke.w), black);
  float height = mix(cloth * 0.55, paint + cloth * 0.10, covered);
  float blackPaint = noise(p * vec2(0.9, 0.9)) * 0.5 + 0.5 * noise(p * 0.25) + 1.0;
  height = mix(height, blackPaint, black * inside);
  return vec4(height, covered, fresh, black * inside);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  float unit = 748.0 / uBox.z;
  vec2 p = (at - uBox.xy) * unit;
  float soft = 0.75 * unit / uRatio;
  float far = max(unit / uRatio, 0.9);

  int area, other;
  vec4 here = surface(p, soft, area);
  float right = surface(p + vec2(far, 0), soft, other).x;
  float below = surface(p + vec2(0, far), soft, other).x;
  float depth = mix(0.42, 0.78, here.y);
  vec3 normal = normalize(vec3(-vec2(right - here.x, below - here.x) * depth / far, 1.0));

  vec3 cloth = vec3(0.875, 0.825, 0.735) * (0.985 + 0.03 * noise(p * 0.02)) * (0.86 + 0.16 * clamp(here.x * 1.8, 0.0, 1.0));
  float dark = charcoalAt(p) * (0.45 + 0.55 * smoothstep(0.25, 0.55, here.x));
  cloth = mix(cloth, vec3(0.13, 0.12, 0.12), dark * 0.82 * smoothstep(0.1, 0.7, noise(p * 0.5) + 0.35));

  vec3 paint = mix(uUnder[area], uPaint[area], here.z);
  // No brush mixes evenly.
  vec2 q = brushWay(p, area);
  float uneven = noise(vec2(q.x * 0.012, q.y * 0.16)) - 0.5;
  paint *= 1.0 + 0.10 * uneven + 0.05 * (here.x - 1.0);
  paint = mix(paint, vec3(0.050, 0.046, 0.046), here.w);
  vec3 base = mix(cloth, paint, here.y);

  vec3 way = vec3(uLamp.xy - p, uLamp.z);
  float distance_ = length(way);
  vec3 light = way / distance_;
  float direct = max(dot(normal, light), 0.0) / max(light.z, 0.28);
  float near = 1.0 / (1.0 + pow(distance_ / 1150.0, 2.0));
  // The words stand on the bare linen, so it never gets as dark as the painting may.
  float beside = smoothstep(0.0, 300.0, max(max(-p.x, p.x - 748.0), max(-p.y, p.y - 748.0)));
  float lit = mix(mix(0.56, 0.86, beside), 1.0, near) * (0.50 + 0.52 * min(direct, 1.9));
  vec3 halfway = normalize(light + vec3(0, 0, 1));
  float shine = pow(max(dot(normal, halfway), 0.0), 60.0) * here.y * (0.10 + 0.22 * near);
  float glow = pow(max(dot(normal, halfway), 0.0), 9.0) * 0.05 * here.y;
  color = vec4(pow(base, vec3(1.02)) * lit * vec3(1.03, 1.0, 0.955) + (shine + glow) * vec3(1.0, 0.95, 0.86), 1);
}`;
