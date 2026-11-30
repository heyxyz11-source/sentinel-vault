// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { Test, console2 } from "forge-std/Test.sol";
import { IReactive } from "@reactive/interfaces/IReactive.sol";
import { IPayable } from "@reactive/interfaces/IPayable.sol";
import { SentinelVault } from "../src/SentinelVault.sol";
import { SentinelReactive } from "../src/SentinelReactive.sol";
import { MockSystem } from "./MockSystem.sol";

/// @notice Local invariant tests for the full event -> react() -> callback loop.
contract SentinelVaultTest is Test {
    uint256 constant SEPOLIA = 11155111;
    address constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;
    address constant PROXY = 0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4;
    address constant ORIGIN = address(0x1234567890123456789012345678901234567890);

    MockSystem internal mockSystem;
    SentinelVault internal vault;
    SentinelReactive internal reactive;
    bytes32 internal topic0;

    function setUp() public {
        mockSystem = new MockSystem();
        vm.etch(SYSTEM_ADDR, address(mockSystem).code);

        vault = new SentinelVault(IPayable(payable(PROXY)), address(0xBEEF)); // helper deploys vaults with the real reactive address
        topic0 = keccak256("MockPriceEvent(uint256,uint256)");
    }

    function _vaultWith(address sender_) internal returns (SentinelVault) {
        return new SentinelVault(IPayable(payable(PROXY)), sender_);
    }

    function _log(uint256 price_) internal view returns (IReactive.LogRecord memory) {
        return IReactive.LogRecord({
            chainId: SEPOLIA,
            contractAddress: ORIGIN,
            topic0: uint256(topic0),
            topic1: 0,
            topic2: 0,
            topic3: 0,
            data: abi.encode(price_),
            blockNumber: 1,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function test_happy_path_event_triggers_react_and_callback() public {
        // Predict the reactive contract address (deployed second) so the vault can bind
        // the exact callback sender immutably, mirroring the real two-contract deployment.
        uint256 nonce = vm.getNonce(address(this));
        address predictedReactive = vm.computeCreateAddress(address(this), nonce + 1);
        SentinelVault v = _vaultWith(predictedReactive);
        SentinelReactive r = new SentinelReactive(SEPOLIA, ORIGIN, uint256(topic0), address(v), 1000, 200_000);
        require(address(r) == predictedReactive, "predicted address mismatch");
        vm.deal(address(v), 10 ether);
        (bool ok,) = address(v).call{value: 10 ether}("");
        require(ok, "deposit failed");

        vm.expectEmit(true, true, true, true);
        emit MockSystem.CallbackRequested(SEPOLIA, address(v), 200_000, abi.encodeWithSignature("applyProtection(address,uint256,uint256)", address(0), uint256(900), uint256(1)));
        vm.prank(SYSTEM_ADDR);
        r.react(_log(900));

        assertEq(r.callbacksRequested(), 1, "callback requested once");
        assertEq(r.eventsSeen(), 1, "event counted");

        // Simulate proxy delivery: it injects reactive address as first payload arg.
        vm.prank(PROXY);
        v.applyProtection(address(r), 900, 1);

        assertEq(uint256(v.mode()), 1, "vault PROTECTED");
        assertEq(v.protectionCount(), 1, "receipt counted");
        assertEq(v.protectedAmount(), 3 ether, "30% rebalanced");
    }

    function test_negative_path_normal_price_is_ignored() public {
        SentinelVault v = _vaultWith(address(reactive));
        SentinelReactive r = new SentinelReactive(SEPOLIA, ORIGIN, uint256(topic0), address(v), 1000, 200_000);

        vm.prank(SYSTEM_ADDR);
        r.react(_log(1200));

        assertEq(r.callbacksRequested(), 0, "no callback for normal price");
        assertEq(r.eventsSeen(), 1, "event still counted");
        assertEq(uint256(v.mode()), 0, "vault stays ACTIVE");
    }

    function test_negative_path_wrong_chain_or_topic_ignored() public {
        SentinelVault v = _vaultWith(address(reactive));
        SentinelReactive r = new SentinelReactive(SEPOLIA, ORIGIN, uint256(topic0), address(v), 1000, 200_000);

        IReactive.LogRecord memory bad = _log(500);
        bad.chainId = 84532; // wrong chain
        vm.prank(SYSTEM_ADDR);
        r.react(bad);

        IReactive.LogRecord memory bad2 = _log(500);
        bad2.topic0 = uint256(keccak256("Other(uint256)"));
        vm.prank(SYSTEM_ADDR);
        r.react(bad2);

        assertEq(r.callbacksRequested(), 0, "no callback for spoofed logs");
        assertEq(r.eventsSeen(), 0, "spoofed logs not counted");
    }

    function test_react_rejects_caller_other_than_system() public {
        SentinelVault v = _vaultWith(address(reactive));
        SentinelReactive r = new SentinelReactive(SEPOLIA, ORIGIN, uint256(topic0), address(v), 1000, 200_000);
        vm.expectRevert();
        r.react(_log(900)); // called by test EOA, not 0x8888
    }

    function test_callback_rejects_unauthorized_proxy_or_sender() public {
        SentinelVault v = _vaultWith(address(reactive));
        vm.expectRevert();
        vm.prank(address(0xDEAD));
        v.applyProtection(address(reactive), 900, 1); // wrong caller (not proxy)

        vm.expectRevert();
        vm.prank(PROXY);
        v.applyProtection(address(0xBAD), 900, 1); // wrong callback sender
    }

    function test_boundary_price_equal_threshold_is_noise() public {
        SentinelVault v = _vaultWith(address(reactive));
        SentinelReactive r = new SentinelReactive(SEPOLIA, ORIGIN, uint256(topic0), address(v), 1000, 200_000);
        vm.prank(SYSTEM_ADDR);
        r.react(_log(1000));
        assertEq(r.callbacksRequested(), 0, "boundary is not a breach");
    }
}
