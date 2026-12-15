/// How the ground looks, worked out for each pixel of the screen: that is why
/// the coast stays sharp at any size and a map can change style at once.

export const VERTEX = `#version 300 es
in vec2 corner;
uniform vec2 uFrom;
uniform vec2 uSpan;
out vec2 vAt;
void main() {
    vAt = uFrom + vec2(corner.x, 1.0 - corner.y) * uSpan;
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec2 vAt;
out vec4 color;

uniform sampler2D uCoast, uPaint0, uPaint1, uPaint2, uNoise;
uniform vec2 uMap;      // size of the map
uniform vec2 uGrid;     // cells of the ground
uniform float uPixel;   // map units in a pixel
uniform vec2 uShift;    // moves the noise: each map has its own
uniform int uKind;      // 0 paint, 1 ink, 2 flat, 3 night
uniform int uMarks;     // 0 none, 1 ripples, 2 strokes, 3 steps
uniform vec3 uDark[10], uLight[10];
uniform vec3 uSea[3];
uniform vec3 uIce, uSand, uLine;
uniform float uLineWidth, uAge, uRough, uTorn;

const float CELL = 4.0;
const float REACH = 240.0;

vec4 noise(vec2 p) { return texture(uNoise, (p + uShift) / 512.0); }
// Two turned copies on top of each other: over a wide plain the eye would find
// the square that a single one repeats.
vec4 mixed(vec2 p) {
    vec4 a = noise(p), b = noise(mat2(0.6, 0.8, -0.8, 0.6) * p * 0.73 + 170.0);
    return vec4(clamp((a.rgb + b.rgb - 1.0) * 0.74 + 0.5, 0.0, 1.0), a.a);
}
float one(vec2 cell) { return texelFetch(uNoise, ivec2(mod(cell, 512.0)), 0).b; }

// The coast between cells, without the corners that plain mixing leaves.
float smoothCoast(vec2 at) {
    vec2 p = at / CELL - 0.5;
    vec2 i = floor(p), f = p - i;
    vec2 w0 = f * (f * (-f + 3.0) - 3.0) + 1.0;
    vec2 w1 = f * f * (3.0 * f - 6.0) + 4.0;
    vec2 w2 = f * (f * (-3.0 * f + 3.0) + 3.0) + 1.0;
    vec2 w3 = f * f * f;
    vec2 g0 = w0 + w1, g1 = w2 + w3;
    vec2 a = (i - 0.5 + w1 / g0) / uGrid, b = (i + 1.5 + w3 / g1) / uGrid;
    g0 /= 6.0; g1 /= 6.0;
    return CELL * (g0.y * (g0.x * texture(uCoast, vec2(a.x, a.y)).r + g1.x * texture(uCoast, vec2(b.x, a.y)).r)
                 + g1.y * (g0.x * texture(uCoast, vec2(a.x, b.y)).r + g1.x * texture(uCoast, vec2(b.x, b.y)).r));
}

float coastAt(vec2 at) {
    float d = smoothCoast(at);
    if (uRough <= 0.0 || abs(d) > 60.0) return d;
    float n = (noise(at * 2.2).r - 0.5) * 15.0 + (noise(at * 6.1 + 91.0).g - 0.5) * 6.0 + (noise(at * 17.0).r - 0.5) * 2.0;
    return d + n * uRough * smoothstep(60.0, 24.0, abs(d));
}

float line(float d, float width) { return 1.0 - smoothstep(width * 0.5 - uPixel * 0.6, width * 0.5 + uPixel * 0.6, abs(d)); }

// Dots of ink, each one a little out of its place.
float dots(vec2 p, float gap, float size) {
    vec2 cell = floor(p / gap);
    vec2 r = vec2(one(cell), one(cell + 101.0));
    vec2 at = (cell + 0.22 + r * 0.56) * gap;
    return 1.0 - smoothstep(size - uPixel * 0.7, size + uPixel * 0.7, length(p - at));
}

// Short strokes lying down.
float dashes(vec2 p, vec2 gap, float width) {
    float row = floor(p.y / gap.y);
    float x = p.x / gap.x + one(vec2(row, 7.0));
    float r = one(vec2(floor(x), row));
    float y = p.y - (row + 0.5 + (r - 0.5) * 0.4) * gap.y;
    return step(0.2 + r * 0.3, fract(x)) * step(fract(x), 0.86) * line(y, width);
}

// Marks of ink that tell a terrain from another without its colour.
float inkOf(int i, vec2 p, vec4 n) {
    if (i == 1) return dots(p, 15.0, 0.9);
    if (i == 2) return dots(p, 8.5, 1.0) + dots(p + 41.0, 17.0, 0.8);
    if (i == 4) return line((fract((p.x + p.y * 1.7 + n.r * 16.0) / 13.0) - 0.5) * 13.0, 1.1) * step(0.52, n.g) * 0.7;
    if (i == 5) return dashes(p, vec2(34.0, 9.0), 1.1);
    if (i == 6) return line((fract(p.y / 9.0) - 0.5) * 9.0, 0.9) * step(0.36, n.r) * 0.7;
    if (i == 7) return dots(p, 6.5, 1.25) * 0.9;
    if (i == 8) return dots(p, 10.5, 1.5) * 0.55;
    if (i == 9) return dots(p, 8.0, 1.7) * 0.65;
    return 0.0;
}

vec3 paintedLand(vec2 p, float w[10], out float bump) {
    vec4 wide = mixed(p * 0.32), mid = mixed(p * 1.15 + 33.0), fine = noise(p * 4.3 + 11.0);
    // Where two terrains meet, the one that stands higher shows: the edge
    // comes out uneven, as made with a brush.
    float top = 0.0;
    float h[10];
    for (int i = 0; i < 10; i++) {
        float own = i < 3 ? mid.r : i < 6 ? mid.g : i < 8 ? mid.a : fine.a;
        h[i] = w[i] > 0.004 ? w[i] * 1.5 + own * 0.55 * smoothstep(0.0, 0.25, w[i]) : 0.0;
        top = max(top, h[i]);
    }
    float sum = 0.0;
    vec3 c = vec3(0.0);
    bump = 0.0;
    for (int i = 0; i < 10; i++) {
        float k = max(0.0, h[i] - top + 0.24);
        if (h[i] <= 0.0 || k <= 0.0) continue;
        float t;
        if (i == 4 || i == 7) t = mid.a * 0.75 + fine.r * 0.35;
        else if (i >= 8) t = fine.a * 0.8 + mid.r * 0.3;
        else if (i == 2) t = 0.5 + 0.5 * sin((p.y * 0.9 + p.x * 0.22 + mid.r * 70.0) * 0.16) * 0.7 + (wide.r - 0.5) * 0.8;
        else if (i == 6) t = 0.5 + 0.5 * sin(p.y * 0.62 + mid.r * 3.0) * 0.8 * smoothstep(4.2, 1.4, uPixel) + (mid.g - 0.5) * 0.6;
        else t = mid.r * 0.65 + fine.g * 0.45;
        t = clamp((t - 0.5) * 1.15 + 0.5 + (wide.g - 0.5) * 0.7, 0.0, 1.0);
        c += mix(uDark[i], uLight[i], t) * k;
        bump += (i == 4 ? 1.0 : i == 7 ? 0.65 : i == 3 ? 0.3 : i == 2 ? 0.35 : 0.2) * k;
        sum += k;
    }
    bump /= sum;
    return c / sum;
}

float heightAt(vec2 p) { return mixed(p * 1.15 + 33.0).r * 0.54 + mixed(p * 2.6 + 70.0).g * 0.26 + noise(p * 6.0).g * 0.14 + noise(p * 2.6 + 70.0).a * 0.07; }

void main() {
    vec2 p = vAt;
    float edge = min(min(p.x, p.y), min(uMap.x - p.x, uMap.y - p.y));
    if (uTorn > 0.0) edge -= 10.0 + (noise(p * 1.3).r * 26.0 + noise(p * 5.0).g * 9.0) * uTorn;
    float sheet = smoothstep(-uPixel, uPixel, edge);
    if (sheet <= 0.0) { color = vec4(0.0); return; }

    float d = coastAt(p);
    float land = smoothstep(-uPixel, uPixel, d);
    vec2 uv = p / uMap;
    vec4 a = texture(uPaint0, uv), b = texture(uPaint1, uv), e = texture(uPaint2, uv);
    float w[10] = float[10](0.0, a.r, a.g, a.b, a.a, b.r, b.g, b.b, b.a, e.r);
    float painted = 0.0;
    for (int i = 1; i < 10; i++) painted += w[i];
    w[0] = max(0.0, 1.0 - painted);
    float shallow = e.g, deep = e.b, ice = e.a;
    vec4 wide = noise(p * 0.32), mid = noise(p * 1.15 + 33.0), fine = noise(p * 4.3 + 11.0), grain = noise(p * 13.0);
    vec3 ground = vec3(0.0), water;

    // ---- Water ----
    float depth = max(0.0, -d);
    float far = clamp(depth / REACH, 0.0, 1.0);
    if (uKind == 0) {
        float t = clamp(far * 1.05 + (wide.r - 0.5) * 0.3 * smoothstep(0.05, 0.6, far) + (mid.g - 0.5) * 0.1, 0.0, 1.0);
        t = clamp(t - shallow * 0.75 + deep * 0.6, 0.0, 1.25);
        water = t < 0.42 ? mix(uSea[0], uSea[1], t / 0.42) : mix(uSea[1], uSea[2], (t - 0.42) / 0.58);
        // Brush strokes lying on the sea.
        float stroke = noise(vec2(p.x * 0.55, p.y * 2.9)).r + noise(vec2(p.x * 1.5, p.y * 7.0) + 50.0).g * 0.5;
        water *= 1.0 + (stroke - 0.75) * 0.17;
    } else if (uKind == 2) {
        float t = clamp(floor(min(depth, 119.0) / 30.0) / 3.0 - shallow + deep, 0.0, 1.0);
        water = t < 0.5 ? mix(uSea[0], uSea[1], t * 2.0) : mix(uSea[1], uSea[2], t * 2.0 - 1.0);
    } else {
        water = mix(uSea[0], uSea[2], clamp(smoothstep(0.0, 0.7, far) - shallow * 0.7 + deep * 0.7, 0.0, 1.2));
    }
    if (ice > 0.003) {
        float k = smoothstep(0.3, 0.62, ice + (mid.a - 0.5) * 0.55);
        float crack = smoothstep(0.0, 0.12, abs(mid.a - 0.34)) * 0.5 + 0.5;
        water = mix(water, uIce * mix(0.86, 1.0, crack) * (0.95 + fine.r * 0.1), k * (uKind == 1 ? 0.8 : 0.95));
    }

    // ---- Marks along the coast ----
    vec3 ink = uLine;
    float wobble = (mid.r - 0.5) * 13.0 + (fine.r - 0.5) * 3.0;
    if (uMarks == 1 && depth > 0.0) {
        float k = 0.0;
        for (int i = 0; i < 4; i++) {
            float n = float(i);
            float r = 11.0 + n * (13.0 + n * 2.5);
            float broken = smoothstep(0.3 + n * 0.07, 0.44 + n * 0.07, noise(p * 0.9 + n * 57.0).g);
            k += line(depth - r + wobble * (0.3 + n * 0.14), max(uPixel, 1.9 - n * 0.25)) * broken * (0.85 - n * 0.18);
        }
        water = uKind == 0 ? mix(water, vec3(1.0), k * 0.5) : mix(water, ink, k * (uKind == 3 ? 0.5 : 0.72));
    } else if (uMarks == 2 && depth > 0.0) {
        float row = floor(p.y / 7.5);
        float reach = 15.0 + one(vec2(row, floor(p.x / 150.0))) * 36.0;
        float y = p.y - (row + 0.5) * 7.5 + (mid.r - 0.5) * 3.0;
        water = mix(water, ink, line(y, 1.25) * smoothstep(reach, reach * 0.45, depth) * 0.62);
        water *= 1.0 - 0.13 * smoothstep(46.0, 0.0, depth);
    } else if (uMarks == 3 && uKind != 2 && depth > 0.0) {
        float k = 0.0;
        for (int i = 1; i < 5; i++) k += line(depth - float(i) * 22.0, max(uPixel, 1.0)) * (0.5 - float(i) * 0.09);
        water = uKind == 0 ? mix(water, vec3(1.0), k) : mix(water, ink, k);
    }

    // ---- Land ----
    if (d > -uPixel * 2.0) {
        if (uKind == 0) {
            float bump;
            ground = paintedLand(p, w, bump);
            if (uPixel < 7.0) {
                float s = 2.5 + uPixel;
                float slope = heightAt(p - vec2(s)) - heightAt(p + vec2(s));
                ground *= 1.0 + clamp(-slope * 3.4, -0.42, 0.34) * bump;
            }
            ground *= 0.965 + fine.b * 0.07;
            float beach = smoothstep(26.0, 3.0, d + wobble * 0.8);
            ground = mix(ground, uSand * (0.92 + fine.r * 0.14), beach * 0.62 * (1.0 - w[3]) * (1.0 - w[9] * 0.5));
            ground *= 1.0 - 0.16 * smoothstep(13.0, 0.0, d);
        } else {
            float mark = 0.0, sum = 0.0;
            for (int i = 0; i < 10; i++) {
                if (w[i] < 0.02) continue;
                float k = uKind == 2 ? smoothstep(0.28, 0.5, w[i]) + 0.001 : smoothstep(0.08, 0.7, w[i] + (mid.r - 0.5) * 0.3) + 0.001;
                ground += mix(uDark[i], uLight[i], uKind == 2 ? 0.5 : clamp(0.5 + (wide.r - 0.5) * 0.8, 0.0, 1.0)) * k;
                sum += k;
                if (uKind != 2) mark += inkOf(i, p, mid) * smoothstep(0.3, 0.75, w[i] + (fine.r - 0.5) * 0.5);
            }
            ground = sum > 0.0 ? ground / sum : mix(uDark[0], uLight[0], 0.5);
            ground = mix(ground, ink, clamp(mark, 0.0, 1.0) * (uKind == 3 ? 0.3 : 0.5) * smoothstep(2.0, 12.0, d) * smoothstep(5.0, 1.6, uPixel));
            if (uKind == 1) ground *= 1.0 - 0.1 * smoothstep(34.0, 0.0, d + wobble);
            if (uKind == 3) ground += ink * 0.1 * smoothstep(40.0, 0.0, d);
        }
    }

    // The land throws its shadow on the water.
    if (uKind == 0 && d < 0.0) water *= 1.0 - 0.28 * smoothstep(-5.0, 5.0, smoothCoast(p - vec2(5.0, 8.0)));
    vec3 c = mix(water, ground, land);

    // The line of the coast, thicker on the side of the shadow.
    if (abs(d) < 20.0) {
        vec2 down = vec2(smoothCoast(p + vec2(6.0, 0.0)) - smoothCoast(p - vec2(6.0, 0.0)), smoothCoast(p + vec2(0.0, 6.0)) - smoothCoast(p - vec2(0.0, 6.0)));
        float side = length(down) > 0.01 ? dot(normalize(down), vec2(-0.6, -0.8)) : 0.0;
        float width = uLineWidth * (uKind >= 2 ? 1.0 : 1.0 + side * 0.36 + (mid.g - 0.5) * 0.7);
        c = mix(c, ink, line(d, max(width, uPixel * 1.1)) * (uKind == 0 ? 0.88 : 1.0));
    }

    // ---- Paper ----
    if (uKind == 1) {
        c *= 0.955 + grain.b * 0.05 + fine.g * 0.035;
        float stain = smoothstep(0.52, 0.86, wide.r) * 0.1 + smoothstep(0.55, 0.9, mid.g) * 0.04;
        c = mix(c, c * vec3(0.86, 0.74, 0.55), (stain * 1.6 + smoothstep(230.0, -10.0, edge + (wide.g - 0.5) * 190.0) * 0.5) * uAge);
    } else if (uKind == 3) {
        c *= 0.94 + wide.g * 0.12;
    }
    if (uTorn > 0.0) c = mix(c, c * vec3(0.56, 0.4, 0.26), smoothstep(26.0, 0.0, edge + (fine.r - 0.5) * 16.0) * 0.85);
    // Half a step of noise hides the bands of the soft changes.
    c += (grain.b - 0.5) / 255.0;
    color = vec4(c * sheet, sheet);
}`;
