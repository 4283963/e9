struct OctreeNode {
  @align(4) minX: f32,
  @align(4) minY: f32,
  @align(4) minZ: f32,
  @align(4) maxX: f32,
  @align(4) maxY: f32,
  @align(4) maxZ: f32,
  @align(4) pointStart: u32,
  @align(4) pointCount: u32,
  @align(4) child0: u32,
  @align(4) child1: u32,
  @align(4) child2: u32,
  @align(4) child3: u32,
  @align(4) child4: u32,
  @align(4) child5: u32,
  @align(4) child6: u32,
  @align(4) child7: u32,
};

struct CullingUniforms {
  @align(16) viewProjection: mat4x4f,
  octreeCount: u32,
  _pad0: u32,
  _pad1: u32,
  _pad2: u32,
};

@group(0) @binding(0) var<uniform> cullingUniforms: CullingUniforms;
@group(0) @binding(1) var<storage, read> octree: array<OctreeNode>;
@group(0) @binding(2) var<storage, read_write> visibleNodes: array<u32>;
@group(0) @binding(3) var<storage, read_write> visibleCount: atomic<u32>;

var<workgroup> wg_planes: array<vec4f, 6>;

fn extractFrustumPlanes(vp: mat4x4f) -> array<vec4f, 6> {
  var planes: array<vec4f, 6>;
  
  planes[0] = vp[3] + vp[0];
  planes[1] = vp[3] - vp[0];
  planes[2] = vp[3] + vp[1];
  planes[3] = vp[3] - vp[1];
  planes[4] = vp[3] + vp[2];
  planes[5] = vp[3] - vp[2];

  for (var i = 0u; i < 6u; i++) {
    let len = length(planes[i].xyz);
    if (len > 0.0) {
      planes[i] /= len;
    }
  }

  return planes;
}

fn isBoxInFrustum(minX: f32, minY: f32, minZ: f32, 
                  maxX: f32, maxY: f32, maxZ: f32, 
                  planes: array<vec4f, 6>) -> bool {
  let boxCorners: array<vec3f, 8> = array<vec3f, 8>(
    vec3f(minX, minY, minZ),
    vec3f(maxX, minY, minZ),
    vec3f(minX, maxY, minZ),
    vec3f(maxX, maxY, minZ),
    vec3f(minX, minY, maxZ),
    vec3f(maxX, minY, maxZ),
    vec3f(minX, maxY, maxZ),
    vec3f(maxX, maxY, maxZ),
  );

  for (var p = 0u; p < 6u; p++) {
    var allOut = true;
    for (var c = 0u; c < 8u; c++) {
      let dist = dot(planes[p].xyz, boxCorners[c]) + planes[p].w;
      if (dist >= -0.001) {
        allOut = false;
        break;
      }
    }
    if (allOut) {
      return false;
    }
  }

  return true;
}

@compute @workgroup_size(64)
fn cullOctree(@builtin(global_invocation_id) globalId: vec3u,
              @builtin(local_invocation_id) localId: vec3u) {
  
  if (localId.x == 0u) {
    wg_planes = extractFrustumPlanes(cullingUniforms.viewProjection);
  }
  
  workgroupBarrier();

  let nodeIdx = globalId.x;
  if (nodeIdx >= cullingUniforms.octreeCount) {
    return;
  }

  let node = octree[nodeIdx];

  if (!isBoxInFrustum(node.minX, node.minY, node.minZ, 
                      node.maxX, node.maxY, node.maxZ, wg_planes)) {
    return;
  }

  let isLeaf = (node.child0 == 0xFFFFFFFFu) && (node.child1 == 0xFFFFFFFFu) &&
               (node.child2 == 0xFFFFFFFFu) && (node.child3 == 0xFFFFFFFFu) &&
               (node.child4 == 0xFFFFFFFFu) && (node.child5 == 0xFFFFFFFFu) &&
               (node.child6 == 0xFFFFFFFFu) && (node.child7 == 0xFFFFFFFFu);

  if (isLeaf && node.pointCount > 0u) {
    let maxVisible = arrayLength(&visibleNodes);
    if (maxVisible > 0u) {
      let idx = atomicAdd(&visibleCount, 1u);
      if (idx < maxVisible) {
        visibleNodes[idx] = nodeIdx;
      }
    }
  }
}
