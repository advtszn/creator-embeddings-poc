import { MemoriesAIUtils } from "./memories_ai.utils";

const memoriesAiUtils = new MemoriesAIUtils();

/*
 * Upload reels
 */

// const { reels }: ReelsData = JSON.parse(
//   fs.readFileSync("./data/arunairr_reels.json").toString(),
// );

// const uploadData = await memoriesAiUtils.uploadReels(
//   reels
//     .map((reel) => `https://instagram.com/p/${reel.node.media.code}`)
//     .slice(0, 5),
// );

// if (!uploadData.success) {
//   console.error(uploadData.error);
//   process.exit(0);
// }

// console.log(uploadData.data);

/*
 * Get task status
 */

// const statusData = await memoriesAiUtils.getTaskStatus(
//   "3a09ba02-1801-4206-8a0c-c5ce5d1c020e_9f08a68a587c1c0336c3fb6a31db73c8",
// );

// if (!statusData.success) {
//   console.error(statusData.error);
//   process.exit(0);
// }

// console.log(statusData.data);

/*
 * List videos
 */

// const listData = await memoriesAiUtils.listVideos();

// if (!listData.success) {
//   console.error(listData.error);
//   process.exit(0);
// }

// console.log(listData.data);

/*
 * Analyze reels
 */

const analysisData = await memoriesAiUtils.analyzeReels();

if (!analysisData.success) {
  console.error(analysisData.error);
  process.exit(0);
}

console.log(analysisData.data);
