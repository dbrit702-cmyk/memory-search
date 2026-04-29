import ExpoFileSystem, { Paths, File } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { findScreenshotsAlbum, getAssets } from './mediaLibrary';
import { MediaAsset, MediaSource, SourceType } from './types';

function toMediaAsset(asset: MediaLibrary.Asset): MediaAsset {
  return {
    id: asset.id,
    uri: asset.uri,
    filename: asset.filename,
    createdAt: asset.creationTime,
    modifiedAt: asset.modificationTime,
    width: asset.width,
    height: asset.height,
    sourceType: 'screenshot',
    albumName: 'Screenshots',
  };
}

export const screenshotSource: MediaSource = {
  sourceType: 'screenshot' as SourceType,

  async listAssets(cursor?: string) {
    const album = await findScreenshotsAlbum();
    if (!album) {
      return { assets: [] };
    }
    const { assets, nextCursor } = await getAssets(album, cursor);
    return {
      assets: assets.map(toMediaAsset),
      nextCursor,
    };
  },

  async resolveUri(asset: MediaAsset): Promise<string> {
    const uri = asset.uri;
    if (uri.startsWith('file://')) {
      return uri;
    }
    const filename = uri.split('/').pop() ?? `asset_${asset.id}`;
    const dest = new File(Paths.cache, filename);
    await ExpoFileSystem.downloadAsync(uri, dest.uri);
    return dest.uri;
  },
};