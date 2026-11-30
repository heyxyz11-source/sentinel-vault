// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { IPayable } from "@reactive/interfaces/IPayable.sol";
import { AbstractCallback } from "@reactive/base/AbstractCallback.sol";

/// @title SentinelVault — destination-chain callback contract (Ethereum Sepolia).
/// @notice Holds a mock treasury, emits origin events, and accepts ONLY authenticated
/// callbacks delivered by the Reactive callback proxy from the authorized reactive contract.
contract SentinelVault is AbstractCallback {
    event PriceUpdated(uint256 price, uint256 timestamp);
    event VolatilityAlert(uint256 price, uint256 timestamp);
    event ProtectionReceipt(
        address indexed reactive,
        uint256 price,
        uint256 reason,
        uint256 protectedAmount,
        uint256 timestamp
    );
    event Deposited(address indexed who, uint256 amount);

    enum Mode { ACTIVE, PROTECTED }

    Mode public mode = Mode.ACTIVE;
    uint256 public treasury;
    uint256 public protectedAmount;
    uint256 public protectionCount;
    address public owner;

    uint256 public constant REBALANCE_BPS = 3000; // 30% of treasury moved into protected bucket

    constructor(IPayable callbackProxy_, address callbackSender_) payable AbstractCallback(callbackProxy_, callbackSender_) {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "only owner");
        _;
    }

    receive() external payable override {
        treasury += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice Origin-chain event source: publish an observation (mock oracle/price feed).
    function publishPrice(uint256 price_) external onlyOwner {
        emit PriceUpdated(price_, block.timestamp);
    }

    /// @notice Emits the subscribe-target event directly (used by smoke tests).
    event MockPriceEvent(uint256 price, uint256 timestamp);
    function publishMockEvent(uint256 price_) external onlyOwner {
        emit MockPriceEvent(price_, block.timestamp);
    }

    /// @notice Callback entry point. The proxy overwrites the first 160 bits of the
    /// payload with the reactive contract address, so `reactive_` is authenticated here.
    function applyProtection(address reactive_, uint256 price_, uint256 reason_)
        external
        onlyServiceProvider
        onlyCallbackSender(reactive_)
    {
        mode = Mode.PROTECTED;
        uint256 moved = (treasury * REBALANCE_BPS) / 10000;
        protectedAmount += moved;
        protectionCount += 1;
        emit ProtectionReceipt(reactive_, price_, reason_, moved, block.timestamp);
    }

    function resetMode() external onlyOwner {
        mode = Mode.ACTIVE;
    }
}
