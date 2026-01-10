import { mkdir } from "node:fs/promises";
import { sleep } from "bun";
import { InstagramScraperUtils } from "./utils/instagram_scraper.utils";

async function prompt(message: string): Promise<string> {
	process.stdout.write(message);
	for await (const line of console) {
		return line.trim();
	}
	return "";
}

async function main() {
	console.log("=== Creator Data Fetcher ===\n");

	const username = await prompt("Enter Instagram username: ");

	if (!username) {
		console.error("Username is required");
		process.exit(1);
	}

	console.log(`\nFetching data for @${username}...\n`);

	const scraper = new InstagramScraperUtils();

	// 1. Get account info (1 API call)
	console.log("[1/3] Fetching account info...");
	const accountResult = await scraper.getAccountInfo(username);

	if (!accountResult.success) {
		console.error(`Failed to get account info: ${accountResult.error}`);
		process.exit(1);
	}

	console.log(
		`Account: ${accountResult.data.full_name} (@${accountResult.data.username})`,
	);
	console.log(
		`Followers: ${accountResult.data.follower_count.toLocaleString()}`,
	);

	// 2. Get account reels list (1 API call)
	console.log("\n[2/3] Fetching reels list...");
	await sleep(2000); // Small delay between requests

	const reelsResult = await scraper.getAccountReels(username);

	if (!reelsResult.success) {
		console.error(`Failed to get reels: ${reelsResult.error}`);
		process.exit(1);
	}

	const reelCodes = reelsResult.data.reels
		.map((reel) => reel.node.media.code)
		.slice(0, 5);

	console.log(
		`Found ${reelsResult.data.reels.length} reels, fetching top 5...`,
	);

	// 3. Get data for top 5 reels (5 API calls)
	console.log("\n[3/3] Fetching reel details...");
	const reelsData = [];

	for (const code of reelCodes) {
		await sleep(2000); // Delay between requests
		const reelResult = await scraper.getReelData(code);

		if (!reelResult.success) {
			console.log(
				`[WARN] Failed to get data for reel ${code}: ${reelResult.error}`,
			);
			continue;
		}

		console.log(`  - Fetched reel ${code}`);
		reelsData.push(reelResult.data);
	}

	// Save results
	const dataDir = `./data/${username}`;
	await mkdir(dataDir, { recursive: true });

	await Bun.write(
		`${dataDir}/account_data_v2.json`,
		JSON.stringify(accountResult.data, null, 2),
	);

	await Bun.write(
		`${dataDir}/reels.json`,
		JSON.stringify(reelsResult.data, null, 2),
	);

	await Bun.write(
		`${dataDir}/reels_data.json`,
		JSON.stringify(reelsData, null, 2),
	);

	console.log(`\n=== Complete ===`);
	console.log(`Results saved to ${dataDir}/`);
}

main();
