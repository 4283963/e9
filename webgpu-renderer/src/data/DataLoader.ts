import { PointCloudData, PointCloudHeader } from '../types';

export class DataLoader {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:8080') {
    this.baseUrl = baseUrl;
  }

  async loadHeader(): Promise<PointCloudHeader> {
    const response = await fetch(`${this.baseUrl}/api/header`);
    if (!response.ok) {
      throw new Error(`Failed to load header: ${response.statusText}`);
    }
    return await response.json();
  }

  async loadPointsBinary(): Promise<ArrayBuffer> {
    const response = await fetch(`${this.baseUrl}/api/points/binary`);
    if (!response.ok) {
      throw new Error(`Failed to load points: ${response.statusText}`);
    }
    return await response.arrayBuffer();
  }

  async loadOctreeBinary(): Promise<ArrayBuffer> {
    const response = await fetch(`${this.baseUrl}/api/octree/binary`);
    if (!response.ok) {
      throw new Error(`Failed to load octree: ${response.statusText}`);
    }
    return await response.arrayBuffer();
  }

  async loadAll(): Promise<PointCloudData> {
    const [header, points, octreeNodes] = await Promise.all([
      this.loadHeader(),
      this.loadPointsBinary(),
      this.loadOctreeBinary(),
    ]);

    return {
      header,
      points,
      octreeNodes,
    };
  }

  async getStats(): Promise<any> {
    const response = await fetch(`${this.baseUrl}/api/stats`);
    if (!response.ok) {
      throw new Error(`Failed to load stats: ${response.statusText}`);
    }
    return await response.json();
  }

  async loadFromFile(file: File): Promise<PointCloudData> {
    const buffer = await file.arrayBuffer();
    const header = this.parseHeader(buffer);
    const points = buffer.slice(40);
    const octreeNodes = new ArrayBuffer(0);

    return {
      header,
      points,
      octreeNodes,
    };
  }

  private parseHeader(buffer: ArrayBuffer): PointCloudHeader {
    const view = new DataView(buffer);
    const decoder = new TextDecoder();

    return {
      magic: decoder.decode(buffer.slice(0, 4)),
      version: view.getUint32(4, true),
      pointCount: Number(view.getBigUint64(8, true)),
      bounds: {
        minX: view.getFloat32(16, true),
        minY: view.getFloat32(20, true),
        minZ: view.getFloat32(24, true),
        maxX: view.getFloat32(28, true),
        maxY: view.getFloat32(32, true),
        maxZ: view.getFloat32(36, true),
      },
    };
  }

  generateDemoData(pointCount: number = 500000): PointCloudData {
    const points = new ArrayBuffer(pointCount * 20);
    const f32View = new Float32Array(points);
    const u8View = new Uint8Array(points);

    const waferRadius = 150;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    const gridSize = Math.ceil(Math.sqrt(pointCount));
    const step = (waferRadius * 2.2) / gridSize;
    let idx = 0;

    for (let i = 0; i < gridSize && idx < pointCount; i++) {
      for (let j = 0; j < gridSize && idx < pointCount; j++) {
        const x = -waferRadius * 1.1 + i * step;
        const y = -waferRadius * 1.1 + j * step;
        const dist = Math.sqrt(x * x + y * y);

        if (dist <= waferRadius) {
          const waferCurve = (dist * dist) * 0.0002;
          const noise = (Math.random() - 0.5) * 0.02;
          const gridX = Math.floor(x / 5) * 5;
          const gridY = Math.floor(y / 5) * 5;
          const featureHeight = Math.sin(gridX * 0.3) * Math.cos(gridY * 0.3) * 0.5;
          const z = waferCurve + noise + featureHeight;

          let defectType = 0;
          let reflectivity = 0.85 + (Math.random() - 0.5) * 0.1;

          if (Math.random() < 0.02) {
            defectType = Math.floor(Math.random() * 8) + 1;
            reflectivity = 0.3 + Math.random() * 0.3;
          }

          const byteOffset = idx * 20;
          const floatIdx = byteOffset / 4;

          f32View[floatIdx] = x;
          f32View[floatIdx + 1] = y;
          f32View[floatIdx + 2] = z;
          u8View[byteOffset + 12] = defectType;
          u8View[byteOffset + 13] = 0;
          u8View[byteOffset + 14] = 0;
          u8View[byteOffset + 15] = 0;
          f32View[floatIdx + 4] = reflectivity;

          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          minZ = Math.min(minZ, z);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
          maxZ = Math.max(maxZ, z);

          idx++;
        }
      }
    }

    const actualPoints = points.slice(0, idx * 20);

    const octreeNodes = this.buildSimpleOctree(actualPoints, minX, minY, minZ, maxX, maxY, maxZ);

    return {
      header: {
        magic: 'PCD0',
        version: 1,
        pointCount: idx,
        bounds: { minX, minY, minZ, maxX, maxY, maxZ },
      },
      points: actualPoints,
      octreeNodes,
    };
  }

  private buildSimpleOctree(
    points: ArrayBuffer,
    minX: number, minY: number, minZ: number,
    maxX: number, maxY: number, maxZ: number
  ): ArrayBuffer {
    const pointCount = points.byteLength / 20;
    const nodeCount = Math.ceil(pointCount / 4096) * 2 + 1;
    const buffer = new ArrayBuffer(nodeCount * 64);
    const f32View = new Float32Array(buffer);
    const u32View = new Uint32Array(buffer);

    f32View[0] = minX;
    f32View[1] = minY;
    f32View[2] = minZ;
    f32View[3] = maxX;
    f32View[4] = maxY;
    f32View[5] = maxZ;
    u32View[6] = 0;
    u32View[7] = pointCount;
    for (let i = 8; i < 16; i++) {
      u32View[i] = 0xFFFFFFFF;
    }

    return buffer.slice(0, 64);
  }
}
