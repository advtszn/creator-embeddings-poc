import type { AnalyzeReelStrategy, ReelAnalysis, Result } from "../types";
import {
  InstagramScraperUtils,
  type AccountInfo,
  type ReelData,
  type ReelsResponse,
} from "./instagram_scraper.utils";
import { TwelvelabsUtils } from "./twelvelabs.utils";

const DATA_DIR = "./data";

export class TwelveLabsAnalyzeReelStrategy implements AnalyzeReelStrategy {
  private readonly instagram: InstagramScraperUtils;
  private readonly twelveLabs: TwelvelabsUtils;
  private indexId: string | null = null;

  constructor() {
    this.instagram = new InstagramScraperUtils();
    this.twelveLabs = new TwelvelabsUtils();
  }

  private async ensureIndex(): Promise<Result<string>> {
    if (this.indexId) {
      return { success: true, data: this.indexId };
    }

    const indexesResult = await this.twelveLabs.listIndexes();
    if (indexesResult.success && indexesResult.data.length > 0) {
      this.indexId = indexesResult.data[0]!.id!;
      return { success: true, data: this.indexId };
    }

    const createResult = await this.twelveLabs.createIndex("creator-analysis");
    if (!createResult.success) {
      return { success: false, error: createResult.error };
    }

    this.indexId = createResult.data.id!;
    return { success: true, data: this.indexId };
  }

  private async saveToFile(
    username: string,
    filename: string,
    data: unknown,
  ): Promise<void> {
    const dir = `${DATA_DIR}/${username}`;
    await Bun.write(`${dir}/${filename}`, JSON.stringify(data, null, 2));
  }

  private async ensureDir(username: string): Promise<void> {
    const dir = `${DATA_DIR}/${username}`;
    const file = Bun.file(dir);
    if (!(await file.exists())) {
      await Bun.$`mkdir -p ${dir}`;
    }
  }

  async getAccountInfo(username: string): Promise<Result<AccountInfo>> {
    return this.instagram.getAccountInfo(username);
  }

  async getAccountReels(username: string): Promise<Result<ReelsResponse>> {
    return this.instagram.getAccountReels(username);
  }

  async getReelData(reelCode: string): Promise<Result<ReelData>> {
    return this.instagram.getReelData(reelCode);
  }

  async uploadVideo(videoUrl: string): Promise<Result<{ videoId: string }>> {
    const indexResult = await this.ensureIndex();
    if (!indexResult.success) {
      return { success: false, error: indexResult.error };
    }

    const uploadResult = await this.twelveLabs.uploadVideoFromUrl(
      indexResult.data,
      videoUrl,
    );

    if (!uploadResult.success) {
      return { success: false, error: uploadResult.error };
    }

    return { success: true, data: { videoId: uploadResult.data.videoId } };
  }

  async analyzeReel(videoId: string): Promise<Result<ReelAnalysis>> {
    return this.twelveLabs.analyzeReel(videoId);
  }

  async run(username: string): Promise<Result<ReelAnalysis>> {
    await this.ensureDir(username);

    // Step 1: Get account info
    console.log(`[1/5] Fetching account info for @${username}...`);
    const accountResult = await this.getAccountInfo(username);
    if (!accountResult.success) {
      return {
        success: false,
        error: `Failed to get account info: ${accountResult.error}`,
      };
    }
    await this.saveToFile(username, "account_data_v2.json", accountResult.data);
    console.log(`  Saved account data`);

    // Step 2: Get reels
    console.log(`[2/5] Fetching reels for @${username}...`);
    const reelsResult = await this.getAccountReels(username);
    if (!reelsResult.success) {
      return {
        success: false,
        error: `Failed to get reels: ${reelsResult.error}`,
      };
    }
    await this.saveToFile(username, "reels.json", reelsResult.data);
    console.log(`  Saved reels data`);

    // Extract first reel code
    const reelsData = reelsResult.data;
    const firstReel = reelsData.reels[0]?.node.media.code;
    if (!firstReel) {
      return { success: false, error: "No reels found for this account" };
    }
    const reelCode = firstReel;
    console.log(`  First reel code: ${reelCode}`);

    // Step 3: Get reel data
    console.log(`[3/5] Fetching reel data for ${reelCode}...`);
    const reelDataResult = await this.getReelData(reelCode);
    if (!reelDataResult.success) {
      return {
        success: false,
        error: `Failed to get reel data: ${reelDataResult.error}`,
      };
    }
    await this.saveToFile(
      username,
      `${reelCode}_reel.json`,
      reelDataResult.data,
    );
    console.log(`  Saved reel data`);

    // Extract video URL
    const reelData = reelDataResult.data;
    const videoUrl = reelData.video_url;
    if (!videoUrl) {
      return { success: false, error: "No video URL found in reel data" };
    }

    // Step 4: Upload video to Twelve Labs
    console.log(`[4/5] Uploading video to Twelve Labs...`);
    const uploadResult = await this.uploadVideo(videoUrl);
    if (!uploadResult.success) {
      return {
        success: false,
        error: `Failed to upload video: ${uploadResult.error}`,
      };
    }
    const { videoId } = uploadResult.data;
    console.log(`  Video uploaded with ID: ${videoId}`);

    // Step 5: Analyze reel
    console.log(`[5/5] Analyzing reel...`);
    const analysisResult = await this.analyzeReel(videoId);
    if (!analysisResult.success) {
      return {
        success: false,
        error: `Failed to analyze reel: ${analysisResult.error}`,
      };
    }
    await this.saveToFile(
      username,
      `${reelCode}_reel_analysis.json`,
      analysisResult.data,
    );
    console.log(`  Saved analysis data`);

    return { success: true, data: analysisResult.data };
  }
}
