export const GLSL_COMMON = /* glsl */`
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), u.x),
      mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), u.x),
      u.y
    ),
    mix(
      mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), u.x),
      mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), u.x),
      u.y
    ),
    u.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise3(p);
    p = p * 2.04 + vec3(13.1, 29.7, 7.3);
    a *= 0.5;
  }
  return v;
}

vec3 hableCurve(vec3 x) {
  float A = 0.15, B = 0.50, C = 0.10, D = 0.20, E = 0.02, F = 0.30;
  return ((x * (A * x + C * B) + D * E) / (x * (A * x + B) + D * F)) - E / F;
}
`;

export const GLSL_EXTRA = /* glsl */`
float fbm3lo(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise3(p);
    p = p * 2.07 + vec3(5.3, 17.1, 11.9);
    a *= 0.5;
  }
  return v / 0.875;
}

float ridged3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = p * 2.11 + vec3(3.7, 9.1, 1.3);
    a *= 0.5;
  }
  return v;
}

// Point-like lights on a 3D cell grid. Dots never shrink below one pixel,
// their energy is conserved instead, so they do not shimmer.
float lightDots(vec3 p, float scale, float density, float seed) {
  vec3 g = p * scale;
  vec3 id = floor(g);
  vec3 f = fract(g);
  float h = hash13(id + seed);
  if (h > density) return 0.0;
  vec3 c = vec3(hash13(id + seed + 1.3), hash13(id + seed + 2.7), hash13(id + seed + 5.1)) * 0.6 + 0.2;
  float px = length(fwidth(g)) * 0.6;
  float r = 0.06 + 0.10 * hash13(id + seed + 8.8);
  float rr = max(r, px);
  float d = length(f - c);
  float dotv = smoothstep(rr, rr * 0.25, d);
  return dotv * (r * r) / (rr * rr) * (0.4 + 0.6 * hash13(id + seed + 3.3));
}
`;
