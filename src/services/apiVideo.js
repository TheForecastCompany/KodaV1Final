/**
 * api.video Service
 * Handles video upload, management, and player integration
 */

const API_VIDEO_API_KEY = 'Yc1kn7evsSHdPaGrWJZ35HSIJHUlVesVqmlbQiILOCA';

/**
 * Initialize api.video client (for server-side operations)
 * Note: For client-side, we use the React player component directly
 */
export function getApiVideoClient() {
  // This would be used on the server-side for uploads
  // For now, we'll handle uploads through a server endpoint
  return {
    apiKey: API_VIDEO_API_KEY,
  };
}

/**
 * Get video player URL from api.video video ID
 * @param {string} videoId - api.video video ID
 * @returns {string} Player URL
 */
export function getVideoPlayerUrl(videoId) {
  if (!videoId) return null;
  return `https://embed.api.video/vod/${videoId}`;
}

/**
 * Get video thumbnail URL from api.video video ID
 * @param {string} videoId - api.video video ID
 * @returns {string} Thumbnail URL
 */
export function getVideoThumbnailUrl(videoId) {
  if (!videoId) return null;
  return `https://vod.api.video/vod/${videoId}/thumbnail.jpg`;
}

/**
 * Get video HLS/DASH streaming URL
 * @param {string} videoId - api.video video ID
 * @returns {object} Streaming URLs
 */
export function getVideoStreamingUrls(videoId) {
  if (!videoId) return null;
  return {
    hls: `https://vod.api.video/vod/${videoId}/hls/manifest.m3u8`,
    mp4: `https://vod.api.video/vod/${videoId}/mp4/source.mp4`,
  };
}

/**
 * Check if a video URL is from api.video
 * @param {string} url - Video URL
 * @returns {boolean}
 */
export function isApiVideoUrl(url) {
  if (!url) return false;
  return url.includes('api.video') || url.startsWith('vi');
}

/**
 * Extract api.video video ID from URL or ID string
 * @param {string} urlOrId - Video URL or ID
 * @returns {string|null} Video ID
 */
export function extractVideoId(urlOrId) {
  if (!urlOrId) return null;
  
  // If it's already just an ID (starts with 'vi')
  if (urlOrId.startsWith('vi')) {
    return urlOrId;
  }
  
  // Extract from URL patterns
  const patterns = [
    /\/vod\/(vi[a-zA-Z0-9]+)/,
    /videoId[=:](\w+)/,
    /vi([a-zA-Z0-9]+)/,
  ];
  
  for (const pattern of patterns) {
    const match = urlOrId.match(pattern);
    if (match) {
      return match[1] || match[0];
    }
  }
  
  return null;
}

const apiVideoService = {
  getApiVideoClient,
  getVideoPlayerUrl,
  getVideoThumbnailUrl,
  getVideoStreamingUrls,
  isApiVideoUrl,
  extractVideoId,
  API_KEY: API_VIDEO_API_KEY,
};

export default apiVideoService;



