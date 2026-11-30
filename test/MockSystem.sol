// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @dev Minimal mock of the Reactive system contract used for LOCAL invariant tests.
contract MockSystem {
    struct CallbackConfiguration_V_1_0 { // forge-lint: disable-line(pascal-case-struct)
        uint256 chainId;
        address recipient;
        uint64 gasLimit;
        bytes payload;
    }

    event Subscribed(uint256 chainId, address contract_, uint256 topic0);
    event CallbackRequested(uint256 chainId, address recipient, uint64 gasLimit, bytes payload);

    function subscribe(uint256 chainId_, address contract_, uint256 topic0_, uint256, uint256, uint256) external {
        emit Subscribed(chainId_, contract_, topic0_);
    }

    function requestCallbackV_1_0(CallbackConfiguration_V_1_0 calldata config_) external {
        emit CallbackRequested(config_.chainId, config_.recipient, config_.gasLimit, config_.payload);
    }
}
