const fs = require("fs");
const { ethers } = require("ethers");
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const sep = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com", 11155111);
const las = new ethers.JsonRpcProvider("https://lasna-rpc.rnk.dev/", 5318007);
const w = new ethers.Wallet(key, sep);
const VAULT = "0xFf46559A44D30d53aB082F3D30cB78B61511584f";
const REACTIVE = "0xE182E90718d888B32F6937a817f907a49aBe6B1a";
const vault = new ethers.Contract(VAULT, [
  "function publishMockEvent(uint256)", "function mode() view returns (uint8)",
  "function protectionCount() view returns (uint256)",
  "event ProtectionReceipt(address indexed reactive, uint256 price, uint256 reason, uint256 protectedAmount, uint256 timestamp)"
], w);
const react = new ethers.Contract(REACTIVE, [
  "function eventsSeen() view returns (uint256)", "function callbacksRequested() view returns (uint256)",
  "event ThreatDetected(uint256 price, uint256 threshold)"
], las);

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const tx = await vault.publishMockEvent(900);
  await tx.wait();
  console.log("ORIGIN_TX=" + tx.hash);

  let reactiveTx = "";
  for (let i = 0; i < 20; i++) {
    const c = await react.callbacksRequested();
    if (c > 0n) {
      const iface = new ethers.Interface(["event ThreatDetected(uint256 price, uint256 threshold)"]);
      const topic = iface.getEvent("ThreatDetected").topicHash;
      const logs = await las.getLogs({ address: REACTIVE, topics: [topic], fromBlock: 0, toBlock: "latest" });
      if (logs.length) reactiveTx = logs[logs.length - 1].transactionHash;
      console.log("REACTIVE_SEEN=" + (await react.eventsSeen()).toString() +
                  " CALLBACKS=" + c.toString() + " REACTIVE_TX=" + reactiveTx);
      break;
    }
    await sleep(3000);
  }

  let callbackTx = "";
  for (let i = 0; i < 20; i++) {
    const count = await vault.protectionCount();
    if (count > 0n) {
      const iface = new ethers.Interface(vault.interface.fragments);
      const topic = iface.getEvent("ProtectionReceipt").topicHash;
      const logs = await sep.getLogs({ address: VAULT, topics: [topic], fromBlock: 0, toBlock: "latest" });
      if (logs.length) callbackTx = logs[logs.length - 1].transactionHash;
      console.log("MODE=" + Number(await vault.mode()) + " RECEIPTS=" + count.toString() + " CALLBACK_TX=" + callbackTx);
      break;
    }
    await sleep(3000);
  }

  fs.writeFileSync("/tmp/reactive-loop.json", JSON.stringify({
    originTx: tx.hash, reactiveTx, callbackTx,
    mode: Number(await vault.mode()),
    receipts: (await vault.protectionCount()).toString(),
    eventsSeen: (await react.eventsSeen()).toString(),
    callbacksRequested: (await react.callbacksRequested()).toString()
  }, null, 2));
  console.log("LOOP_DONE");
})().catch(e => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
