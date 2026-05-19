import { mat4, vec3 } from 'gl-matrix';
import { PointCloudData, RenderSettings } from '../types';
import { Camera } from './Camera';

const UNIFORM_SIZE = 256;
const COMPUTE_UNIFORM_SIZE = 256;
const CLIPPING_UNIFORM_SIZE = 256;
const DENSITY_GRID_SIZE = 64;
const DENSITY_GRID_BYTES = DENSITY_GRID_SIZE * DENSITY_GRID_SIZE * 4;
const MAX_ISOLINE_LINES = 10000;

export class PointCloudRenderer {
  private device!: GPUDevice;
  private context!: GPUCanvasContext;
  private format!: GPUTextureFormat;

  private renderPipeline!: GPURenderPipeline;
  private computePipeline!: GPUComputePipeline;
  private clippingPlanePipeline!: GPURenderPipeline;
  private densityComputePipeline!: GPUComputePipeline;

  private uniformBuffer!: GPUBuffer;
  private computeUniformBuffer!: GPUBuffer;
  private pointBuffer!: GPUBuffer;
  private octreeBuffer!: GPUBuffer;
  private visibleNodesBuffer!: GPUBuffer;
  private visibleCountBuffer!: GPUBuffer;
  private clippingUniformBuffer!: GPUBuffer;
  private densityGridBuffer!: GPUBuffer;
  private clippingPlaneVertexBuffer!: GPUBuffer;
  private heatmapVertexBuffer!: GPUBuffer;
  private heatmapDensityBuffer!: GPUBuffer;

  private renderBindGroup!: GPUBindGroup;
  private computeBindGroup!: GPUBindGroup;
  private clippingPlaneBindGroup!: GPUBindGroup;
  private densityComputeBindGroup!: GPUBindGroup;
  private heatmapBindGroup!: GPUBindGroup;

  private camera: Camera;
  private settings: RenderSettings;
  private pointCount: number = 0;
  private octreeCount: number = 0;
  private canvas: HTMLCanvasElement;
  private pointData: Float32Array | null = null;
  private bounds: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number } | null = null;

  private vertexShaderCode: string;
  private fragmentShaderCode: string;
  private computeShaderCode: string;
  private clippingShaderCode: string;

  constructor(
    canvas: HTMLCanvasElement,
    shaders: { vertex: string; fragment: string; compute: string; clipping: string }
  ) {
    this.canvas = canvas;
    this.camera = new Camera(canvas);
    this.settings = {
      pointSize: 2.0,
      blendMode: 'alpha',
      visibleDefectTypes: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]),
      minReflectivity: 0.0,
      maxReflectivity: 1.0,
      colorByReflectivity: false,
      clippingPlane: {
        enabled: false,
        normalX: 0,
        normalY: 0,
        normalZ: 1,
        distance: 0,
        showIsolines: true,
        isolineLevel: 0.5,
      },
    };
    this.vertexShaderCode = shaders.vertex;
    this.fragmentShaderCode = shaders.fragment;
    this.computeShaderCode = shaders.compute;
    this.clippingShaderCode = shaders.clipping;
  }

  async init(): Promise<void> {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      throw new Error('WebGPU is not supported');
    }

    this.device = await adapter.requestDevice();
    this.context = this.canvas.getContext('webgpu')!;
    this.format = navigator.gpu.getPreferredCanvasFormat();

    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'premultiplied',
    });

    this.createPipelines();
    this.createBuffers();
    this.createBindGroups();
  }

  private createPipelines(): void {
    const renderBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
      ],
    });

    const renderPipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [renderBindGroupLayout],
    });

    this.renderPipeline = this.device.createRenderPipeline({
      layout: renderPipelineLayout,
      vertex: {
        module: this.device.createShaderModule({ code: this.vertexShaderCode }),
        entryPoint: 'vs_main',
        buffers: [
          {
            arrayStride: 20,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 12, format: 'uint8' },
              { shaderLocation: 2, offset: 16, format: 'float32' },
            ],
          },
        ],
      },
      fragment: {
        module: this.device.createShaderModule({ code: this.fragmentShaderCode }),
        entryPoint: 'fs_main',
        targets: [{
          format: this.format,
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          },
          writeMask: GPUColorWrite.ALL,
        }],
      },
      primitive: { topology: 'point-list', cullMode: 'none' },
    });

    const computeBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    const computePipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [computeBindGroupLayout],
    });

    this.computePipeline = this.device.createComputePipeline({
      layout: computePipelineLayout,
      compute: {
        module: this.device.createShaderModule({ code: this.computeShaderCode }),
        entryPoint: 'cullOctree',
      },
    });

    const clippingBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
      ],
    });

    const clippingPipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [clippingBindGroupLayout],
    });

    this.clippingPlanePipeline = this.device.createRenderPipeline({
      layout: clippingPipelineLayout,
      vertex: {
        module: this.device.createShaderModule({ code: this.clippingShaderCode }),
        entryPoint: 'heatmap_vs',
        buffers: [
          {
            arrayStride: 16,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x2' },
              { shaderLocation: 1, offset: 8, format: 'float32x2' },
            ],
          },
        ],
      },
      fragment: {
        module: this.device.createShaderModule({ code: this.clippingShaderCode }),
        entryPoint: 'heatmap_fs',
        targets: [{
          format: this.format,
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          },
          writeMask: GPUColorWrite.ALL,
        }],
      },
      primitive: { topology: 'triangle-strip', cullMode: 'none' },
    });

    const densityComputeBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    const densityComputePipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [densityComputeBindGroupLayout],
    });

    const densityComputeCode = /* wgsl */`
      struct DensityUniforms {
        @align(16) clippingNormal: vec3f,
        clippingDistance: f32,
        @align(16) planeOrigin: vec3f,
        planeSize: f32,
        pointCount: u32,
        gridResolution: u32,
        searchRadius: f32,
        _pad0: u32,
      };

      @group(0) @binding(0) var<uniform> uniforms: DensityUniforms;
      @group(0) @binding(1) var<storage, read> points: array<f32>;
      @group(0) @binding(2) var<storage, read_write> densityGrid: array<f32>;

      @compute @workgroup_size(8, 8)
      fn computeDensity(@builtin(global_invocation_id) globalId: vec3u) {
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

        let cellUV = vec2f(
          (f32(gridX) + 0.5) / f32(res),
          (f32(gridY) + 0.5) / f32(res)
        );

        let cellCenter = uniforms.planeOrigin +
                         tangent1 * (cellUV.x * uniforms.planeSize - halfSize) +
                         tangent2 * (cellUV.y * uniforms.planeSize - halfSize);

        var density = 0.0;
        let threshold = 0.8;
        let radiusSq = uniforms.searchRadius * uniforms.searchRadius;

        for (var i = 0u; i < uniforms.pointCount; i++) {
          let baseIdx = i * 5u;
          let px = points[baseIdx];
          let py = points[baseIdx + 1u];
          let pz = points[baseIdx + 2u];
          let defectType = points[baseIdx + 3u];

          if (defectType < 0.5) {
            continue;
          }

          let pos = vec3f(px, py, pz);
          let planeDist = dot(pos - cellCenter, normal);

          if (abs(planeDist) > threshold) {
            continue;
          }

          let toPoint = pos - cellCenter;
          let projDistSq = dot(toPoint, toPoint) - planeDist * planeDist;

          if (projDistSq < radiusSq) {
            let weight = 1.0 - smoothstep(0.0, radiusSq, projDistSq);
            density += weight;
          }
        }

        let gridIdx = gridY * res + gridX;
        densityGrid[gridIdx] = clamp(density / 3.0, 0.0, 1.0);
      }
    `;

    this.densityComputePipeline = this.device.createComputePipeline({
      layout: densityComputePipelineLayout,
      compute: {
        module: this.device.createShaderModule({ code: densityComputeCode }),
        entryPoint: 'computeDensity',
      },
    });
  }

  private createBuffers(): void {
    this.uniformBuffer = this.device.createBuffer({
      size: UNIFORM_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.computeUniformBuffer = this.device.createBuffer({
      size: COMPUTE_UNIFORM_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.visibleNodesBuffer = this.device.createBuffer({
      size: 65536 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });

    this.visibleCountBuffer = this.device.createBuffer({
      size: 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });

    this.octreeBuffer = this.device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    new Uint8Array(this.octreeBuffer.getMappedRange()).fill(0);
    this.octreeBuffer.unmap();

    this.clippingUniformBuffer = this.device.createBuffer({
      size: CLIPPING_UNIFORM_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.densityGridBuffer = this.device.createBuffer({
      size: DENSITY_GRID_BYTES,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    const planeVertices = new Float32Array([
      -1.0, -1.0, 0.0, 0.0,
       1.0, -1.0, 1.0, 0.0,
      -1.0,  1.0, 0.0, 1.0,
       1.0,  1.0, 1.0, 1.0,
    ]);

    this.heatmapVertexBuffer = this.device.createBuffer({
      size: planeVertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    new Float32Array(this.heatmapVertexBuffer.getMappedRange()).set(planeVertices);
    this.heatmapVertexBuffer.unmap();

    this.heatmapDensityBuffer = this.device.createBuffer({
      size: DENSITY_GRID_BYTES,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
  }

  private createBindGroups(): void {
    this.renderBindGroup = this.device.createBindGroup({
      layout: this.renderPipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });

    if (this.octreeBuffer) {
      this.computeBindGroup = this.device.createBindGroup({
        layout: this.computePipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.computeUniformBuffer } },
          { binding: 1, resource: { buffer: this.octreeBuffer } },
          { binding: 2, resource: { buffer: this.visibleNodesBuffer } },
          { binding: 3, resource: { buffer: this.visibleCountBuffer } },
        ],
      });
    }

    this.clippingPlaneBindGroup = this.device.createBindGroup({
      layout: this.clippingPlanePipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.clippingUniformBuffer } },
        { binding: 1, resource: { buffer: this.heatmapDensityBuffer } },
      ],
    });

    if (this.pointBuffer) {
      this.densityComputeBindGroup = this.device.createBindGroup({
        layout: this.densityComputePipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.clippingUniformBuffer } },
          { binding: 1, resource: { buffer: this.pointBuffer } },
          { binding: 2, resource: { buffer: this.densityGridBuffer } },
        ],
      });
    }

    this.heatmapBindGroup = this.device.createBindGroup({
      layout: this.clippingPlanePipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.clippingUniformBuffer } },
        { binding: 1, resource: { buffer: this.heatmapDensityBuffer } },
      ],
    });
  }

  setPointCloudData(data: PointCloudData): void {
    this.pointCount = data.points.byteLength / 20;
    this.octreeCount = data.octreeNodes.byteLength / 64;
    this.bounds = data.header.bounds;

    const f32Data = new Float32Array(data.points);
    this.pointData = new Float32Array(this.pointCount * 5);
    const u8Data = new Uint8Array(data.points);
    for (let i = 0; i < this.pointCount; i++) {
      const srcBase = i * 5;
      const dstBase = i * 5;
      this.pointData[dstBase] = f32Data[srcBase];
      this.pointData[dstBase + 1] = f32Data[srcBase + 1];
      this.pointData[dstBase + 2] = f32Data[srcBase + 2];
      this.pointData[dstBase + 3] = u8Data[i * 20 + 12];
      this.pointData[dstBase + 4] = f32Data[srcBase + 4];
    }

    if (this.pointBuffer) {
      this.pointBuffer.destroy();
    }
    if (this.octreeBuffer) {
      this.octreeBuffer.destroy();
    }

    this.pointBuffer = this.device.createBuffer({
      size: this.pointData.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    new Float32Array(this.pointBuffer.getMappedRange()).set(this.pointData);
    this.pointBuffer.unmap();

    this.octreeBuffer = this.device.createBuffer({
      size: data.octreeNodes.byteLength || 64,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    new Uint8Array(this.octreeBuffer.getMappedRange()).set(new Uint8Array(data.octreeNodes));
    this.octreeBuffer.unmap();

    this.createBindGroups();

    this.camera.setTarget(0, 0, 0);
    this.camera.setPosition(0, -400, 200);
  }

  setSettings(settings: Partial<RenderSettings>): void {
    if (settings.clippingPlane) {
      this.settings.clippingPlane = { ...this.settings.clippingPlane, ...settings.clippingPlane };
      delete settings.clippingPlane;
    }
    this.settings = { ...this.settings, ...settings };
    this.updateBlendMode();
  }

  private updateBlendMode(): void {
    let blendState: GPUBlendState;
    switch (this.settings.blendMode) {
      case 'additive':
        blendState = {
          color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' },
          alpha: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' },
        };
        break;
      case 'opaque':
        blendState = {
          color: { srcFactor: 'one', dstFactor: 'zero', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'zero', operation: 'add' },
        };
        break;
      default:
        blendState = {
          color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          alpha: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
        };
    }

    const renderBindGroupLayout = this.device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }],
    });

    const renderPipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [renderBindGroupLayout],
    });

    this.renderPipeline = this.device.createRenderPipeline({
      layout: renderPipelineLayout,
      vertex: {
        module: this.device.createShaderModule({ code: this.vertexShaderCode }),
        entryPoint: 'vs_main',
        buffers: [
          {
            arrayStride: 20,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 12, format: 'uint8' },
              { shaderLocation: 2, offset: 16, format: 'float32' },
            ],
          },
        ],
      },
      fragment: {
        module: this.device.createShaderModule({ code: this.fragmentShaderCode }),
        entryPoint: 'fs_main',
        targets: [{ format: this.format, blend: blendState, writeMask: GPUColorWrite.ALL }],
      },
      primitive: { topology: 'point-list', cullMode: 'none' },
    });

    this.renderBindGroup = this.device.createBindGroup({
      layout: this.renderPipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });
  }

  getCamera(): Camera {
    return this.camera;
  }

  getSettings(): RenderSettings {
    return this.settings;
  }

  private computeDensityGrid(): void {
    if (!this.bounds || !this.densityComputeBindGroup) return;

    const cp = this.settings.clippingPlane;
    const normal = [cp.normalX, cp.normalY, cp.normalZ];
    const len = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2);
    if (len < 0.001) return;

    const nX = normal[0] / len;
    const nY = normal[1] / len;
    const nZ = normal[2] / len;

    const planeSize = Math.max(
      this.bounds.maxX - this.bounds.minX,
      this.bounds.maxY - this.bounds.minY,
      this.bounds.maxZ - this.bounds.minZ
    ) * 1.2;

    const centerX = (this.bounds.maxX + this.bounds.minX) / 2;
    const centerY = (this.bounds.maxY + this.bounds.minY) / 2;
    const centerZ = (this.bounds.maxZ + this.bounds.minZ) / 2;

    const originX = centerX + nX * cp.distance;
    const originY = centerY + nY * cp.distance;
    const originZ = centerZ + nZ * cp.distance;

    const clippingUniformData = new ArrayBuffer(CLIPPING_UNIFORM_SIZE);
    const dataView = new DataView(clippingUniformData);

    const vp = this.camera.getViewProjection();
    for (let i = 0; i < 16; i++) {
      dataView.setFloat32(i * 4, vp[i], true);
    }

    dataView.setFloat32(64, nX, true);
    dataView.setFloat32(68, nY, true);
    dataView.setFloat32(72, nZ, true);
    dataView.setFloat32(76, cp.distance, true);

    dataView.setFloat32(80, originX, true);
    dataView.setFloat32(84, originY, true);
    dataView.setFloat32(88, originZ, true);
    dataView.setFloat32(92, planeSize, true);

    dataView.setUint32(96, this.settings.clippingPlane.enabled ? 1 : 0, true);
    dataView.setUint32(100, this.settings.clippingPlane.showIsolines ? 1 : 0, true);

    this.device.queue.writeBuffer(this.clippingUniformBuffer, 0, clippingUniformData);

    const densityUniformData = new ArrayBuffer(64);
    const densityView = new DataView(densityUniformData);

    densityView.setFloat32(0, nX, true);
    densityView.setFloat32(4, nY, true);
    densityView.setFloat32(8, nZ, true);
    densityView.setFloat32(12, cp.distance, true);

    densityView.setFloat32(16, originX, true);
    densityView.setFloat32(20, originY, true);
    densityView.setFloat32(24, originZ, true);
    densityView.setFloat32(28, planeSize, true);

    densityView.setUint32(32, this.pointCount, true);
    densityView.setUint32(36, DENSITY_GRID_SIZE, true);
    densityView.setFloat32(40, planeSize / DENSITY_GRID_SIZE * 3, true);

    this.device.queue.writeBuffer(this.clippingUniformBuffer, 0, densityUniformData);
    this.device.queue.writeBuffer(this.densityGridBuffer, 0, new Float32Array(DENSITY_GRID_SIZE * DENSITY_GRID_SIZE));

    const commandEncoder = this.device.createCommandEncoder();
    const computePass = commandEncoder.beginComputePass();
    computePass.setPipeline(this.densityComputePipeline);
    computePass.setBindGroup(0, this.densityComputeBindGroup);
    computePass.dispatchWorkgroups(Math.ceil(DENSITY_GRID_SIZE / 8), Math.ceil(DENSITY_GRID_SIZE / 8));
    computePass.end();

    commandEncoder.copyBufferToBuffer(
      this.densityGridBuffer, 0,
      this.heatmapDensityBuffer, 0,
      DENSITY_GRID_BYTES
    );

    this.device.queue.submit([commandEncoder.finish()]);
  }

  updateUniforms(): void {
    const vp = this.camera.getViewProjection();
    const cp = this.settings.clippingPlane;

    const renderUniformData = new ArrayBuffer(UNIFORM_SIZE);
    const renderDataView = new DataView(renderUniformData);

    for (let i = 0; i < 16; i++) {
      renderDataView.setFloat32(i * 4, vp[i], true);
    }

    renderDataView.setFloat32(64, this.settings.pointSize, true);
    renderDataView.setFloat32(68, this.settings.minReflectivity, true);
    renderDataView.setFloat32(72, this.settings.maxReflectivity, true);
    renderDataView.setUint32(76, this.settings.colorByReflectivity ? 1 : 0, true);

    let defectMask = 0;
    this.settings.visibleDefectTypes.forEach((type) => {
      defectMask |= 1 << type;
    });
    renderDataView.setUint32(80, defectMask, true);

    renderDataView.setUint32(84, cp.enabled ? 1 : 0, true);

    const len = Math.sqrt(cp.normalX ** 2 + cp.normalY ** 2 + cp.normalZ ** 2) || 1;
    renderDataView.setFloat32(96, cp.normalX / len, true);
    renderDataView.setFloat32(100, cp.normalY / len, true);
    renderDataView.setFloat32(104, cp.normalZ / len, true);
    renderDataView.setFloat32(108, cp.distance, true);

    renderDataView.setUint32(112, cp.showIsolines ? 1 : 0, true);
    renderDataView.setFloat32(116, cp.isolineLevel, true);

    this.device.queue.writeBuffer(this.uniformBuffer, 0, renderUniformData);

    const computeUniformData = new ArrayBuffer(COMPUTE_UNIFORM_SIZE);
    const computeDataView = new DataView(computeUniformData);

    for (let i = 0; i < 16; i++) {
      computeDataView.setFloat32(i * 4, vp[i], true);
    }
    computeDataView.setUint32(64, this.octreeCount, true);

    this.device.queue.writeBuffer(this.computeUniformBuffer, 0, computeUniformData);

    if (cp.enabled && cp.showIsolines) {
      this.computeDensityGrid();
    }
  }

  render(): void {
    if (!this.pointBuffer || this.pointCount === 0) return;
    if (!this.renderBindGroup || !this.computeBindGroup) return;

    this.updateUniforms();

    const commandEncoder = this.device.createCommandEncoder();

    this.device.queue.writeBuffer(this.visibleCountBuffer, 0, new Uint32Array([0]));

    if (this.octreeCount > 0) {
      const computePass = commandEncoder.beginComputePass();
      computePass.setPipeline(this.computePipeline);
      computePass.setBindGroup(0, this.computeBindGroup);
      computePass.dispatchWorkgroups(Math.max(1, Math.ceil(this.octreeCount / 64)));
      computePass.end();
    }

    const renderPass = commandEncoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.context.getCurrentTexture().createView(),
          clearValue: { r: 0.05, g: 0.05, b: 0.08, a: 1.0 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });

    renderPass.setPipeline(this.renderPipeline);
    renderPass.setBindGroup(0, this.renderBindGroup);
    renderPass.setVertexBuffer(0, this.pointBuffer);
    renderPass.draw(this.pointCount);

    if (this.settings.clippingPlane.enabled && this.settings.clippingPlane.showIsolines) {
      renderPass.setPipeline(this.clippingPlanePipeline);
      renderPass.setBindGroup(0, this.heatmapBindGroup);
      renderPass.setVertexBuffer(0, this.heatmapVertexBuffer);
      renderPass.draw(4);
    }

    renderPass.end();

    this.device.queue.submit([commandEncoder.finish()]);
  }

  resize(): void {
    this.camera.updateAspectRatio(this.canvas.width / this.canvas.height);
  }

  getVisibleCount(): Promise<number> {
    return new Promise((resolve) => {
      const readBuffer = this.device.createBuffer({
        size: 4,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
      });

      const commandEncoder = this.device.createCommandEncoder();
      commandEncoder.copyBufferToBuffer(this.visibleCountBuffer, 0, readBuffer, 0, 4);
      this.device.queue.submit([commandEncoder.finish()]);

      readBuffer.mapAsync(GPUMapMode.READ).then(() => {
        const count = new Uint32Array(readBuffer.getMappedRange())[0];
        readBuffer.unmap();
        readBuffer.destroy();
        resolve(count);
      });
    });
  }
}
