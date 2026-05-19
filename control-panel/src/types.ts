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

export const DEFECT_TYPE_INFO: Record<DefectType, { name: string; color: string }> = {
  [DefectType.NONE]: { name: '正常', color: '#808080' },
  [DefectType.PARTICLE]: { name: '颗粒污染', color: '#ff3333' },
  [DefectType.SCRATCH]: { name: '划痕', color: '#ff9900' },
  [DefectType.RESIDUE]: { name: '残留物', color: '#cc00cc' },
  [DefectType.BRIDGE]: { name: '桥接', color: '#00ccff' },
  [DefectType.OPEN]: { name: '开路', color: '#ffff00' },
  [DefectType.SHORT]: { name: '短路', color: '#ff0099' },
  [DefectType.MISSING_FEATURE]: { name: '图形缺失', color: '#00ff80' },
  [DefectType.EXCESS_COPPER]: { name: '铜残留', color: '#cc6600' },
};

export interface RenderSettings {
  pointSize: number;
  blendMode: 'additive' | 'alpha' | 'opaque';
  visibleDefectTypes: Set<DefectType>;
  minReflectivity: number;
  maxReflectivity: number;
  colorByReflectivity: boolean;
  clippingPlane: {
    enabled: boolean;
    normalX: number;
    normalY: number;
    normalZ: number;
    distance: number;
    showIsolines: boolean;
    isolineLevel: number;
  };
}

export interface PointCloudStats {
  totalPoints: number;
  totalDefects: number;
  defectCounts: Record<DefectType, number>;
  octreeNodes: number;
}

export interface DefectReport {
  totalPoints: number;
  totalDefects: number;
  defectCounts: Record<DefectType, number>;
  generatedAt: string;
}
