import * as MediaLibrary from 'expo-media-library';
import { MediaAsset, SourceType } from './types';

// Finds the Screenshots album with case-insensitive matching
// Falls back to URI-based filtering if album not found by name
export async function findScreenshotsAlbum(): Promise<MediaLibrary.Album | null> {
  const albums = await MediaLibrary.getAlbumsAsync();

  // Log all albums for debugging on Samsung devices
  albums.forEach((a) => {
    console.log(`[screenshotSource] Album: "${a.title}" — ${a.assetCount} assets`);
  });

  // Case-insensitive match for "screenshot"
  const match = albums.find((a) =>
    a.title.toLowerCase().includes('screenshot')
  );

  if (match) {
    console.log(`[screenshotSource] Found album: "${match.title}"`);
    return match;
  }

  console.warn('[screenshotSource] No screenshot album found by name');
  return null;
}

export async function getScreenshotCount(): Promise<number> {
  const album = await findScreenshotsAlbum();
  if (!album) return 0;
  return album.assetCount;
}

// Paginated listing — never requests all assets at once
// Batch size: 200 per page
export async function listScreenshots(cursor?: string): Promise<{
  assets: MediaAsset[];
  nextCursor?: string;
}> {
  const album = await findScreenshotsAlbum();

  if (!album) {
    console.warn('[screenshotSource] No screenshot album — returning empty');
    return { assets: [] };
  }

  const result = await MediaLibrary.getAssetsAsync({
    album,
    first: 200,
    after: cursor,
    mediaType: MediaLibrary.MediaType.photo,
    sortBy: MediaLibrary.SortBy.creationTime,
  });

  console.log(
    `[screenshotSource] Page: ${result.assets.length} assets, hasNext: ${result.hasNextPage}`
  );

  const assets: MediaAsset[] = result.assets.map((a) => ({
    id: a.id,
    uri: a.uri,
    filename: a.filename,
    albumName: album.title,
    width: a.width,
    height: a.height,
    createdAt: a.creationTime,
    modifiedAt: a.modificationTime,
    sourceType: 'screenshot' as SourceType,
  }));

  return {
    assets,
    nextCursor: result.hasNextPage ? result.endCursor : undefined,
  };
}

// Resolves the best file:// URI for a given asset
// Must be called before passing to OCR — never use the raw asset URI directly
export async function resolveUri(asset: MediaAsset): Promise<string> {
  try {
    const info = await MediaLibrary.getAssetInfoAsync(asset.id);

    // Prefer localUri (file://) over uri (content://)
    const resolved = info.localUri ?? info.uri;

    console.log(
      `[screenshotSource] Resolved URI scheme: ${resolved.split(':')[0]}://`
    );

    return resolved;
  } catch (e) {
    console.warn('[screenshotSource] resolveUri failed, falling back to asset.uri', e);
    return asset.uri;
  }
}