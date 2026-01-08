export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface AccountData {
  id: string;
  username: string;
  category: string;
}

export interface Reel {
  id: string;
  code: string;
}

export interface ReelsData {
  reels: {
    node: {
      media: Reel;
    };
  }[];
}
