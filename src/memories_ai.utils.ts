import axios, { AxiosError, type AxiosInstance } from "axios";
import type { Result } from "./types";

interface UploadReelsOptions {
  uniqueId?: string;
  callbackUrl?: string;
  quality?: number;
}

interface ListVideosOptions {
  page?: number;
  size?: number;
  videoName?: string;
  videoNo?: string;
  status?: string;
  uniqueId?: string;
}

interface ChatResponse {
  code: string;
  msg: string;
  data: string;
  failed: boolean;
  success: boolean;
}

export interface ReelsAnalysis {
  response: unknown;
}

interface VideoEntry {
  video_no: string;
  video_name: string;
  status: string;
}

interface TaskVideoEntry {
  video_no: string;
  video_name: string;
  status: string;
  duration: string;
  create_time: string;
  video_url: string;
}

interface TaskStatusResponse {
  code: string;
  msg: string;
  data: {
    videos: TaskVideoEntry[];
  };
  failed: boolean;
  success: boolean;
}

interface ListVideosResponse {
  code: string;
  msg: string;
  data: {
    videos: VideoEntry[];
    total: number;
    page: number;
    size: number;
  };
  failed: boolean;
  success: boolean;
}

interface UploadReelsResponse {
  code: string;
  msg: string;
  data: {
    taskId: string;
  };
  failed: boolean;
  success: boolean;
}

export class MemoriesAIUtils {
  private readonly baseUrl = "https://api.memories.ai";
  private readonly api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: this.baseUrl,
      headers: { Authorization: process.env.MEMORIES_AI_API_KEY },
    });
  }

  async uploadReels(
    reelUrls: string[],
    options: UploadReelsOptions = {},
  ): Promise<Result<UploadReelsResponse>> {
    const { uniqueId = "default", callbackUrl, quality = 720 } = options;

    try {
      const response = await this.api.post<UploadReelsResponse>(
        "/serve/api/v1/scraper_url",
        {
          video_urls: reelUrls,
          unique_id: uniqueId,
          ...(callbackUrl && { callback_url: callbackUrl }),
          quality,
        },
      );

      if (response.data.failed) {
        return { success: false, error: response.data.msg };
      }

      return { success: true, data: response.data };
    } catch (error) {
      if (error instanceof AxiosError) {
        const message = error.response?.data?.msg ?? error.message;
        return { success: false, error: message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async getTaskStatus(
    taskId: string,
    uniqueId: string = "default"
  ): Promise<Result<TaskStatusResponse>> {
    try {
      const response = await this.api.get<TaskStatusResponse>(
        "/serve/api/v1/get_video_ids_by_task_id",
        {
          params: {
            task_id: taskId,
            unique_id: uniqueId,
          },
        }
      );

      if (response.data.failed) {
        return { success: false, error: response.data.msg };
      }

      return { success: true, data: response.data };
    } catch (error) {
      if (error instanceof AxiosError) {
        const message = error.response?.data?.msg ?? error.message;
        return { success: false, error: message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async listVideos(
    options: ListVideosOptions = {},
  ): Promise<Result<ListVideosResponse>> {
    const {
      page = 1,
      size = 20,
      videoName,
      videoNo,
      status,
      uniqueId = "default",
    } = options;

    try {
      const response = await this.api.post<ListVideosResponse>(
        "/serve/api/v1/list_videos",
        {
          page,
          size,
          unique_id: uniqueId,
          ...(videoName && { video_name: videoName }),
          ...(videoNo && { video_no: videoNo }),
          ...(status && { status }),
        },
      );

      if (response.data.failed) {
        return { success: false, error: response.data.msg };
      }

      return { success: true, data: response.data };
    } catch (error) {
      if (error instanceof AxiosError) {
        const message = error.response?.data?.msg ?? error.message;
        return { success: false, error: message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async analyzeReels(
    uniqueId: string = "default",
  ): Promise<Result<ReelsAnalysis>> {
    const listResult = await this.listVideos({ size: 5, uniqueId });

    if (!listResult.success) {
      return { success: false, error: listResult.error };
    }

    const videoNos = listResult.data.data.videos.map((v) => v.video_no);

    if (videoNos.length === 0) {
      return { success: false, error: "No videos found to analyze" };
    }

    const prompt = `Analyze these videos and provide a detailed profile of the creator. Respond ONLY with valid JSON matching this exact structure:
{
  "nicheSummary": "<A detailed paragraph describing the content niches and topics this creator focuses on. Include specific themes, subjects, and areas of expertise evident from their videos.>",
  "styleSummary": "<A detailed paragraph describing the creator's production style, editing techniques, presentation approach, tone, pacing, and visual aesthetics.>",
  "overallSummary": "<A comprehensive paragraph summarizing who this creator is, their unique value proposition, target audience, and what makes their content distinctive. This should be rich enough to enable semantic similarity matching with other creators.>"
}

Be descriptive and specific. The summaries should capture the essence of the creator's content in a way that enables meaningful comparison with other creators through vector embeddings.`;

    try {
      const response = await this.api.post<ChatResponse>("/serve/api/v1/chat", {
        video_nos: videoNos,
        prompt,
        unique_id: uniqueId,
      });

      if (response.data.failed) {
        return { success: false, error: response.data.msg };
      }

      return { success: true, data: { response: response.data } };
    } catch (error) {
      console.error(error);
      if (error instanceof AxiosError) {
        const message = error.response?.data?.msg ?? error.message;
        return { success: false, error: message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }
}
