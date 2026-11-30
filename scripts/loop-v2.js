const fs = require("fs");
const { ethers } = require("ethers");
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const sep = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com", 11155111);
const las = new ethers.JsonRpcProvider("https://lasna-rpc.rnk.dev/", 5318007);
const w = new ethers.Wallet(key, sep);
const V = "0x4d079F50f94413E16ac2AAEfe4D6e106Fd9964c7";
const R = "0x6F92aa30124C8943FAF9096e9Cb93432f406593c";
const vault = new ethers.Contract(V, [
  "function publishMockEvent(uint256)", "function mode() view returns (uint8)",
  "function protectionCount() view returns (uint256)",
  "event ProtectionReceipt(address indexed, uint256, uint256, uint256, uint256)"
], w);
const react = new ethers.Contract(R, [
  "function eventsSeen() view returns (uint256)", "function callbacksRequested() view returns (uint256)",
  "function lastPrice() view returns (uint256)",
  "event ThreatDetected(uint256,uint256)"
], las);
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // NEGATIVE: normal price 1200 (>= threshold 1000)
  const neg = await vault.publishMockEvent(1200);
  await neg.wait();
  console.log("NEG_TX=" + neg.hash);
  let seen = 0n;
  for (let i = 0; i < 12; i++) {
    seen = await react.eventsSeen();
    if (seen >= 1n) break;
    await sleep(3000);
  }
  console.log("NEG_CHECK events=" + seen.toString() + " callbacks=" + (await react.callbacksRequested()).toString() +
              " mode=" + Number(await vault.mode()) + " receipts=" + (await vault.protectionCount()).toString());

  // HAPPY: breach price 900 (< threshold 1000)
  const happy = await vault.publishMockEvent(900);
  await happy.wait();
  console.log("ORIGIN_TX=" + happy.hash);
  let reactiveTx = "";
  for (let i = 0; i < 20; i++) {
    if ((await react.callbacksRequested()) >= 1n) {
      const b = await las.getBlockNumber();
      const topic = ethers.id("ThreatDetected(uint256,uint256)");
      const logs = await las.getLogs({ address: R, topics: [topic], fromBlock: b - 200, toBlock: b });
      if (logs.length) reactiveTx = logs[logs.length - 1].transactionHash;
      break;
    }
    await sleep(3000);
  }
  console.log("REACTIVE_TX=" + reactiveTx + " state events=" + (await react.eventsSeen()).toString() +
              " callbacks=" + (await react.callbacksRequested()).toString());

  let callbackTx = "";
  for (let i = 0; i < 25; i++) {
    if ((await vault.protectionCount()) >= 1n) {
      const b = await sep.getBlockNumber();
      const topic = ethers.id("ProtectionReceipt(address,uint256,uint256,uint256,uint256)");
      const logs = await sep.getLogs({ address: V, topics: [topic], fromBlock: b - 200, toBlock: b });
      if (logs.length) callbackTx = logs[logs.length - 1].transactionHash;
      break;
    }
    await sleep(3000);
  }
  console.log("CALLBACK_TX=" + callbackTx + " MODE=" + Number(await vault.mode()) +
              " RECEIPTS=" + (await vault.protectionCount()).toString());

  fs.writeFileSync("/tmp/reactive-loop-v3.json", JSON.stringify({
    vault: V, reactive: R,
    negativeTx: neg.hash, originTx: happy.hash, reactiveTx, callbackTx,
    mode: Number(await vault.mode()), receipts: (await vault.protectionCount()).toString(),
    eventsSeen: (await react.eventsSeen()).toString(),
    callbacksRequested: (await react.callbacksRequested()).toString()
  }, null, 2));
  console.log("LOOP_DONE");
})().catch(e => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
