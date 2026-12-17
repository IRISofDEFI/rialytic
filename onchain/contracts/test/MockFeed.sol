// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @dev A Chainlink feed whose rounds the tests can write. Missing rounds return zeros,
/// which is what the live Base Sepolia feeds do.
contract MockFeed {
    struct Round {
        int256 answer;
        uint256 updatedAt;
    }

    uint8 public constant decimals = 8;
    uint80 public latest;
    mapping(uint80 => Round) public rounds;

    function push(int256 answer, uint256 updatedAt) external {
        rounds[++latest] = Round(answer, updatedAt);
    }

    function getRoundData(uint80 id) public view returns (uint80, int256, uint256, uint256, uint80) {
        Round memory r = rounds[id];
        return (id, r.answer, r.updatedAt, r.updatedAt, id);
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return getRoundData(latest);
    }
}
