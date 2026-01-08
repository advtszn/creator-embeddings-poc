import fs from "fs";
import { stdin as input, stdout as output } from "process";
import readline from "readline/promises";
import { normalizeUsernameForFilename } from "./normalize";
import path from "path";

const dataDir = "data";

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let username = process.argv[2];

if (!username) {
  const rl = readline.createInterface({ input, output });
  username = (await rl.question("Enter Instagram username: "))
    .trim()
    .toLowerCase();
  rl.close();
}

if (!username) {
  console.error("Username is required");
  process.exit(1);
}

/*
 * GET ACCOUNT REELS
 */

const url =
  "https://instagram-scraper-stable-api.p.rapidapi.com/get_ig_user_reels.php";

const body = new URLSearchParams({
  username_or_url: username,
});

const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    "x-rapidapi-host": "instagram-scraper-stable-api.p.rapidapi.com",
    // biome-ignore lint/style/noNonNullAssertion: <explanation>
    "x-rapidapi-key": process.env.RAPIDAPI_KEY!,
  },
  body,
});

const data = await res.json();

const fileName = `${normalizeUsernameForFilename(username)}_reels.json`;

fs.writeFileSync(
  path.join(dataDir, fileName),
  JSON.stringify(data, null, 2),
  "utf8",
);

console.log(`✅ Saved account data to ${fileName}`);
