const vertexSource = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragmentSource = `
precision highp float;

uniform vec2 resolution;
uniform float gap;
uniform float pull;
uniform float age;
uniform float impact;
uniform sampler2D labels;

const vec3 amber = vec3(1.0, 0.36, 0.075);
const vec3 violet = vec3(0.48, 0.25, 1.0);
const vec3 halfSize = vec3(1.96, 0.47, 0.43);

mat2 rotation(float angle) {
  float s = sin(angle);
  float c = cos(angle);
  return mat2(c, s, -s, c);
}

float centerY() {
  return halfSize.y + 0.021 + gap * 0.46;
}

float plateDistance(vec3 p) {
  vec3 local = vec3(p.x, abs(p.y) - centerY(), p.z);
  vec3 d = abs(local) - (halfSize - 0.065);
  float block = length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - 0.065;
  float corner = (abs(local.x) + abs(local.y) * 0.85 - 2.23) * 0.77;
  return max(block, corner);
}

vec3 plateNormal(vec3 p) {
  vec2 e = vec2(0.003, 0.0);
  return normalize(vec3(
    plateDistance(p + e.xyy) - plateDistance(p - e.xyy),
    plateDistance(p + e.yxy) - plateDistance(p - e.yxy),
    plateDistance(p + e.yyx) - plateDistance(p - e.yyx)
  ));
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 t = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), t.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), t.x), t.y);
}

float turbulence(vec2 p) {
  float value = 0.0;
  float strength = 0.55;
  for (int i = 0; i < 4; i++) {
    value += noise(p) * strength;
    p = rotation(0.49) * p * 2.12 + 4.7;
    strength *= 0.48;
  }
  return value;
}

vec3 metal(vec3 p, vec3 n, vec3 ray) {
  vec3 warm = normalize(vec3(-1.35 + pull * 1.2, -0.67, 0.82));
  vec3 cool = normalize(vec3(0.89 + pull * 0.45, 0.96, 1.0));
  float diffuse = max(dot(n, cool), 0.0);
  float edge = pow(1.0 - max(dot(n, -ray), 0.0), 2.3);
  float highlight = pow(max(dot(n, normalize(cool - ray)), 0.0), 18.0);
  float reflection = pow(max(dot(n, normalize(warm - ray)), 0.0), 32.0);
  float brush = noise(vec2(p.x * 9.0, p.y * 470.0 + p.z * 295.0));
  float grain = noise(p.xy * 87.0) * 0.007 + brush * 0.028;
  float seam = exp(-abs(p.y) * 27.0) * exp(-gap * 7.0);
  float sheen = exp(-pow((p.x - 0.9 * pull + 0.38 * p.y) * 0.91, 2.0));

  vec3 color = vec3(0.043, 0.041, 0.066) + grain;
  color += diffuse * vec3(0.085, 0.081, 0.132);
  color += sheen * vec3(0.095, 0.093, 0.126) * max(n.z, 0.0);
  color += violet * (highlight * 0.24 + edge * 0.26);
  color += amber * (reflection * 0.15 + seam * (0.5 + impact * exp(-age * 7.0)));

  vec2 mark = vec2(p.x / 3.48 + 0.5, (p.y - sign(p.y) * centerY()) / 1.4 + (p.y > 0.0 ? 0.75 : 0.25));
  if (n.z > 0.96 && abs(mark.x - 0.5) < 0.49 && abs(abs(p.y) - centerY()) < 0.32) {
    float glyph = texture2D(labels, mark).a;
    float inset = texture2D(labels, mark + vec2(0.0015, 0.004)).a;
    color *= 1.0 - glyph * 0.64;
    color += vec3(0.68, 0.58, 0.78) * max(0.0, inset - glyph) * 0.62;
  }
  return color;
}

vec3 vapor(vec2 p, vec2 seam) {
  if (impact < 0.01 || age >= 1.7) return vec3(0.0);
  vec2 q = p - seam;
  float left = -q.x;
  float front = min(1.05, age * 1.1 + 0.04);
  float envelope = smoothstep(-0.045, 0.055, left)
                 * (1.0 - smoothstep(front * 0.36, front, left));
  envelope *= 1.0 - smoothstep(0.24, 0.36, abs(q.y));
  if (envelope < 0.002) return vec3(0.0);

  float bend = sin(left * 12.0 - age * 3.1) * 0.065 * left
              + left * (0.22 + pull * 0.065) + age * 0.068;
  vec2 flow = vec2(left * 6.0 - age * 2.5, (q.y - bend) * 11.0);
  vec2 warp = vec2(turbulence(flow + 8.0), turbulence(flow + vec2(3.8, 5.2)));
  float filaments = turbulence(flow * vec2(1.2, 1.85) + warp * 2.9);
  float width = 0.03 + left * 0.095 + age * 0.035;
  float body = exp(-pow((q.y - bend + (warp.y - 0.53) * width) / width, 2.0));
  float density = pow(smoothstep(0.24, 0.78, filaments), 1.3) * body * envelope;
  float fade = smoothstep(0.0, 0.13, age) * (1.0 - smoothstep(0.53, 1.7, age));
  vec3 tint = mix(amber, violet, smoothstep(0.08, 0.67, left + age * 0.16));
  return tint * density * fade * impact * 2.35;
}

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 span = b - a;
  return length(p - a - span * clamp(dot(p - a, span) / max(dot(span, span), 0.00001), 0.0, 1.0));
}

vec3 sparks(vec2 p, vec2 seam, vec2 farEdge) {
  if (impact < 0.01 || age > 0.68 || length(p - seam) > 0.85) return vec3(0.0);
  vec3 color = vec3(0.0);
  for (int i = 0; i < 18; i++) {
    float seed = float(i);
    float life = 0.27 + hash(vec2(seed, 12.0)) * 0.41;
    if (age < life) {
      float trailAge = max(0.0, age - (0.026 + hash(vec2(seed, 41.0)) * 0.055));
      float launch = hash(vec2(seed, 51.0));
      vec2 origin = mix(seam, farEdge, launch);
      vec2 velocity = vec2(-0.24 - hash(vec2(seed, 19.0)) * 1.0, (hash(vec2(seed, 25.0)) - 0.3) * 1.08);
      vec2 head = origin + velocity * (1.0 - exp(-age * 2.6)) * 0.52 - vec2(0.0, 0.75 * age * age);
      vec2 tail = origin + velocity * (1.0 - exp(-trailAge * 2.6)) * 0.52 - vec2(0.0, 0.75 * trailAge * trailAge);
      float d = segment(p, head, tail);
      color += mix(amber, vec3(1.0, 0.89, 0.70), 0.53)
             * (1.0 - smoothstep(0.0008, 0.0045, d)) * (1.0 - age / life) * impact;
    }
  }
  return color;
}

void main() {
  vec2 screen = (gl_FragCoord.xy - resolution * 0.5) / resolution.y;
  screen.x -= 0.105;
  float roll = 0.145;
  vec2 film = rotation(-roll) * screen;
  vec3 eye = vec3(2.55 + pull * 0.42, 1.24, 5.39);
  vec3 forward = normalize(-eye);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  vec3 ray = normalize(forward * 1.68 + right * film.x + up * film.y);

  vec3 color = vec3(0.035, 0.023, 0.052);
  color += vec3(0.084, 0.042, 0.122) * exp(-dot(screen, screen) * 3.65);
  float travel = 3.45;
  bool hit = false;
  vec3 point = eye;
  for (int i = 0; i < 52; i++) {
    point = eye + ray * travel;
    float distance = plateDistance(point);
    if (distance < 0.0025) { hit = true; break; }
    travel += distance;
    if (travel > 8.5) break;
  }

  if (hit) color = metal(point, plateNormal(point), ray);
  vec3 nearPoint = vec3(-1.89, 0.0, halfSize.z) - eye;
  vec3 farPoint = vec3(1.89, 0.0, halfSize.z) - eye;
  vec2 nearEdge = rotation(roll) * vec2(dot(nearPoint, right), dot(nearPoint, up)) * 1.68 / dot(nearPoint, forward);
  vec2 farEdge = rotation(roll) * vec2(dot(farPoint, right), dot(farPoint, up)) * 1.68 / dot(farPoint, forward);
  float line = segment(screen, nearEdge, farEdge);
  float contact = exp(-gap * 11.0);
  color += amber * exp(-line * 473.0) * contact * (0.82 + impact * exp(-age * 6.0));
  color += amber * exp(-line * 34.0) * contact * 0.11;
  color += vapor(screen, nearEdge) * (hit ? 0.43 : 1.0);
  if (screen.x > nearEdge.x) {
    vec2 curl = vec2(nearEdge.x - (screen.x - nearEdge.x) * 0.62, screen.y - 0.028);
    color += vapor(curl, nearEdge) * 0.48;
  }
  color += sparks(screen, nearEdge, farEdge);
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function createComparatorWebGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const labelTexture = gl.createTexture();
  const source = document.createElement("canvas");
  source.width = 1024;
  source.height = 256;
  const text = source.getContext("2d");
  const dispose = () => {
    gl.deleteBuffer(buffer);
    gl.deleteTexture(labelTexture);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  };
  if (!vertex || !fragment || !program || !buffer || !labelTexture || !text) {
    dispose();
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }

  text.fillStyle = "#fff";
  text.textAlign = "center";
  text.textBaseline = "middle";
  text.font = "690 79px system-ui, sans-serif";
  text.fillText("EVIDENCE", 512, 64);
  text.fillText("SETTLEMENT", 512, 192);

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, labelTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, "labels"), 0);

  const sizeUniform = gl.getUniformLocation(program, "resolution");
  const gapUniform = gl.getUniformLocation(program, "gap");
  const pullUniform = gl.getUniformLocation(program, "pull");
  const ageUniform = gl.getUniformLocation(program, "age");
  const impactUniform = gl.getUniformLocation(program, "impact");

  return {
    draw(gap: number, light: number, age: number, force: number) {
      if (gl.isContextLost()) return false;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(sizeUniform, canvas.width, canvas.height);
      gl.uniform1f(gapUniform, gap);
      gl.uniform1f(pullUniform, light);
      gl.uniform1f(ageUniform, age);
      gl.uniform1f(impactUniform, force);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose,
  };
}
