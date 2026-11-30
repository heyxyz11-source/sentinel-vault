// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "@reactive/interfaces/ISystemContract.sol";
import { IReactive } from "@reactive/interfaces/IReactive.sol";
import { AbstractReactive } from "@reactive/base/AbstractReactive.sol";

/// @title SentinelReactive — reactive contract on Reactive Lasna (chain 5318007).
/// @notice Subscribes to SentinelVault's MockPriceEvent on Ethereum Sepolia (11155111),
/// evaluates a deterministic risk policy in react(), and requests a cross-chain callback
/// ONLY when the stop-loss threshold is breached. Normal/noisy events are ignored.
contract SentinelReactive is AbstractReactive {
    uint256 public immutable originChainId;
    address public immutable originContract;
    uint256 public immutable topic0;
    address public immutable callbackRecipient;
    uint256 public immutable stopLossPrice;
    uint64 public immutable callbackGasLimit;

    uint256 public callbacksRequested;
    uint256 public eventsSeen;
    uint256 public lastPrice;
    uint8 public lastReason; // 0 = none, 1 = stop-loss breach

    event ThreatDetected(uint256 price, uint256 threshold);
    event NoiseIgnored(uint256 price);

    constructor(
        uint256 originChainId_,
        address originContract_,
        uint256 topic0_,
        address callbackRecipient_,
        uint256 stopLossPrice_,
        uint64 callbackGasLimit_
    ) payable {
        originChainId = originChainId_;
        originContract = originContract_;
        topic0 = topic0_;
        callbackRecipient = callbackRecipient_;
        stopLossPrice = stopLossPrice_;
        callbackGasLimit = callbackGasLimit_;

        SYSTEM.subscribe(originChainId_, originContract_, topic0_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    /// @inheritdoc IReactive
    function react(IReactive.LogRecord calldata log_) external onlySystem {
        // Strict source validation — spoofed/wrong-chain logs are ignored.
        if (log_.chainId != originChainId || log_.contractAddress != originContract || log_.topic0 != topic0) {
            return;
        }

        uint256 price = abi.decode(log_.data, (uint256));
        eventsSeen += 1;
        lastPrice = price;

        // Deterministic policy: breach only when price falls below stop-loss.
        if (price >= stopLossPrice) {
            emit NoiseIgnored(price);
            return;
        }

        lastReason = 1;
        callbacksRequested += 1;
        emit ThreatDetected(price, stopLossPrice);

        // First argument is an address placeholder: the callback proxy overwrites its
        // first 160 bits with this reactive contract's address for authentication.
        bytes memory payload = abi.encodeWithSignature(
            "applyProtection(address,uint256,uint256)", address(0), price, uint256(1)
        );

        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: originChainId,
                recipient: callbackRecipient,
                gasLimit: callbackGasLimit,
                payload: payload
            })
        );
    }
}
