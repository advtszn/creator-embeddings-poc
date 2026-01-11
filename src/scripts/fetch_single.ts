/** biome-ignore-all lint/style/noNonNullAssertion: <explanation> */
import { mkdir } from "node:fs/promises";
import { sleep } from "bun";

async function loadFirstApiKey(): Promise<string> {
	const content = await Bun.file("./api_keys.local.md").text();
	const keys = content
		.split("\n")
		.map((line) => line.replace(/^-\s*/, "").split(" ")[0]!.trim())
		.filter((key) => key.length > 0);
	if (keys.length === 0)
		throw new Error("No API keys found in api_keys.local.md");
	return keys[0]!;
}

const BASE_URL = "https://instagram-scraper-stable-api.p.rapidapi.com";

async function makeRequest(
	apiKey: string,
	url: string,
	method: "GET" | "POST",
	body?: URLSearchParams,
) {
	const headers: Record<string, string> = {
		"x-rapidapi-host": "instagram-scraper-stable-api.p.rapidapi.com",
		"x-rapidapi-key": apiKey,
	};
	if (method === "POST")
		headers["Content-Type"] = "application/x-www-form-urlencoded";

	const response = await fetch(url, {
		method,
		headers,
		body: method === "POST" ? body : undefined,
	});
	if (!response.ok) return { success: false, error: response.status };
	return { success: true, data: await response.json() };
}

async function main() {
	const username = process.argv[2];

	if (!username) {
		console.error("Usage: bun src/fetch_single.ts <username>");
		process.exit(1);
	}

	const apiKey = await loadFirstApiKey();

	console.log(`\nFetching @${username}...`);

	// 1. Account info
	console.log("[1/3] Account info...");
	const account = await makeRequest(
		apiKey,
		`${BASE_URL}/ig_get_fb_profile_v3.php`,
		"POST",
		new URLSearchParams({ username_or_url: username }),
	);
	if (!account.success) {
		console.log("Failed:", account.error);
		process.exit(1);
	}
	console.log(
		`[OK] ${(account.data as any).full_name} - ${(account.data as any).follower_count?.toLocaleString()} followers`,
	);

	await sleep(1500);

	// 2. Reels list
	console.log("[2/3] Reels list...");
	const reels = await makeRequest(
		apiKey,
		`${BASE_URL}/get_ig_user_reels.php`,
		"POST",
		new URLSearchParams({ username_or_url: username }),
	);
	if (!reels.success) {
		console.log("Failed:", reels.error);
		process.exit(1);
	}
	const codes =
		(reels.data as any).reels
			?.slice(0, 5)
			.map((r: any) => r.node?.media?.code)
			.filter(Boolean) || [];
	console.log(
		`[OK] Found ${(reels.data as any).reels?.length || 0} reels, fetching top ${codes.length}`,
	);

	await sleep(1500);

	// 3. Reel details
	console.log("[3/3] Reel details...");
	const reelsData = [];
	for (const code of codes) {
		await sleep(1500);
		const reel = await makeRequest(
			apiKey,
			`${BASE_URL}/get_media_data.php?reel_post_code_or_url=${encodeURIComponent(code)}&type=reel`,
			"GET",
		);
		if (!reel.success) {
			console.log(`  [WARN] ${code}: ${reel.error}`);
			continue;
		}
		console.log(`  [OK] ${code}`);
		reelsData.push(reel.data);
	}

	// Save
	const dir = `./data/${username}`;
	await mkdir(dir, { recursive: true });
	await Bun.write(`${dir}/account.json`, JSON.stringify(account.data, null, 2));
	await Bun.write(`${dir}/reels.json`, JSON.stringify(reels.data, null, 2));
	await Bun.write(`${dir}/reels_data.json`, JSON.stringify(reelsData, null, 2));

	// Update creators file
	const content = await Bun.file("./creators.local.md").text();
	await Bun.write(
		"./creators.local.md",
		content.replace(`- [ ] ${username}`, `- [x] ${username}`),
	);

	console.log(`[SAVED] ${dir}/`);
	console.log("Done!");
}

main();
