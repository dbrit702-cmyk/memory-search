import * as MediaLibrary from 'expo-media-library';

export async function getAlbums(): Promise<MediaLibrary.Album[]> {
  const albums = await MediaLibrary.getAlbumsAsync({
    includeSmartAlbums: false,
  });
  console.log(
    'All albums found:',
    albums.map((a) => a.title)
  );
  return albums;
}

export async function findScreenshotsAlbum(): Promise<MediaLibrary.Album | undefined> {
  const albums = await getAlbums();
  const match = albums.find((a) => /screenshots/i.test(a.title));
  if (match) {
    console.log('Screenshots album found:', match.title);
    return match;
  }
  console.log('No screenshots album found by name');
  return undefined;
}

export async function getAssets(
  album: MediaLibrary.Album,
  cursor?: string
): Promise<{ assets: MediaLibrary.Asset[]; nextCursor?: string }> {
  const result = await MediaLibrary.getAssetsAsync({
    album,
    mediaType: 'photo',
    first: 200,
    after: cursor,
    sortBy: [[MediaLibrary.SortBy.creationTime, false]],
  });
  return {
    assets: result.assets,
    nextCursor: result.hasNextPage ? result.endCursor : undefined,
  };
}