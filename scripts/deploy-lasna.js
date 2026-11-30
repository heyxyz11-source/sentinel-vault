const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const ROOT = "/root/security/out/reactive/sentinel-vault";
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const RPC = "https://lasna-rpc.rnk.dev/";
const VAULT = "0xFf46559A44D30d53aB082F3D30cB78B61511584f";

(async () => {
  const p = new ethers.JsonRpcProvider(RPC, 5318007);
  const w = new ethers.Wallet(key, p);
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, "out/SentinelReactive.sol/SentinelReactive.json"), "utf8"));
  const factory = new ethers.ContractFactory(j.abi, j.bytecode.object, w);
  const txReq = await factory.getDeployTransaction(
    11155111, VAULT, ethers.id("MockPriceEvent(uint256,uint256)"), VAULT, 1000n, 200000n,
    { value: ethers.parseEther("2") }
  );
  const fee = await p.getFeeData();
  const raw = await w.signTransaction({
    type: 0,
    chainId: 5318007,
    to: null,
    data: txReq.data,
    value: txReq.value,
    nonce: await w.getNonce(),
    gasLimit: 1200000n,
    gasPrice: fee.gasPrice
  });
  console.log("RAW_LEN", raw.length);
  const hash = await p.send("eth_sendRawTransaction", [raw]);
  console.log("REACTIVE_TX=" + hash);
  const receipt = await p.waitForTransaction(hash);
  console.log("status=" + receipt.status + " block=" + receipt.blockNumber + " contract=" + receipt.contractAddress);
  fs.writeFileSync("/tmp/reactive-deploy-lasna.json", JSON.stringify({
    reactive: receipt.contractAddress, tx: hash, vault: VAULT
  }, null, 2));
})().catch((e) => { console.error("ERR", e.shortMessage || e.message, JSON.stringify(e.info || "").slice(0, 300)); process.exit(1); });
