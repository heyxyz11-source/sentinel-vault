const fs = require("fs");
const { ethers } = require("ethers");
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const sep = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com", 11155111);
const w = new ethers.Wallet(key, sep);
const vault = new ethers.Contract("0xFf46559A44D30d53aB082F3D30cB78B61511584f", [
  "function publishMockEvent(uint256)",
  "function mode() view returns (uint8)",
  "function protectionCount() view returns (uint256)"
], w);

(async () => {
  const fund = await w.sendTransaction({ to: await vault.getAddress(), value: ethers.parseEther("0.05") });
  await fund.wait();
  console.log("FUND_TX=" + fund.hash);

  const neg = await vault.publishMockEvent(1200);
  const r = await neg.wait();
  console.log("NEG_TX=" + neg.hash + " block=" + r.blockNumber);
  console.log("MODE=" + Number(await vault.mode()) + " RECEIPTS=" + (await vault.protectionCount()).toString());
})().catch(e => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
