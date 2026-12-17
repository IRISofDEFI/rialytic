import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 800 }, evmVersion: "cancun" },
  },
  networks: {
    // The key is read from Hardhat's encrypted keystore only when deploying. Never put it in a file.
    baseSepolia: {
      type: "http",
      chainType: "op",
      url: "https://sepolia.base.org",
      accounts: [configVariable("TEST_WALLET_KEY")],
    },
  },
  test: { solidity: { fuzz: { runs: 500 } } },
});
