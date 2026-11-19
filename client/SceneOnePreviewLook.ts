// Both art directions are available only in the loopback development preview.
const query = import.meta.env.DEV && typeof window !== 'undefined' && location.hostname === '127.0.0.1'
  ? new URLSearchParams(location.search) : null;
export const sceneOnePolished = !!query
  && query.get('scene1Landscape') === '1' && query.get('scene1Kit') === '1'
  && query.get('scene1Look') !== 'checkpoint';

// Preserve the verified polish as a second comparison checkpoint.
export const sceneOneFinished = sceneOnePolished && query?.get('scene1Look') !== 'polish';
