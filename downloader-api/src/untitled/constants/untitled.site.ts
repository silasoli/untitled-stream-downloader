export const SITE_ORIGIN = 'https://untitled.stream';
export const PROJECT_PATH = '/library/project/';

/** The address that signs an audio, once decoded. It ends in the file's name. */
export const SIGNING_PATH =
  /^\/api\/storage\/buckets\/private-transcoded-audio\/objects\/[^/]+\/([^/]+\.mp3)\/signedUrl$/;

export const TRACK_ID_ATTRIBUTE = 'data-project-track-id';

export const SELECTORS = {
  projectName: 'h1',
  trackRow: `li[${TRACK_ID_ATTRIBUTE}]`,
  trackTitle: 'h3',
  trackButton: 'button',
};
