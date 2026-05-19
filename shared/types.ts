// 共享类型定义 - 前后端通用

export const POINT_STRIDE_BYTES = 20; // 4 + 4 + 4 + 1 + 3(pad) + 4

export interface PointCloudHeader {
  magic: string;
  version: number;
  pointCount: number;
  bounds: {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  };
}

export interface PointData {
  x: number;
  y: number;
  z: number;
  defectType: number;
  reflectivity: number;
}

export enum DefectType {
  NONE = 0,
  PARTICLE = 1,
  SCRATCH = 2,
  RESIDUE = 3,
  BRIDGE = 4,
  OPEN = 5,
  SHORT = 6,
  MISSING_FEATURE = 7,
  EXCESS_COPPER = 8,
}

export const DEFECT_TYPE_NAMES: Record<DefectType, string> = {
  [DefectType.NONE]: '正常',
  [DefectType.PARTICLE]: '颗粒污染',
  [DefectType.SCRATCH]: '划痕',
  [DefectType.RESIDUE]: '残留物',
  [DefectType.BRIDGE]: '桥接',
  [DefectType.OPEN]: '开路',
  [DefectType.SHORT]: '短路',
  [DefectType.MISSING_FEATURE]: '图形缺失',
  [DefectType.EXCESS_COPPER]: '铜残留',
};

export const DEFECT_TYPE_COLORS: Record<DefectType, [number, number, number]> = {
  [DefectType.NONE]: [0.5, 0.5, 0.5],
  [DefectType.PARTICLE]: [1.0, 0.2, 0.2],
  [DefectType.SCRATCH]: [1.0, 0.6, 0.0],
  [DefectType.RESIDUE]: [0.8, 0.0, 0.8],
  [DefectType.BRIDGE]: [0.0, 0.8, 1.0],
  [DefectType.OPEN]: [1.0, 1.0, 0.0],
  [DefectType.SHORT]: [1.0, 0.0, 0.6],
  [DefectType.MISSING_FEATURE]: [0.0, 1.0, 0.5],
  [DefectType.EXCESS_COPPER]: [0.8, 0.4, 0.0],
};

export interface RenderSettings {
  pointSize: number;
  blendMode: 'additive' | 'alpha' | 'opaque';
  visibleDefectTypes: Set<DefectType>;
  minReflectivity: number;
  maxReflectivity: number;
  colorByReflectivity: boolean;
}

export interface DefectReport {
  totalPoints: number;
  totalDefects: number;
  defectCounts: Record<DefectType, number>;
  generatedAt: string;
  bounds: PointCloudHeader['bounds'];
}

export interface OctreeNode {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  pointStart: number;
  pointCount: number;
  children: number[];
}
