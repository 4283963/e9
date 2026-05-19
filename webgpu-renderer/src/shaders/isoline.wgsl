struct DensityUniforms {
  @align(16) viewProjection: mat4x4f,
  @align(16) clippingNormal: vec3f,
  clippingDistance: f32,
  @align(16) planeOrigin: vec3f,
  planeSize: f32,
  gridResolution: u32,
  pointCount: u32,
  isolineLevel: f32,
  showIsolines: u32,
  _pad0: u32,
  _pad1: u32,
};

@group(0) @binding(0) var<uniform> uniforms: DensityUniforms;
@group(0) @binding(1) var<storage, read> points: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> densityGrid: array<f32>;
@group(0) @binding(3) var<storage, read_write> isolineBuffer: array<vec4f>;

var<workgroup> wg_density: array<f32, 256>;

fn pointToGridUV(point: vec3f) -> vec2f {
  let normal = normalize(uniforms.clippingNormal);
  let tangent1 = normalize(vec3f(normal.y, -normal.x, 0.0));
  let tangent2 = cross(normal, tangent1);
  
  let toPoint = point - uniforms.planeOrigin;
  let u = dot(toPoint, tangent1) / uniforms.planeSize + 0.5;
  let v = dot(toPoint, tangent2) / uniforms.planeSize + 0.5;
  
  return vec2f(u, v);
}

@compute @workgroup_size(16, 16)
fn computeDensity(@builtin(global_invocation_id) globalId: vec3u,
                  @builtin(local_invocation_id) localId: vec3u,
                  @builtin(workgroup_id) workgroupId: vec3u) {
  
  let localIdx = localId.y * 16u + localId.x;
  wg_density[localIdx] = 0.0;
  workgroupBarrier();
  
  let gridX = globalId.x;
  let gridY = globalId.y;
  let res = uniforms.gridResolution;
  
  if (gridX >= res || gridY >= res) {
    return;
  }
  
  let normal = normalize(uniforms.clippingNormal);
  let tangent1 = normalize(vec3f(normal.y, -normal.x, 0.0));
  let tangent2 = cross(normal, tangent1);
  
  let halfSize = uniforms.planeSize * 0.5;
  let cellSize = uniforms.planeSize / f32(res);
  
  let cellCenterUV = vec2f(
    (f32(gridX) + 0.5) / f32(res),
    (f32(gridY) + 0.5) / f32(res)
  );
  
  let cellCenter = uniforms.planeOrigin + 
                   tangent1 * (cellCenterUV.x * uniforms.planeSize - halfSize) +
                   tangent2 * (cellCenterUV.y * uniforms.planeSize - halfSize);
  
  var density = 0.0;
  let searchRadius = cellSize * 2.0;
  let threshold = 0.5;
  
  for (var i = 0u; i < uniforms.pointCount; i++) {
    let pointData = points[i];
    let pos = pointData.xyz;
    let defectType = pointData.w;
    
    let planeDist = dot(pos - cellCenter, normal);
    if (abs(planeDist) > threshold) {
      continue;
    }
    
    let toPoint = pos - cellCenter;
    let projDist = length(toPoint - normal * planeDist);
    
    if (projDist < searchRadius && defectType > 0.5) {
      let weight = 1.0 - smoothstep(0.0, searchRadius, projDist);
      density += weight;
    }
  }
  
  let gridIdx = gridY * res + gridX;
  densityGrid[gridIdx] = density / 5.0;
}

@compute @workgroup_size(16, 16)
fn extractIsolines(@builtin(global_invocation_id) globalId: vec3u) {
  let gridX = globalId.x;
  let gridY = globalId.y;
  let res = uniforms.gridResolution;
  
  if (gridX >= res - 1u || gridY >= res - 1u) {
    return;
  }
  
  let idx00 = gridY * res + gridX;
  let idx10 = gridY * res + gridX + 1u;
  let idx01 = (gridY + 1u) * res + gridX;
  let idx11 = (gridY + 1u) * res + gridX + 1u;
  
  let d00 = densityGrid[idx00];
  let d10 = densityGrid[idx10];
  let d01 = densityGrid[idx01];
  let d11 = densityGrid[idx11];
  
  let level = uniforms.isolineLevel;
  var crossings: array<vec2f, 4>;
  var crossingCount = 0u;
  
  if ((d00 < level && d10 >= level) || (d00 >= level && d10 < level)) {
    let t = (level - d00) / max(d10 - d00, 0.001);
    crossings[crossingCount] = vec2f(f32(gridX) + t, f32(gridY));
    crossingCount++;
  }
  
  if ((d10 < level && d11 >= level) || (d10 >= level && d11 < level)) {
    let t = (level - d10) / max(d11 - d10, 0.001);
    crossings[crossingCount] = vec2f(f32(gridX) + 1.0, f32(gridY) + t);
    crossingCount++;
  }
  
  if ((d01 < level && d11 >= level) || (d01 >= level && d11 < level)) {
    let t = (level - d01) / max(d11 - d01, 0.001);
    crossings[crossingCount] = vec2f(f32(gridX) + t, f32(gridY) + 1.0);
    crossingCount++;
  }
  
  if ((d00 < level && d01 >= level) || (d00 >= level && d01 < level)) {
    let t = (level - d00) / max(d01 - d00, 0.001);
    crossings[crossingCount] = vec2f(f32(gridX), f32(gridY) + t);
    crossingCount++;
  }
  
  if (crossingCount >= 2u) {
    let lineIdx = (gridY * (res - 1u) + gridX) * 2u;
    
    let normal = normalize(uniforms.clippingNormal);
    let tangent1 = normalize(vec3f(normal.y, -normal.x, 0.0));
    let tangent2 = cross(normal, tangent1);
    let halfSize = uniforms.planeSize * 0.5;
    
    fn uvToWorld(uv: vec2f) -> vec3f {
      return uniforms.planeOrigin +
             tangent1 * (uv.x / f32(res) * uniforms.planeSize - halfSize) +
             tangent2 * (uv.y / f32(res) * uniforms.planeSize - halfSize);
    }
    
    let worldPos1 = uvToWorld(crossings[0]);
    let worldPos2 = uvToWorld(crossings[1]);
    
    let density = (d00 + d10 + d01 + d11) * 0.25;
    var color = vec4f(1.0, 1.0, 1.0, 1.0);
    if (density < 0.2) {
      color = vec4f(0.0, 0.5, 1.0, 1.0);
    } else if (density < 0.5) {
      color = vec4f(0.0, 1.0, 0.0, 1.0);
    } else {
      color = vec4f(1.0, 0.0, 0.0, 1.0);
    }
    
    isolineBuffer[lineIdx] = vec4f(worldPos1, 1.0);
    isolineBuffer[lineIdx + 1u] = vec4f(worldPos2, 1.0);
  }
}
