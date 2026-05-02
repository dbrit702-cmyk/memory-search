export type SourceType = 'screenshot' | 'camera' | 'download' | 'whatsapp' | 'other';

export interface MediaAsset {
  id: string;
  uri: string;
  filename: string | null;
  albumName: string | null;
  width: number;
  height: number;
  createdAt: number;
  modifiedAt: number;
  sourceType: SourceType;
}