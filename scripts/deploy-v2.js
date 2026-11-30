const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");
const ROOT = "/root/security/out/reactive/sentinel-vault";
const key = fs.readFileSync("/root/security/keys/reactive-burner.key", "utf8").trim();
const PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4";

function artifact(name) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, "out", name + ".sol", name + ".json"), "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object };
}

(async () => {
  const sep = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com", 11155111);
  const las = new ethers.JsonRpcProvider("https://lasna-rpc.rnk.dev/", 5318007);
  const wSep = new ethers.Wallet(key, sep);
  const wLas = new ethers.Wallet(key, las);
  const sNonce = await wSep.getNonce();
  const lNonce = await wLas.getNonce();
  const predictedVault = ethers.getCreateAddress({ from: wSep.address, nonce: sNonce });
  const predictedReactive = ethers.getCreateAddress({ from: wLas.address, nonce: lNonce });
  console.log("PREDICT_VAULT=" + predictedVault + " PREDICT_REACTIVE=" + predictedReactive);

  const va = artifact("SentinelVault");
  const vf = new ethers.ContractFactory(va.abi, va.bytecode, wSep);
  const vtx = await vf.deploy(PROXY, predictedReactive);
  await vtx.waitForDeployment();
  console.log("VAULT=" + await vtx.getAddress() + " TX=" + vtx.deploymentTransaction().hash);

  const ra = artifact("SentinelReactive");
  const rf = new ethers.ContractFactory(ra.abi, ra.bytecode, wLas);
  // EIP-155 legacy tx (Lasna public RPC rejects pre-EIP155 and this ethers build's EIP1559 path)
  const txReq = await rf.getDeployTransaction(11155111, predictedVault, ethers.id("MockPriceEvent(uint256,uint256)"),
    predictedVault, 1000n, 1000000n, { value: ethers.parseEther("2") });
  const fee = await las.getFeeData();
  const raw = await wLas.signTransaction({
    type: 0, chainId: 5318007, to: null, data: txReq.data, value: txReq.value,
    nonce: lNonce, gasLimit: 1200000n, gasPrice: fee.gasPrice
  });
  const rHash = await las.send("eth_sendRawTransaction", [raw]);
  const rRec = await las.waitForTransaction(rHash);
  console.log("REACTIVE=" + rRec.contractAddress + " TX=" + rHash + " status=" + rRec.status);

  const fund = await wSep.sendTransaction({ to: predictedVault, value: ethers.parseEther("0.05") });
  await fund.wait();
  console.log("FUND_TX=" + fund.hash);

  fs.writeFileSync("/tmp/reactive-deploy-v3.json", JSON.stringify({
    vault: predictedVault, reactive: rRec.contractAddress,
    vaultTx: vtx.deploymentTransaction().hash, reactiveTx: rHash, fundTx: fund.hash
  }, null, 2));
})().catch(e => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
