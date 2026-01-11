import { sleep } from "bun";
import { mkdir } from "node:fs/promises";

async function loadApiKeys(): Promise<string[]> {
  const content = await Bun.file("./api_keys.local.md").text();
  return content
    .split("\n")
    .map((line) => line.replace(/^-\s*/, "").split(" ")[0].trim())
    .filter((key) => key.length > 0);
}

async function loadCreators(): Promise<string[]> {
  const content = await Bun.file("./CREATORS.md").text();
  return content
    .split("\n")
    .filter((line) => line.startsWith("- [ ]"))
    .map((line) => line.replace("- [ ] ", "").trim())
    .filter((name) => name.length > 0);
}

const RATE_LIMIT = 20;
const BASE_URL = "https://instagram-scraper-stable-api.p.rapidapi.com";

interface KeyManager {
  keys: string[];
  currentIndex: number;
  requestCount: number;
}

function getCurrentKey(km: KeyManager): string {
  return km.keys[km.currentIndex];
}

function rotateKey(km: KeyManager): boolean {
  km.currentIndex++;
  km.requestCount = 0;
  if (km.currentIndex >= km.keys.length) {
    console.log("\n[ERROR] All API keys exhausted!");
    return false;
  }
  console.log(`\n[KEY ROTATION] Switching to key ${km.currentIndex + 1}/${km.keys.length}`);
  return true;
}

async function makeRequest(
  km: KeyManager,
  url: string,
  method: "GET" | "POST",
  body?: URLSearchParams
): Promise<{ success: boolean; data?: any; error?: string; rateLimited?: boolean }> {
  if (km.requestCount >= RATE_LIMIT) {
    if (!rotateKey(km)) {
      return { success: false, error: "All API keys exhausted" };
    }
  }

  const headers: Record<string, string> = {
    "x-rapidapi-host": "instagram-scraper-stable-api.p.rapidapi.com",
    "x-rapidapi-key": getCurrentKey(km),
  };

  if (method === "POST") {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: method === "POST" ? body : undefined,
    });

    km.requestCount++;

    if (response.status === 429) {
      console.log(`[RATE LIMITED] Key ${km.currentIndex + 1} hit rate limit`);
      if (!rotateKey(km)) {
        return { success: false, error: "All API keys exhausted", rateLimited: true };
      }
      // Retry with new key
      return makeRequest(km, url, method, body);
    }

    if (!response.ok) {
      return { success: false, error: `Request failed: ${response.status}` };
    }

    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

async function getAccountInfo(km: KeyManager, username: string) {
  const body = new URLSearchParams({ username_or_url: username });
  return makeRequest(km, `${BASE_URL}/ig_get_fb_profile_v3.php`, "POST", body);
}

async function getAccountReels(km: KeyManager, username: string) {
  const body = new URLSearchParams({ username_or_url: username });
  return makeRequest(km, `${BASE_URL}/get_ig_user_reels.php`, "POST", body);
}

async function getReelData(km: KeyManager, reelCode: string) {
  const encodedUrl = encodeURIComponent(reelCode);
  return makeRequest(
    km,
    `${BASE_URL}/get_media_data.php?reel_post_code_or_url=${encodedUrl}&type=reel`,
    "GET"
  );
}

async function fetchCreatorData(km: KeyManager, username: string): Promise<boolean> {
  console.log(`\n${"=".repeat(50)}`);
  console.log(`Processing: @${username}`);
  console.log(`Key: ${km.currentIndex + 1}/${km.keys.length} | Requests used: ${km.requestCount}/${RATE_LIMIT}`);
  console.log("=".repeat(50));

  // 1. Get account info
  console.log("[1/3] Fetching account info...");
  const accountResult = await getAccountInfo(km, username);

  if (!accountResult.success) {
    console.log(`[FAILED] Account info: ${accountResult.error}`);
    return false;
  }
  console.log(`[OK] ${accountResult.data.full_name} - ${accountResult.data.follower_count?.toLocaleString()} followers`);

  await sleep(1500);

  // 2. Get reels list
  console.log("[2/3] Fetching reels list...");
  const reelsResult = await getAccountReels(km, username);

  if (!reelsResult.success) {
    console.log(`[FAILED] Reels list: ${reelsResult.error}`);
    return false;
  }

  const reelCodes = reelsResult.data.reels?.slice(0, 5).map((r: any) => r.node?.media?.code).filter(Boolean) || [];
  console.log(`[OK] Found ${reelsResult.data.reels?.length || 0} reels, fetching top ${reelCodes.length}`);

  await sleep(1500);

  // 3. Get reel details
  console.log("[3/3] Fetching reel details...");
  const reelsData = [];

  for (const code of reelCodes) {
    await sleep(1500);
    const reelResult = await getReelData(km, code);

    if (!reelResult.success) {
      console.log(`  [WARN] Reel ${code}: ${reelResult.error}`);
      continue;
    }

    console.log(`  [OK] Reel ${code}`);
    reelsData.push(reelResult.data);
  }

  // Save results
  const dataDir = `./data/${username}`;
  await mkdir(dataDir, { recursive: true });

  await Bun.write(`${dataDir}/account.json`, JSON.stringify(accountResult.data, null, 2));
  await Bun.write(`${dataDir}/reels.json`, JSON.stringify(reelsResult.data, null, 2));
  await Bun.write(`${dataDir}/reels_data.json`, JSON.stringify(reelsData, null, 2));

  console.log(`[SAVED] ${dataDir}/`);
  return true;
}

async function updateCreatorsFile(username: string) {
  const file = Bun.file("./creators.local.md");
  const content = await file.text();
  const updated = content.replace(`- [ ] ${username}`, `- [x] ${username}`);
  await Bun.write("./creators.local.md", updated);
}

async function main() {
  const apiKeys = await loadApiKeys();
  const creators = await loadCreators();

  if (apiKeys.length === 0) {
    console.error("No API keys found in api_keys.local.md");
    process.exit(1);
  }

  if (creators.length === 0) {
    console.log("No unchecked creators found in creators.local.md");
    process.exit(0);
  }

  const km: KeyManager = {
    keys: apiKeys,
    currentIndex: 0,
    requestCount: 0,
  };

  console.log("=== BATCH CREATOR DATA FETCHER ===");
  console.log(`Creators to process: ${creators.length}`);
  console.log(`API keys available: ${apiKeys.length}`);
  console.log(`Rate limit per key: ${RATE_LIMIT}`);
  console.log(`Total requests needed: ~${creators.length * 7}`);
  console.log("");

  const results: { username: string; success: boolean }[] = [];

  for (const username of creators) {
    const success = await fetchCreatorData(km, username);
    results.push({ username, success });

    if (success) {
      await updateCreatorsFile(username);
    }

    // Small delay between creators
    await sleep(2000);
  }

  // Summary
  console.log("\n" + "=".repeat(50));
  console.log("SUMMARY");
  console.log("=".repeat(50));

  const successful = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);

  console.log(`\nSuccessful: ${successful.length}/${creators.length}`);
  successful.forEach((r) => console.log(`  [OK] ${r.username}`));

  if (failed.length > 0) {
    console.log(`\nFailed: ${failed.length}/${creators.length}`);
    failed.forEach((r) => console.log(`  [FAILED] ${r.username}`));
  }

  console.log(`\nTotal API requests made: ${km.currentIndex * RATE_LIMIT + km.requestCount}`);
  console.log(`Keys used: ${km.currentIndex + 1}/${apiKeys.length}`);
}

main();
