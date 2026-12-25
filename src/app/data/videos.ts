import type { TopicSlug } from './topics';

/**
 * YouTube video entries.
 * List pages render lightweight lazy-loaded thumbnails (never heavy embedded players).
 */
export interface VideoItem {
  /** YouTube video ID from the URL, e.g. "dQw4w9WgXcQ" from youtube.com/watch?v=dQw4w9WgXcQ */
  id: string;
  title: string;
  topic: TopicSlug;
  /** ISO date string (YYYY-MM-DD) */
  date: string;
  /** Optional duration label, e.g. "12:40" */
  duration?: string;
  /** Short one-line description */
  summary: string;
}

/**
 * Default is empty until the first episode is published.
 *
 * HOW TO ADD A VIDEO:
 * Uncomment the object below and replace `id` with your YouTube video ID.
 * The thumbnail URL is generated automatically via getYouTubeThumbnailUrl(video.id).
 *
 * {
 *   id: 'YOUR_YOUTUBE_VIDEO_ID',
 *   title: 'ASP.NET Core Web API Explained From Scratch',
 *   topic: 'csharp-dotnet',
 *   date: '2027-01-10',
 *   duration: '14:25',
 *   summary: 'A clean walkthrough of middleware, dependency injection, and minimal endpoints.',
 * },
 */
export const VIDEOS: VideoItem[] = [];

export function getYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}
