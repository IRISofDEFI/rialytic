// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @dev The part of Chainlink's price feed interface used here.
interface IPriceFeed {
    function decimals() external view returns (uint8);
    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
    function getRoundData(uint80 id)
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @title Yes or No prediction markets where winners share the pool
/// @notice All bets on a market go into one pool. Winners split it in proportion to their bets.
///
/// Price markets ask if an asset is above a price at a set time. Anyone can settle one, and the
/// contract checks the Chainlink round itself, so nobody can choose the result.
///
/// Event markets cover everything else. The owner reports the result, so bettors trust the owner.
///
/// If a market is not settled in time, or nobody backed the winning side, every bet is refunded.
/// There are no fees, and the owner cannot withdraw bets.
contract PredictionMarket is Ownable2Step {
    using SafeERC20 for IERC20;

    enum Outcome {
        Open,
        Yes,
        No,
        Refund
    }

    struct Market {
        // Zero for event markets.
        IPriceFeed feed;
        uint40 closesAt;
        uint40 resolvesAt;
        Outcome outcome;
        // In the feed's own decimals. Zero for event markets.
        int256 strike;
        uint256 yesPool;
        uint256 noPool;
        // Empty for price markets: their question is fully described by the fields above.
        string question;
    }

    struct Stake {
        uint256 yes;
        uint256 no;
        bool claimed;
    }

    /// @notice Betting on a price must stop this long before the price is read.
    uint256 public constant PRICE_GAP = 1 hours;
    /// @notice A price older than this at the deciding moment is not accepted.
    uint256 public constant MAX_PRICE_AGE = 2 hours;
    /// @notice Time allowed for settling. After this, anyone can turn the market into a refund.
    uint256 public constant SETTLE_WINDOW = 3 days;
    uint256 public constant MIN_BET = 1e18;

    IERC20 public immutable token;

    Market[] private _markets;
    mapping(uint256 marketId => mapping(address bettor => Stake)) private _stakes;

    event MarketCreated(
        uint256 indexed marketId,
        address indexed feed,
        int256 strike,
        uint256 closesAt,
        uint256 resolvesAt,
        string question
    );
    event BetPlaced(uint256 indexed marketId, address indexed bettor, bool yes, uint256 amount);
    event MarketSettled(uint256 indexed marketId, Outcome outcome, int256 price);
    event Claimed(uint256 indexed marketId, address indexed bettor, uint256 amount);

    error NoSuchMarket();
    error BadTimes();
    error BadFeed();
    error BadStrike();
    error EmptyQuestion();
    error BettingClosed();
    error BetTooSmall();
    error NotPriceMarket();
    error NotEventMarket();
    error AlreadySettled();
    error TooEarly();
    error TooLate();
    error WrongRound();
    error StalePrice();
    error BadOutcome();
    error NotSettled();
    error NothingToClaim();
    error CannotRenounce();

    constructor(IERC20 token_, address owner_) Ownable(owner_) {
        token = token_;
    }

    // ---------- creating ----------

    /// @notice Asks "will this feed's price be above `strike` at `resolvesAt`?"
    function createPriceMarket(IPriceFeed feed, int256 strike, uint40 closesAt, uint40 resolvesAt)
        external
        onlyOwner
        returns (uint256 marketId)
    {
        if (address(feed).code.length == 0) revert BadFeed();
        (, int256 answer,, uint256 updatedAt,) = feed.latestRoundData();
        if (answer <= 0 || updatedAt == 0) revert BadFeed();
        if (strike <= 0) revert BadStrike();
        if (uint256(closesAt) + PRICE_GAP > resolvesAt) revert BadTimes();
        return _create(feed, strike, closesAt, resolvesAt, "");
    }

    /// @notice Asks any Yes or No question. The owner reports the result from `resolvesAt`.
    function createEventMarket(string calldata question, uint40 closesAt, uint40 resolvesAt)
        external
        onlyOwner
        returns (uint256 marketId)
    {
        if (bytes(question).length == 0) revert EmptyQuestion();
        if (closesAt > resolvesAt) revert BadTimes();
        return _create(IPriceFeed(address(0)), 0, closesAt, resolvesAt, question);
    }

    function _create(IPriceFeed feed, int256 strike, uint40 closesAt, uint40 resolvesAt, string memory question)
        private
        returns (uint256 marketId)
    {
        if (closesAt <= block.timestamp) revert BadTimes();
        marketId = _markets.length;
        Market storage m = _markets.push();
        m.feed = feed;
        m.strike = strike;
        m.closesAt = closesAt;
        m.resolvesAt = resolvesAt;
        m.question = question;
        emit MarketCreated(marketId, address(feed), strike, closesAt, resolvesAt, question);
    }

    // ---------- betting ----------

    function bet(uint256 marketId, bool yes, uint256 amount) external {
        Market storage m = _get(marketId);
        if (block.timestamp >= m.closesAt) revert BettingClosed();
        if (amount < MIN_BET) revert BetTooSmall();

        Stake storage s = _stakes[marketId][msg.sender];
        if (yes) {
            m.yesPool += amount;
            s.yes += amount;
        } else {
            m.noPool += amount;
            s.no += amount;
        }
        emit BetPlaced(marketId, msg.sender, yes, amount);
        token.safeTransferFrom(msg.sender, address(this), amount);
    }

    // ---------- settling ----------

    /// @notice Settles a price market. Anyone can call it.
    /// @param roundId The Chainlink round that was current at `resolvesAt`. The contract proves
    /// this by checking that the round began by then and the next one came later. Only one round
    /// can pass, so the caller cannot shop for a price they like.
    function settlePrice(uint256 marketId, uint80 roundId) external {
        Market storage m = _get(marketId);
        if (address(m.feed) == address(0)) revert NotPriceMarket();
        _checkCanSettle(m);

        (, int256 price,, uint256 updatedAt,) = m.feed.getRoundData(roundId);
        if (updatedAt == 0 || updatedAt > m.resolvesAt) revert WrongRound();
        (,,, uint256 nextUpdatedAt,) = m.feed.getRoundData(roundId + 1);
        if (nextUpdatedAt <= m.resolvesAt) revert WrongRound(); // also covers a round that isn't there
        if (price <= 0 || m.resolvesAt - updatedAt > MAX_PRICE_AGE) revert StalePrice();

        _settle(m, marketId, price > m.strike ? Outcome.Yes : Outcome.No, price);
    }

    /// @notice Reports an event's result. Use Refund if the event was cancelled or is unclear.
    function settleEvent(uint256 marketId, Outcome outcome) external onlyOwner {
        Market storage m = _get(marketId);
        if (address(m.feed) != address(0)) revert NotEventMarket();
        if (outcome == Outcome.Open) revert BadOutcome();
        _checkCanSettle(m);
        _settle(m, marketId, outcome, 0);
    }

    /// @notice Refunds a market that nobody settled in time. Anyone can call it.
    function refundUnsettled(uint256 marketId) external {
        Market storage m = _get(marketId);
        if (m.outcome != Outcome.Open) revert AlreadySettled();
        if (block.timestamp <= m.resolvesAt + SETTLE_WINDOW) revert TooEarly();
        m.outcome = Outcome.Refund;
        emit MarketSettled(marketId, Outcome.Refund, 0);
    }

    function _checkCanSettle(Market storage m) private view {
        if (m.outcome != Outcome.Open) revert AlreadySettled();
        if (block.timestamp < m.resolvesAt) revert TooEarly();
        if (block.timestamp > m.resolvesAt + SETTLE_WINDOW) revert TooLate();
    }

    function _settle(Market storage m, uint256 marketId, Outcome outcome, int256 price) private {
        // With no winners there is nobody to pay, so everyone gets their bet back.
        if (outcome == Outcome.Yes && m.yesPool == 0) outcome = Outcome.Refund;
        if (outcome == Outcome.No && m.noPool == 0) outcome = Outcome.Refund;
        m.outcome = outcome;
        emit MarketSettled(marketId, outcome, price);
    }

    // ---------- claiming ----------

    function claim(uint256 marketId) external returns (uint256 amount) {
        Market storage m = _get(marketId);
        if (m.outcome == Outcome.Open) revert NotSettled();
        Stake storage s = _stakes[marketId][msg.sender];
        amount = _payout(m, s);
        if (amount == 0) revert NothingToClaim();

        s.claimed = true;
        emit Claimed(marketId, msg.sender, amount);
        token.safeTransfer(msg.sender, amount);
    }

    /// @dev Rounds down, so the payouts can never add up to more than the pool.
    function _payout(Market storage m, Stake storage s) private view returns (uint256) {
        if (s.claimed || m.outcome == Outcome.Open) return 0;
        if (m.outcome == Outcome.Refund) return s.yes + s.no;
        uint256 total = m.yesPool + m.noPool;
        return m.outcome == Outcome.Yes ? Math.mulDiv(s.yes, total, m.yesPool) : Math.mulDiv(s.no, total, m.noPool);
    }

    // ---------- reading ----------

    function marketCount() external view returns (uint256) {
        return _markets.length;
    }

    function getMarket(uint256 marketId) external view returns (Market memory) {
        return _get(marketId);
    }

    /// @notice A page of markets, oldest first.
    function getMarkets(uint256 from, uint256 count) external view returns (Market[] memory page) {
        uint256 length = _markets.length;
        if (from >= length) return page;
        uint256 size = Math.min(count, length - from);
        page = new Market[](size);
        for (uint256 i; i < size; ++i) {
            page[i] = _markets[from + i];
        }
    }

    function getStake(uint256 marketId, address bettor) external view returns (Stake memory stake, uint256 claimable) {
        Market storage m = _get(marketId);
        Stake storage s = _stakes[marketId][bettor];
        return (s, _payout(m, s));
    }

    function _get(uint256 marketId) private view returns (Market storage) {
        if (marketId >= _markets.length) revert NoSuchMarket();
        return _markets[marketId];
    }

    /// @dev Without an owner no event could be settled, so ownership can only be handed over.
    function renounceOwnership() public pure override {
        revert CannotRenounce();
    }
}
