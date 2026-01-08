import type { Result } from "../types";

export interface AccountInfo {
  id: string;
  username: string;
  full_name: string;
  biography: string;
  follower_count: number;
  following_count: number;
  media_count: number;
  is_verified: boolean;
  profile_pic_url: string;
  category: string;
}

export interface ReelItem {
  id: string;
  code: string;
  taken_at: number;
  video_url: string;
  thumbnail_url: string;
  caption: string;
  like_count: number;
  comment_count: number;
  play_count: number;
}

export interface ReelsResponse {
  reels: { node: { media: { id: string; code: string } } }[];
}

export interface ReelData {
  id: string;
  code: string;
  video_url: string;
  thumbnail_url: string;
  caption: string;
  like_count: number;
  comment_count: number;
  play_count: number;
  duration: number;
  taken_at: number;
}

export class InstagramScraperUtils {
  private readonly baseUrl =
    "https://instagram-scraper-stable-api.p.rapidapi.com";
  private readonly apiKey: string;

  constructor() {
    const apiKey = process.env.RAPIDAPI_KEY;
    if (!apiKey) {
      throw new Error("RAPIDAPI_KEY environment variable is required");
    }
    this.apiKey = apiKey;
  }

  private getHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/x-www-form-urlencoded",
      "x-rapidapi-host": "instagram-scraper-stable-api.p.rapidapi.com",
      "x-rapidapi-key": this.apiKey,
    };
  }

  async getAccountInfo(username: string): Promise<Result<AccountInfo>> {
    try {
      const body = new URLSearchParams({ username_or_url: username });

      const response = await fetch(`${this.baseUrl}/ig_get_fb_profile_v3.php`, {
        method: "POST",
        headers: this.getHeaders(),
        body,
      });

      if (!response.ok) {
        return { success: false, error: `Request failed: ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data: data as AccountInfo };
    } catch (error) {
      console.error(error);
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async getAccountReels(username: string): Promise<Result<ReelsResponse>> {
    try {
      const body = new URLSearchParams({ username_or_url: username });

      const response = await fetch(`${this.baseUrl}/get_ig_user_reels.php`, {
        method: "POST",
        headers: this.getHeaders(),
        body,
      });

      if (!response.ok) {
        return { success: false, error: `Request failed: ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data: data as ReelsResponse };
    } catch (error) {
      console.error(error);
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async getReelData(reelCodeOrUrl: string): Promise<Result<ReelData>> {
    try {
      const encodedUrl = encodeURIComponent(reelCodeOrUrl);
      const url = `${this.baseUrl}/get_media_data.php?reel_post_code_or_url=${encodedUrl}&type=reel`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "x-rapidapi-key": this.apiKey,
          "x-rapidapi-host": "instagram-scraper-stable-api.p.rapidapi.com",
        },
      });

      if (!response.ok) {
        return { success: false, error: `Request failed: ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data: data as ReelData };
    } catch (error) {
      console.error(error);
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }
}
