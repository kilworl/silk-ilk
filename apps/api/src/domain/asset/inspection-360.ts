export const DEFECT_SEVERITIES = ['bajo', 'medio', 'alto'] as const;
export type DefectSeverity = (typeof DEFECT_SEVERITIES)[number];

export interface Inspection360Frame {
  objectKey: string;
  angleDeg: number;
}

export interface DefectPin {
  id: string;
  frameIndex: number;
  /** Coordenada horizontal normalizada 0..1 dentro de la imagen. */
  x: number;
  /** Coordenada vertical normalizada 0..1 dentro de la imagen. */
  y: number;
  severity: DefectSeverity;
  note: string;
  createdByName: string;
  createdAt: string;
}

export interface AssetInspection360 {
  assetId: string;
  frames: Inspection360Frame[];
  pins: DefectPin[];
  capturedById: string;
  capturedByName: string;
  capturedAt: Date;
  updatedAt: Date;
}

export interface Inspection360FrameView {
  key: string;
  url: string;
  angleDeg: number;
}

export interface AssetInspection360View {
  assetId: string;
  frames: Inspection360FrameView[];
  pins: DefectPin[];
  capturedByName: string;
  capturedAt: string;
  updatedAt: string;
}
