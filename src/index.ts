import { TwelveLabsAnalyzeReelStrategy } from "./utils/analyze_reel_strategy";

async function prompt(message: string): Promise<string> {
  process.stdout.write(message);
  for await (const line of console) {
    return line.trim();
  }
  return "";
}

async function main() {
  console.log("=== Creator Reel Analyzer ===\n");

  const username = await prompt("Enter Instagram username: ");

  if (!username) {
    console.error("Username is required");
    process.exit(1);
  }

  console.log(`\nStarting analysis for @${username}...\n`);

  const strategy = new TwelveLabsAnalyzeReelStrategy();
  const result = await strategy.run(username);

  if (!result.success) {
    console.error(`\nError: ${result.error}`);
    process.exit(1);
  }

  console.log("\n=== Analysis Complete ===\n");
  console.log("Niche Summary:");
  console.log(result.data.nicheSummary);
  console.log("\nStyle Summary:");
  console.log(result.data.styleSummary);
  console.log("\nTarget Audience Summary:");
  console.log(result.data.targetAudienceSummary);
  console.log(`\nResults saved to ./data/${username}/`);
}

main();
