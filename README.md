# Sentinel Vault — Autonomous Event-Driven Stop-Loss & Treasury Guard

Reactive Omni Buildathon — track **Set It and Forget It**.

## Architecture
```
Ethereum Sepolia (11155111)          Reactive Lasna (5318007)       Ethereum Sepolia
SentinelVault.publishPrice()  ──▶   SentinelReactive.react()  ──▶   Callback Proxy
  emits MockPriceEvent                policy: price < stopLoss      → SentinelVault
                                      → requestCallbackV_1_0          applyProtection()
                                                                     → PROTECTED + receipt
```

## Files
- `src/SentinelVault.sol` — destination/callback contract + treasury + origin events.
- `src/SentinelReactive.sol` — reactive contract (subscribes, evaluates, requests callback).
- `test/SentinelVault.t.sol` — 6 local invariant tests (all passing).
- `ui/index.html` — single-file live dashboard (Sepolia + Lasna public RPC).
- vendor/lib excluded from Git.

## Local test
```
export PATH=/root/.foundry/bin:$PATH
forge test -vv
# 6 passed; 0 failed
```

## Network facts
- Lasna RPC `https://lasna-rpc.rnk.dev/`, chain ID **5318007**, system contract `0x8888…8888`.
- Sepolia callback proxy `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4`.
- Faucet: send Sepolia ETH to `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434` (1 ETH → 100 lREACT).

## Security
- `react()` guarded by `onlySystem`; source chain/contract/topic must match subscription.
- `applyProtection()` guarded by `onlyServiceProvider` + `onlyCallbackSender`.
- No mainnet funds, no seeding secrets, burner key lives outside Git with mode 600.
