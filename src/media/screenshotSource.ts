import ExpoFileSystem, { Paths, File } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { findScreenshotsAlbum, getAssets } from './mediaLibrary';
import { MediaAsset, MediaSource, SourceType } from './types';
import { logger } from '../utils/logger';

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
    try {
      const album = await findScreenshotsAlbum();
      if (!album) {
        logger.warn('screenshotSource: No screenshots album found');
        return { assets: [] };
      }
      const { assets, nextCursor } = await getAssets(album, cursor);
      if (assets.length === 0 && !cursor) {
        logger.warn('screenshotSource: Screenshots album is empty');
      }
      return {
        assets: assets.map(toMediaAsset),
        nextCursor,
      };
    } catch (e: any) {
      logger.error('screenshotSource.listAssets error:', e.message);
      return { assets: [] };
    }
  },

  async resolveUri(asset: MediaAsset): Promise<string> {
    const uri = asset.uri;
    try {
      if (uri.startsWith('file://')) {
        return uri;
      }
      const filename = uri.split('/').pop() ?? 'asset_' + asset.id;
      const dest = new File(Paths.cache, filename);
      await ExpoFileSystem.downloadAsync(uri, dest.uri);
      logger.log('resolveUri: copied to cache:', dest.uri);
      return dest.uri;
    } catch (e: any) {
      logger.error('resolveUri error for', uri, ':', e.message);
      throw new Error('Failed to resolve URI for asset ' + asset.id + ': ' + e.message);
    }
  },
};