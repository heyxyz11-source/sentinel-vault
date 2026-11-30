const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const ROOT = "/root/security/out/reactive/sentinel-vault";
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
const LASNA_RPC = "https://lasna-rpc.rnk.dev/";
const PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4";
const TOPIC0 = ethers.id("MockPriceEvent(uint256,uint256)");

function artifact(name) {
  const p = path.join(ROOT, "out", name + ".sol", name + ".json");
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object };
}

(async () => {
  const sep = new ethers.JsonRpcProvider(SEPOLIA_RPC, 11155111);
  const las = new ethers.JsonRpcProvider(LASNA_RPC, 5318007);
  const wSep = new ethers.Wallet(key, sep);
  const wLas = new ethers.Wallet(key, las);
  const sNonce = await wSep.getNonce();
  const lNonce = await wLas.getNonce();
  const predictedVault = ethers.getCreateAddress({ from: wSep.address, nonce: sNonce });
  const predictedReactive = ethers.getCreateAddress({ from: wLas.address, nonce: lNonce });
  console.log("PREDICTED_VAULT=" + predictedVault);
  console.log("PREDICTED_REACTIVE=" + predictedReactive);
  console.log("NONCES sep=" + sNonce + " las=" + lNonce);

  // 1) Vault on Sepolia — binds predicted reactive address (deployed next on Lasna)
  const va = artifact("SentinelVault");
  const vf = new ethers.ContractFactory(va.abi, va.bytecode, wSep);
  const vtx = await vf.deploy(PROXY, predictedReactive);
  await vtx.waitForDeployment();
  const vaultAddr = await vtx.getAddress();
  console.log("VAULT=" + vaultAddr + " TX=" + vtx.deploymentTransaction().hash);
  if (vaultAddr.toLowerCase() !== predictedVault.toLowerCase()) throw new Error("vault address mismatch");

  // 2) Reactive on Lasna — subscribes to the vault address, funded for fees
  const ra = artifact("SentinelReactive");
  const rf = new ethers.ContractFactory(ra.abi, ra.bytecode, wLas);
  const rtx = await rf.deploy(11155111, vaultAddr, TOPIC0, vaultAddr, 1000n, 200000n, {
    value: ethers.parseEther("2")
  });
  await rtx.waitForDeployment();
  const reactiveAddr = await rtx.getAddress();
  console.log("REACTIVE=" + reactiveAddr + " TX=" + rtx.deploymentTransaction().hash);
  if (reactiveAddr.toLowerCase() !== predictedReactive.toLowerCase()) throw new Error("reactive address mismatch");

  // 3) Fund vault treasury on Sepolia for the callback fee + rebalance demo
  const fundTx = await wSep.sendTransaction({
    to: vaultAddr,
    value: ethers.parseEther("0.05")
  });
  await fundTx.wait();
  console.log("FUND_VAULT_TX=" + fundTx.hash);

  fs.writeFileSync("/tmp/reactive-deploy.json", JSON.stringify({
    vault: vaultAddr, reactive: reactiveAddr, topic0: TOPIC0,
    vaultTx: vtx.deploymentTransaction().hash,
    reactiveTx: rtx.deploymentTransaction().hash,
    fundTx: fundTx.hash
  }, null, 2));
  console.log("DEPLOY_DONE");
})().catch((e) => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
