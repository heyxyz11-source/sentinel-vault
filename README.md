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

## LIVE DEPLOYMENT (verified 2026-11-30)
- **SentinelVault (Ethereum Sepolia):** `0x4d079F50f94413E16ac2AAEfe4D6e106Fd9964c7`
  - deploy `0xb339dca03029e2bca5cd00230d2170f58e6a499625674a55e2857638165670b8`
  - treasury funding `0xaa8fb22b966e696482a428a20dd177f5378673716816fbe2104470df8c1633e6`
- **SentinelReactive (Reactive Lasna):** `0x6F92aa30124C8943FAF9096e9Cb93432f406593c`
  - deploy `0xc745d9e191663c2cfd58cc92b2da22a3a1fb045ea9e5675dbe0f6abd7d1b067d`

### Full-loop transactions (all status = 1)
| Stage | Network | TX |
|---|---|---|
| Negative path (price 1200, no callback) | Sepolia | `0xf74f2ae84d03a6aa8215f18b8e8af885351f9b65b021747ecf684f41e57918b0` |
| Origin event (price 900, breach) | Sepolia | `0xd3791e9d91eff65fc78379390cee6f3aa2d30f9ec84689741dd2691cd7322bb0` |
| `react()` + callback request | Lasna | `0xc21b28f97cad4f85b3bb16348f5aec1569e97e681e447d07800b91f4a75d1490` |
| Callback → `applyProtection()` | Sepolia | `0x1151cbdb7df540459781b5539e2dc8032abc9111bfa04622bac0e776d5b970b2` |

Final state: vault mode **PROTECTED**, `protectionCount = 1`, `protectedAmount = 0.015 ETH`.
`ProtectionReceipt` emitted with `reactive=0x6F92…`, `price=900`, `reason=1`,
`amount=0.015 ETH`, timestamp `1796038524`.

Note: callback gas limit **1,000,000** is required. The Sepolia callback proxy reserves
`_extraGas = 150,000` and `_maxChargeGas = 50,000`; 200k/400k limits produced
`InsufficientGas` / `CallbackFailure` during testing.

## Security
- `react()` guarded by `onlySystem`; source chain/contract/topic must match subscription.
- `applyProtection()` guarded by `onlyServiceProvider` + `onlyCallbackSender`.
- No mainnet funds, no seeding secrets, burner key lives outside Git with mode 600.
