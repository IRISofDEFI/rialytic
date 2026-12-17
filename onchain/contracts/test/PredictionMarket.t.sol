// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {PredictionMarket} from "../PredictionMarket.sol";
import {TestToken} from "../TestToken.sol";

interface Vm {
    function prank(address) external;
    function warp(uint256) external;
}

/// @notice Random bets, checked against the rule that matters most: the contract can always pay
/// everyone it owes, and never pays out more than came in.
contract PredictionMarketFuzzTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant BETTORS = 5;

    TestToken private token;
    PredictionMarket private market;

    function setUp() public {
        vm.warp(1_800_000_000);
        token = new TestToken();
        market = new PredictionMarket(token, address(this));
    }

    function testFuzz_AlwaysSolvent(uint256[5] memory amounts, uint8 sides, uint8 result) public {
        uint40 closesAt = uint40(block.timestamp + 1 hours);
        // Two markets share one balance, so one market must never spend the other's money.
        uint256 id = market.createEventMarket("Fuzzed?", closesAt, closesAt);
        uint256 other = market.createEventMarket("Untouched?", closesAt, closesAt);

        uint256 total;
        for (uint256 i; i < BETTORS; ++i) {
            uint256 amount = 1e18 + (amounts[i] % 499e18);
            address who = _bettor(i);
            vm.prank(who);
            token.claim();
            vm.prank(who);
            token.approve(address(market), type(uint256).max);
            vm.prank(who);
            market.bet(id, (sides >> i) & 1 == 1, amount);
            vm.prank(who);
            market.bet(other, true, 10e18);
            total += amount;
        }

        vm.warp(closesAt);
        market.settleEvent(id, PredictionMarket.Outcome(1 + (result % 3)));

        uint256 paid;
        for (uint256 i; i < BETTORS; ++i) {
            address who = _bettor(i);
            (PredictionMarket.Stake memory s, uint256 owed) = market.getStake(id, who);
            if (owed == 0) continue;
            require(owed >= s.yes + s.no, "a winner got back less than they bet");
            uint256 before = token.balanceOf(who);
            vm.prank(who);
            market.claim(id);
            require(token.balanceOf(who) - before == owed, "paid a different amount than promised");
            paid += owed;
        }

        require(paid <= total, "paid out more than the pool");
        require(total - paid < BETTORS, "more than rounding dust was left behind");
        require(token.balanceOf(address(market)) >= BETTORS * 10e18, "spent another market's money");
    }

    function _bettor(uint256 i) private pure returns (address) {
        return address(uint160(0xBEEF00 + i));
    }
}
