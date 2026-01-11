import mongoose from "mongoose";
import { Social } from "../mongoose/socials.mongoose";

const DATA_DIR = "./data";

interface AccountData {
  full_name: string;
  username: string;
  id: string;
  follower_count: number;
  hd_profile_pic_url_info: {
    url: string;
  };
}

async function findAccountFile(creatorDir: string): Promise<string | null> {
  const accountPath = `${creatorDir}/account.json`;
  const accountV2Path = `${creatorDir}/account_data_v2.json`;

  const accountFile = Bun.file(accountPath);
  if (await accountFile.exists()) {
    return accountPath;
  }

  const accountV2File = Bun.file(accountV2Path);
  if (await accountV2File.exists()) {
    return accountV2Path;
  }

  return null;
}

async function parseAccountData(filePath: string): Promise<AccountData> {
  const file = Bun.file(filePath);
  const content = await file.text();
  return JSON.parse(content) as AccountData;
}

async function getCreatorDirs(): Promise<string[]> {
  const glob = new Bun.Glob("*/");
  const dirs: string[] = [];

  for await (const dir of glob.scan({ cwd: DATA_DIR, onlyFiles: false })) {
    dirs.push(`${DATA_DIR}/${dir.replace(/\/$/, "")}`);
  }

  return dirs;
}

async function main() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("MONGODB_URI environment variable is required");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB");

  const creatorDirs = await getCreatorDirs();
  console.log(`Found ${creatorDirs.length} creator directories`);

  let successCount = 0;
  let errorCount = 0;

  for (const creatorDir of creatorDirs) {
    const accountFilePath = await findAccountFile(creatorDir);

    if (!accountFilePath) {
      console.warn(`No account file found in ${creatorDir}, skipping...`);
      errorCount++;
      continue;
    }

    try {
      const accountData = await parseAccountData(accountFilePath);

      const socialData = {
        creatorName: accountData.full_name,
        handle: accountData.username,
        platformId: accountData.id,
        followersCount: accountData.follower_count,
        profileImage: accountData.hd_profile_pic_url_info.url,
      };

      await Social.findOneAndUpdate(
        { platformId: socialData.platformId },
        socialData,
        { upsert: true, new: true }
      );

      console.log(`Processed: ${socialData.handle} (${socialData.creatorName})`);
      successCount++;
    } catch (error) {
      console.error(`Error processing ${creatorDir}:`, error);
      errorCount++;
    }
  }

  console.log(`\nCompleted: ${successCount} success, ${errorCount} errors`);

  await mongoose.disconnect();
  console.log("Disconnected from MongoDB");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
