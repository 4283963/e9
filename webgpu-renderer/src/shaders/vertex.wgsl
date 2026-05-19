struct Uniforms {
  @align(16) viewProjection: mat4x4f,
  pointSize: f32,
  minReflectivity: f32,
  maxReflectivity: f32,
  colorByReflectivity: u32,
  visibleDefectMask: u32,
  clippingEnabled: u32,
  @align(16) clippingNormal: vec3f,
  clippingDistance: f32,
  showIsolines: u32,
  isolineLevel: f32,
  _pad0: u32,
  _pad1: u32,
  _pad2: u32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct VertexInput {
  @location(0) position: vec3f,
  @location(1) defectType: u32,
  @location(2) reflectivity: f32,
};

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) color: vec4f,
  @location(1) pointSize: f32,
  @location(2) worldPos: vec3f,
};

const DEFECT_COLORS: array<vec3f, 9> = array<vec3f, 9>(
  vec3f(0.5, 0.5, 0.5),
  vec3f(1.0, 0.2, 0.2),
  vec3f(1.0, 0.6, 0.0),
  vec3f(0.8, 0.0, 0.8),
  vec3f(0.0, 0.8, 1.0),
  vec3f(1.0, 1.0, 0.0),
  vec3f(1.0, 0.0, 0.6),
  vec3f(0.0, 1.0, 0.5),
  vec3f(0.8, 0.4, 0.0),
);

fn reflectivityToColor(reflectivity: f32, minR: f32, maxR: f32) -> vec3f {
  let t = clamp((reflectivity - minR) / (maxR - minR), 0.0, 1.0);
  return mix(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 1.0, 0.0), t);
}

fn densityToColor(density: f32) -> vec4f {
  let t = clamp(density, 0.0, 1.0);
  if (t < 0.2) {
    return vec4f(0.0, 0.0, 1.0, 0.9);
  } else if (t < 0.4) {
    return vec4f(0.0, 0.8, 1.0, 0.9);
  } else if (t < 0.6) {
    return vec4f(0.0, 1.0, 0.0, 0.9);
  } else if (t < 0.8) {
    return vec4f(1.0, 1.0, 0.0, 0.9);
  } else {
    return vec4f(1.0, 0.0, 0.0, 0.9);
  }
}

@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
  var output: VertexOutput;

  let defectMask = 1u << input.defectType;
  if ((uniforms.visibleDefectMask & defectMask) == 0u) {
    output.position = vec4f(0.0, 0.0, -2.0, 1.0);
    output.color = vec4f(0.0, 0.0, 0.0, 0.0);
    output.pointSize = 0.0;
    output.worldPos = vec3f(0.0, 0.0, 0.0);
    return output;
  }

  if (uniforms.clippingEnabled == 1u) {
    let dist = dot(input.position, uniforms.clippingNormal) - uniforms.clippingDistance;
    if (dist > 0.0) {
      output.position = vec4f(0.0, 0.0, -2.0, 1.0);
      output.color = vec4f(0.0, 0.0, 0.0, 0.0);
      output.pointSize = 0.0;
      output.worldPos = vec3f(0.0, 0.0, 0.0);
      return output;
    }
  }

  let clipPos = uniforms.viewProjection * vec4f(input.position, 1.0);
  output.position = clipPos;
  output.worldPos = input.position;

  if (uniforms.colorByReflectivity == 1u) {
    output.color = vec4f(reflectivityToColor(input.reflectivity, uniforms.minReflectivity, uniforms.maxReflectivity), 0.8);
  } else {
    let colorIdx = clamp(input.defectType, 0u, 8u);
    output.color = vec4f(DEFECT_COLORS[colorIdx], 0.8);
  }

  let dist = length(clipPos.xyz);
  output.pointSize = uniforms.pointSize * (1.0 / max(dist, 0.1));
  output.pointSize = clamp(output.pointSize, 1.0, 8.0);

  return output;
}
