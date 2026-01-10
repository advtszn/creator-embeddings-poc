import { TwelveLabs } from "twelvelabs-js";
import type { ReelAnalysis, Result } from "../types";

interface IndexInfo {
  id?: string;
  name?: string;
}

interface VideoInfo {
  id?: string;
}

interface TaskInfo {
  indexId?: string;
  videoId: string;
  status?: string;
}

export class TwelvelabsUtils {
  private readonly client: TwelveLabs;

  constructor() {
    const apiKey = process.env.TWELVELABS_API_KEY;
    if (!apiKey) {
      throw new Error("TWELVELABS_API_KEY environment variable is required");
    }
    this.client = new TwelveLabs({ apiKey });
  }

  async createIndex(indexName: string): Promise<Result<IndexInfo>> {
    try {
      const index = await this.client.indexes.create({
        indexName,
        models: [
          {
            modelName: "marengo3.0",
            modelOptions: ["visual", "audio"],
          },
          {
            modelName: "pegasus1.2",
            modelOptions: ["visual", "audio"],
          },
        ],
      });

      return {
        success: true,
        data: { id: index.id as string },
      };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async listIndexes(): Promise<Result<IndexInfo[]>> {
    try {
      const indexes = await this.client.indexes.list();
      const indexList = indexes.data.map((idx) => ({
        id: idx.id,
        name: idx.indexName,
      }));
      return { success: true, data: indexList };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async uploadVideoFromUrl(
    indexId: string,
    videoUrl: string,
  ): Promise<Result<TaskInfo>> {
    try {
      const task = await this.client.tasks.create({
        indexId,
        videoUrl,
      });

      const completedTask = await this.client.tasks.waitForDone(task.id!, {
        sleepInterval: 5,
        callback: (t) => console.log(`Upload status: ${t.status}`),
      });

      return {
        success: true,
        data: {
          indexId: completedTask.indexId,
          videoId: completedTask.videoId || "",
          status: completedTask.status,
        },
      };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async uploadReels(
    indexId: string,
    videoUrls: string[],
  ): Promise<Result<TaskInfo[]>> {
    try {
      const tasks: TaskInfo[] = [];

      for (const url of videoUrls) {
        const result = await this.uploadVideoFromUrl(indexId, url);
        if (!result.success) {
          console.error(`Failed to upload ${url}: ${result.error}`);
          continue;
        }
        tasks.push(result.data);
      }

      if (tasks.length === 0) {
        return {
          success: false,
          error: "No videos were uploaded successfully",
        };
      }

      return { success: true, data: tasks };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async listVideos(indexId: string): Promise<Result<VideoInfo[]>> {
    try {
      const videos = await this.client.indexes.videos.list(indexId);
      const videoList = videos.data.map((v) => ({
        id: v.id,
      }));
      return { success: true, data: videoList };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }

  async analyzeReel(videoId: string): Promise<Result<ReelAnalysis>> {
    try {
      const prompt = `Analyze this video and provide a detailed profile of the creator.

Provide:
1. nicheSummary: A detailed paragraph describing the content niches and topics this creator focuses on. Include specific themes, subjects, and areas of expertise evident from their videos.
2. styleSummary: A detailed paragraph describing the creator's production style, editing techniques, presentation approach, tone, pacing, and visual aesthetics.
3. targetAudienceSummary: A detailed paragraph describing the type of audience that would watch this creator's content. Include demographics, interests, motivations, pain points, and psychographics of the ideal viewer.

Be descriptive and specific. The summaries should capture the essence of the creator's content in a way that enables meaningful comparison with other creators through vector embeddings.`;

      const response = await this.client.analyze({
        videoId,
        prompt,
        responseFormat: {
          type: "json_schema",
          jsonSchema: {
            type: "object",
            required: ["nicheSummary", "styleSummary", "targetAudienceSummary"],
            properties: {
              nicheSummary: {
                type: "string",
                description:
                  "A detailed paragraph describing the content niches and topics this creator focuses on",
              },
              styleSummary: {
                type: "string",
                description:
                  "A detailed paragraph describing the creator's production style and visual aesthetics",
              },
              targetAudienceSummary: {
                type: "string",
                description:
                  "A detailed paragraph describing the type of audience that would watch this content",
              },
            },
          },
        },
      });

      const analysis = JSON.parse(response.data || "{}") as ReelAnalysis;
      return { success: true, data: analysis };
    } catch (error) {
      if (error instanceof Error) {
        return { success: false, error: error.message };
      }
      return { success: false, error: "Unknown error occurred" };
    }
  }
}
