# api.video Integration Implementation

This document describes the api.video integration for the video feed feature.

## Overview

The video feed now uses api.video for professional video streaming. The integration supports:
- High-quality video streaming via api.video
- Fallback to existing video URLs for backward compatibility
- Automatic video ID extraction and detection
- Full-screen vertical video feed (TikTok-style)

## API Key

The api.video API key is configured in:
- `src/services/apiVideo.js` - Client-side service
- Server-side endpoints (when implemented)

**API Key:** `Yc1kn7evsSHdPaGrWJZ35HSIJHUlVesVqmlbQiILOCA`

## Database Schema

The `videos` table has been extended with the following fields:

```sql
- api_video_id (TEXT) - Stores the api.video video ID
- thumbnail_url (TEXT) - URL to video thumbnail
- duration (INTEGER) - Video duration in seconds
- view_count (INTEGER) - Number of views (default: 0)
- metadata (JSONB) - Additional video metadata
```

**Migration File:** `ADD_API_VIDEO_FIELDS.sql`

## Components

### 1. VideoFeed Component (`src/components/VideoFeed/VideoFeed.jsx`)

The main video feed component that displays all videos in a vertical scrollable feed.

**Features:**
- Fetches videos from database (including api.video IDs)
- Automatically detects api.video videos vs regular video URLs
- Uses `@api.video/react-player` for api.video videos
- Falls back to HTML5 video for regular URLs
- Auto-plays current video, pauses others on scroll
- Full-screen vertical feed (TikTok-style)

**Video Detection:**
- Checks for `api_video_id` field in database
- Extracts video ID from URLs using `extractVideoId()` utility
- Detects api.video URLs using `isApiVideoUrl()` utility

### 2. api.video Service (`src/services/apiVideo.js`)

Utility service for api.video operations.

**Functions:**
- `extractVideoId(urlOrId)` - Extracts api.video ID from URL or ID string
- `isApiVideoUrl(url)` - Checks if URL is from api.video
- `getVideoPlayerUrl(videoId)` - Gets player embed URL
- `getVideoThumbnailUrl(videoId)` - Gets thumbnail URL
- `getVideoStreamingUrls(videoId)` - Gets HLS/MP4 streaming URLs

## Video Upload Flow

### Current Implementation

Videos are currently uploaded via Supabase Storage (see `MusicianProfile.jsx`). To migrate to api.video:

1. **Server-Side Upload Endpoint** (to be implemented):
   - Accept video file uploads
   - Upload to api.video using `@api.video/nodejs-client`
   - Store api.video video ID in database
   - Return video metadata

2. **Client-Side Upload Component**:
   - Select video file
   - Upload to server endpoint
   - Receive api.video video ID
   - Store in database with `api_video_id` field

### Example Server Endpoint (Node.js)

```javascript
const ApiVideo = require('@api.video/nodejs-client');
const apiVideoClient = new ApiVideo({ apiKey: 'Yc1kn7evsSHdPaGrWJZ35HSIJHUlVesVqmlbQiILOCA' });

app.post('/api/videos/upload', async (req, res) => {
  try {
    const { title, description, musicianId } = req.body;
    const videoFile = req.files.video;

    // Upload to api.video
    const video = await apiVideoClient.videos.create({
      title,
      description,
    });

    // Upload video file
    await apiVideoClient.videos.upload(video.videoId, videoFile.data);

    // Store in database
    const { data, error } = await supabase
      .from('videos')
      .insert({
        musician_id: musicianId,
        title,
        api_video_id: video.videoId,
        thumbnail_url: video.assets?.thumbnail,
        duration: video.duration,
        metadata: {
          status: video.status,
          publishedAt: video.publishedAt,
        },
      });

    res.json({ success: true, videoId: video.videoId, data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

## Video Feed Display

The video feed displays all videos from the database in chronological order (newest first).

**Query:**
```sql
SELECT id, title, src, url, api_video_id, thumbnail_url, duration, view_count, musician_id, created_at
FROM videos
WHERE is_deleted = false
ORDER BY created_at DESC
LIMIT 50
```

**Rendering:**
- Videos with `api_video_id` → Use `ApiVideoPlayer` component
- Videos with regular `url`/`src` → Use HTML5 `<video>` element
- Videos without source → Show placeholder

## Styling

The video feed uses a full-screen vertical scroll design:
- Each video takes 100vh (full viewport height)
- Scroll snap for smooth video-to-video transitions
- Auto-play current video, pause others
- Dark theme with accent colors

**CSS File:** `src/components/VideoFeed/VideoFeed.css`

## Future Enhancements

1. **Video Upload via api.video**
   - Server-side upload endpoint
   - Progress tracking
   - Automatic thumbnail generation

2. **Video Analytics**
   - Track views per video
   - Engagement metrics
   - Popular videos section

3. **Video Interactions**
   - Like/favorite videos
   - Comments
   - Share functionality

4. **Video Metadata**
   - Duration display
   - Upload date
   - Musician profile link

5. **Performance Optimization**
   - Lazy loading
   - Video preloading
   - Caching strategies

## Testing

To test the integration:

1. **Run Database Migration:**
   ```sql
   \i ADD_API_VIDEO_FIELDS.sql
   ```

2. **Add Test Video with api.video ID:**
   ```sql
   INSERT INTO videos (musician_id, title, api_video_id)
   VALUES ('user-id', 'Test Video', 'vi5fv44Hol1jFrCovyktAJS9');
   ```

3. **View Video Feed:**
   - Navigate to `/videofeed` route
   - Should see video playing via api.video player

## Dependencies

- `@api.video/react-player` - React component for api.video player
- `@api.video/nodejs-client` - Server-side SDK for uploads (when implemented)

## Resources

- [api.video Documentation](https://docs.api.video/)
- [React Player SDK](https://docs.api.video/sdks/player/apivideo-react-player)
- [Node.js Client SDK](https://docs.api.video/sdks/api-clients/apivideo-nodejs-client)



