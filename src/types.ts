export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface ReelAnalysis {
  nicheSummary: string;
  styleSummary: string;
  targetAudienceSummary: string;
}

export interface AnalyzeReelStrategy {
  /**
   * Step 1: Get user account data from Instagram
   */
  getAccountInfo(username: string): Promise<Result<unknown>>;

  /**
   * Step 2: Get user's reels from Instagram
   */
  getAccountReels(username: string): Promise<Result<unknown>>;

  /**
   * Step 3: Get the first reel's detailed data
   */
  getReelData(reelCode: string): Promise<Result<unknown>>;

  /**
   * Step 4: Upload the reel video to the analysis platform
   */
  uploadVideo(videoUrl: string): Promise<Result<{ videoId: string }>>;

  /**
   * Step 5: Analyze the reel and return structured analysis
   */
  analyzeReel(videoId: string): Promise<Result<ReelAnalysis>>;

  /**
   * Run the full workflow for a given username
   * Stores outputs in data/{username}/ directory
   */
  run(username: string): Promise<Result<ReelAnalysis>>;
}
