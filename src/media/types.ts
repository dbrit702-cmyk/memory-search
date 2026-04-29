export type SourceType =
  | 'screenshot'
  | 'camera'
  | 'download'
  | 'whatsapp'
  | 'other';

export interface MediaAsset {
  id: string;
  uri: string;
  filename: string;
  createdAt: number;
  modifiedAt: number;
  width: number;
  height: number;
  sourceType: SourceType;
  albumName?: string;
}

export interface MediaSource {
  sourceType: SourceType;
  listAssets(cursor?: string): Promise<{
    assets: MediaAsset[];
    nextCursor?: string;
  }>;
  resolveUri(asset: MediaAsset): Promise<string>;
}