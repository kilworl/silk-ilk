export type DefectSeverity = 'bajo' | 'medio' | 'alto';

export interface DefectPin {
  id: string;
  frameIndex: number;
  x: number;
  y: number;
  severity: DefectSeverity;
  note: string;
  createdByName: string;
  createdAt: string;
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

export const DEFECT_SEVERITY_LABEL: Record<DefectSeverity, string> = {
  bajo: 'Leve / estético',
  medio: 'Desgaste / revisar',
  alto: 'Crítico / daño',
};

export const DEFECT_SEVERITY_COLOR: Record<DefectSeverity, string> = {
  bajo: 'bg-amber-400 ring-amber-200 text-amber-950',
  medio: 'bg-orange-500 ring-orange-200 text-white',
  alto: 'bg-rose-600 ring-rose-200 text-white',
};
