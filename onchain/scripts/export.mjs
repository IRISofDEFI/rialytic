// Copies what the website needs out of the build: npm run export
import { readFileSync, writeFileSync } from "node:fs";

const read = (name) => JSON.parse(readFileSync(new URL(`../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url), "utf8"));
const out = (file, body) => writeFileSync(new URL(`../../src/lib/${file}`, import.meta.url), `// Made by onchain/scripts/export.mjs. Do not edit.\n${body}`);
const token = read("TestToken");
const market = read("PredictionMarket");

out("abi.ts", `export const tokenAbi = ${JSON.stringify(token.abi, null, 2)} as const;\n\nexport const marketAbi = ${JSON.stringify(market.abi, null, 2)} as const;\n`);
out("bytecode.ts", `export const tokenBytecode = "${token.bytecode}" as const;\nexport const marketBytecode = "${market.bytecode}" as const;\n`);
