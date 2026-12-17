// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title Rialytic test token
/// @notice Play money for the prediction markets. Anyone can claim it for free, so it has no value.
contract TestToken is ERC20 {
    uint256 public constant CLAIM_AMOUNT = 1_000e18;
    uint256 public constant CLAIM_WAIT = 1 days;

    /// @notice When each wallet can claim again. Zero means now.
    mapping(address wallet => uint256 time) public nextClaimAt;

    error ClaimTooSoon(uint256 nextClaimAt);

    constructor() ERC20("Rialytic Test Token", "tRIAL") {}

    function claim() external {
        uint256 next = nextClaimAt[msg.sender];
        if (block.timestamp < next) revert ClaimTooSoon(next);
        nextClaimAt[msg.sender] = block.timestamp + CLAIM_WAIT;
        _mint(msg.sender, CLAIM_AMOUNT);
    }
}
