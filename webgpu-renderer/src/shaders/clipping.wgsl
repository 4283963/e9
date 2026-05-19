struct ClippingUniforms {
  @align(16) viewProjection: mat4x4f,
  @align(16) clippingNormal: vec3f,
  clippingDistance: f32,
  @align(16) planeOrigin: vec3f,
  planeSize: f32,
  showPlane: u32,
  showHeatmap: u32,
  _pad0: u32,
  _pad1: u32,
};

struct PlaneVertexInput {
  @location(0) position: vec2f,
};

@group(0) @binding(0) var<uniform> uniforms: ClippingUniforms;

@vertex
fn plane_vs(input: PlaneVertexInput) -> @builtin(position) vec4f {
  let normal = normalize(uniforms.clippingNormal);
  let tangent1 = normalize(vec3f(normal.y, -normal.x, 0.0));
  let tangent2 = cross(normal, tangent1);
  
  let halfSize = uniforms.planeSize * 0.5;
  let worldPos = uniforms.planeOrigin + 
                 tangent1 * (input.position.x * halfSize) +
                 tangent2 * (input.position.y * halfSize);
  
  return uniforms.viewProjection * vec4f(worldPos, 1.0);
}

@fragment
fn plane_fs(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  return vec4f(0.2, 0.4, 0.8, 0.3);
}

@group(0) @binding(0) var<uniform> pointUniforms: ClippingUniforms;
@group(0) @binding(1) var<storage, read> densityData: array<f32>;

struct HeatmapVertexInput {
  @location(0) position: vec2f,
  @location(1) uv: vec2f,
};

struct HeatmapVertexOutput {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn heatmap_vs(input: HeatmapVertexInput) -> HeatmapVertexOutput {
  var output: HeatmapVertexOutput;
  
  let normal = normalize(pointUniforms.clippingNormal);
  let tangent1 = normalize(vec3f(normal.y, -normal.x, 0.0));
  let tangent2 = cross(normal, tangent1);
  
  let halfSize = pointUniforms.planeSize * 0.5;
  let worldPos = pointUniforms.planeOrigin + 
                 tangent1 * (input.position.x * halfSize) +
                 tangent2 * (input.position.y * halfSize);
  
  output.position = pointUniforms.viewProjection * vec4f(worldPos, 1.0);
  output.uv = input.uv;
  return output;
}

fn densityToColor(density: f32) -> vec3f {
  let t = clamp(density, 0.0, 1.0);
  if (t < 0.2) {
    return vec3f(0.0, 0.0, 1.0);
  } else if (t < 0.4) {
    return vec3f(0.0, 0.5, 1.0);
  } else if (t < 0.6) {
    return vec3f(0.0, 1.0, 0.5);
  } else if (t < 0.8) {
    return vec3f(1.0, 1.0, 0.0);
  } else {
    return vec3f(1.0, 0.0, 0.0);
  }
}

@fragment
fn heatmap_fs(input: HeatmapVertexOutput) -> @location(0) vec4f {
  let gridSize = 64u;
  let gridX = u32(input.uv.x * f32(gridSize));
  let gridY = u32(input.uv.y * f32(gridSize));
  let clampedX = clamp(gridX, 0u, gridSize - 1u);
  let clampedY = clamp(gridY, 0u, gridSize - 1u);
  let idx = clampedY * gridSize + clampedX;
  
  let density = densityData[idx];
  let color = densityToColor(density);
  
  let fx = input.uv.x * f32(gridSize);
  let fy = input.uv.y * f32(gridSize);
  let localX = fx - floor(fx);
  let localY = fy - floor(fy);
  
  let lineWidth = 0.05;
  let lineValue = 0.5;
  
  var isoline = 0.0;
  if (abs(density - lineValue) < 0.02 && (localX < lineWidth || localX > 1.0 - lineWidth || localY < lineWidth || localY > 1.0 - lineWidth)) {
    isoline = 1.0;
  }
  
  let finalColor = mix(color, vec3f(1.0), isoline * 0.5);
  
  return vec4f(finalColor, 0.7);
}
