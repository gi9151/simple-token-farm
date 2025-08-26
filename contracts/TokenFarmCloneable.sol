// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";

import "./DAppToken.sol";
import "./LPToken.sol";

contract TokenFarmCloneable is Initializable, OwnableUpgradeable {

    string public name;
    DAppToken public dappToken;
    LPToken   public lpToken;

    //fees//
    uint16  public feeBps;         // ej. 100 = 1%//
    address public feeCollector;   // donde se retiran fees//
    uint256 public feeAccrued;     // DAPP acumulados como comision//

    // recompensa //
    uint256 public rewardPerBlock;
    uint256 public minRewardPerBlock;
    uint256 public maxRewardPerBlock;

    uint256 public totalStakingBalance;
    address[] public stakers;

    struct UserInfo {
        uint256 balance;
        uint256 checkpoint;
        uint256 pending;
        bool hasStaked;
        bool isStaking;
    }
    mapping(address => UserInfo) private users;

    // Eventos //
    event Deposit(address indexed user, uint256 amount);
    event Withdraw(address indexed user, uint256 amount);
    event RewardsClaimed(address indexed user, uint256 amount);
    event RewardsDistributed(address indexed user, uint256 amount, uint256 blocksPassed);
    event RewardsDistributedAll(uint256 active);
    event RewardPerBlockUpdated(uint256 newRewardPerBlock);
    event RewardBoundsUpdated(uint256 newMin, uint256 newMax);
    event FeeBpsUpdated(uint16 newFeeBps);
    event FeeCollectorUpdated(address newCollector);
    event FeesWithdrawn(address indexed to, uint256 amount);

    // Inicializador (clones) //
    function initialize(DAppToken _dapp, LPToken _lp, string memory farmName, address owner_)
        public
        initializer
    {
        __Ownable_init(owner_); 
        name = bytes(farmName).length == 0 ? "Proportional Token Farm (Clone)" : farmName;

        dappToken = _dapp;
        lpToken   = _lp;

    // valores inicailes//
        minRewardPerBlock = 0;
        maxRewardPerBlock = 100e18;
        rewardPerBlock    = 1e18;

        feeBps       = 0;
        feeCollector = owner();
    }


    function setRewardPerBlock(uint256 newReward) external onlyOwner {
        require(newReward >= minRewardPerBlock && newReward <= maxRewardPerBlock, "reward out of range");
        rewardPerBlock = newReward;
        emit RewardPerBlockUpdated(newReward);
    }

    function setRewardBounds(uint256 newMin, uint256 newMax) external onlyOwner {
        require(newMin <= newMax, "min > max");
        minRewardPerBlock = newMin;
        maxRewardPerBlock = newMax;
        emit RewardBoundsUpdated(newMin, newMax);

        if (rewardPerBlock < newMin) {
            rewardPerBlock = newMin;
            emit RewardPerBlockUpdated(rewardPerBlock);
        } else if (rewardPerBlock > newMax) {
            rewardPerBlock = newMax;
            emit RewardPerBlockUpdated(rewardPerBlock);
        }
    }

    function setFeeBps(uint16 newFeeBps) external onlyOwner {
        require(newFeeBps <= 10_000, "fee > 100%");
        feeBps = newFeeBps;
        emit FeeBpsUpdated(newFeeBps);
    }

    function setFeeCollector(address newCollector) external onlyOwner {
        require(newCollector != address(0), "zero collector");
        feeCollector = newCollector;
        emit FeeCollectorUpdated(newCollector);
    }

    function withdrawFees(uint256 amount) external onlyOwner {
        require(amount > 0 && amount <= feeAccrued, "invalid amount");
        feeAccrued -= amount;
        dappToken.transfer(feeCollector, amount);
        emit FeesWithdrawn(feeCollector, amount);
    }

    function pendingRewardsOf(address account) external view returns (uint256) {
         return users[account].pending; 
         }
    function stakingBalanceOf(address account) external view returns (uint256) { 
        return users[account].balance; 
        }
    function checkpointOf(address account) external view returns (uint256) { 
        return users[account].checkpoint;
         }
    function isStaking(address account) external view returns (bool) {
         return users[account].isStaking; 
         }
    function hasStaked(address account) external view returns (bool) {
         return users[account].hasStaked; 
         }


    function deposit(uint256 _amount) external {
        require(_amount > 0, "amount = 0");
        UserInfo storage u = users[msg.sender];

        if (u.checkpoint != 0 && u.isStaking) {
            _distributeRewards(msg.sender, u);
        } else {
            u.checkpoint = block.number;
        }

        lpToken.transferFrom(msg.sender, address(this), _amount);
        u.balance += _amount;
        totalStakingBalance += _amount;

        if (!u.hasStaked) {
            stakers.push(msg.sender);
            u.hasStaked = true;
        }
        u.isStaking = true;

        emit Deposit(msg.sender, _amount);
    }

    function withdraw() external {
        UserInfo storage u = users[msg.sender];
        require(u.isStaking, "Not staking");
        uint256 balance = u.balance;
        require(balance > 0, "nothing to withdraw");

        _distributeRewards(msg.sender, u);

        u.balance = 0;
        totalStakingBalance -= balance;
        u.isStaking = false;

        lpToken.transfer(msg.sender, balance);
        emit Withdraw(msg.sender, balance);
    }

    function claimRewards() external {
        UserInfo storage u = users[msg.sender];
        uint256 pendingAmount = u.pending;
        require(pendingAmount > 0, "no rewards");

        u.pending = 0; // efectos antes de interacciones//
        uint256 fee = (pendingAmount * feeBps) / 10_000;
        uint256 net = pendingAmount - fee;

        if (fee > 0) {
            feeAccrued += fee;
            dappToken.mint(address(this), fee);
        }
        dappToken.mint(msg.sender, net);

        emit RewardsClaimed(msg.sender, net);
    }

        function distributeRewardsAll() external onlyOwner {
        uint256 len = stakers.length;             
        uint256 totalStake = totalStakingBalance; 
        uint256 active;                           

        for (uint256 i = 0; i < len; ) {
            address user = stakers[i];
            UserInfo storage u = users[user];

            if (u.isStaking) {
                bool effective = (
                    u.checkpoint != 0 &&
                    u.balance != 0 &&
                    totalStake != 0 &&
                    block.number > u.checkpoint
                );

                _distributeRewards(user, u);

                if (effective) {
                    unchecked { active++; }
                }
            }

            unchecked { i++; } 
        }

        emit RewardsDistributedAll(active);
    }

    function _distributeRewards(address beneficiary, UserInfo storage u) private {
        uint256 last = u.checkpoint;

        if (last == 0) {
            u.checkpoint = block.number;
            return;
        }

        if (u.balance == 0 || totalStakingBalance == 0) {
            u.checkpoint = block.number;
            return;
        }

        uint256 blocksPassed = block.number - last;
        if (blocksPassed == 0) {
            return;
        }

        uint256 share = (u.balance * 1e18) / totalStakingBalance;
        uint256 reward = (rewardPerBlock * blocksPassed * share) / 1e18;

        u.pending += reward;
        u.checkpoint = block.number;

        emit RewardsDistributed(beneficiary, reward, blocksPassed);
    }
}
