// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "./DAppToken.sol";
import "./LPToken.sol";

//title Proportional Token Farm (Upgradeable, V2 con fee)//
//Granja de staking con recompensas proporcionales + fee, en proxy UUPS//
contract TokenFarmV2Upgradeable is Initializable, OwnableUpgradeable, UUPSUpgradeable {
    // Eventos //
    event Deposit(address indexed user, uint256 amount);
    event Withdraw(address indexed user, uint256 amount);
    event RewardsClaimed(address indexed user, uint256 amount);
    event RewardsDistributed(address indexed user, uint256 reward, uint256 blocksPassed);
    event RewardsDistributedAll(uint256 stakerCount);
    event RewardPerBlockUpdated(uint256 newRewardPerBlock);
    event RewardBoundsUpdated(uint256 newMin, uint256 newMax);
    event FeeBpsUpdated(uint16 newFeeBps);
    event FeeCollectorUpdated(address newCollector);
    event FeesWithdrawn(address indexed to, uint256 amount);

    //para bonus 2 se reemplaza los mappings por un struct UserInfo//
    struct UserInfo {
        uint256 balance;
        uint256 checkpoint;
        uint256 pending;
        bool hasStaked;
        bool isStaking;
    }
    // estado//
    string public name;
    DAppToken public dappToken;
    LPToken public lpToken;
    // Recompensa por bloque y rango//
    uint256 public rewardPerBlock;
    uint256 public minRewardPerBlock;
    uint256 public maxRewardPerBlock;
    // Staking//
    uint256 public totalStakingBalance;
    address[] public stakers;
    mapping(address => UserInfo) private users;
    uint16 public feeBps;        // 100 = 1%//
    address public feeCollector; // destino de fees//
    uint256 public feeAccrued;   // DAPP acumulados como comision//

    // Modifier// 
    modifier onlyStaker() { 
        require(users[msg.sender].isStaking, "Not staking");
         _; }

      // inicializadores //
    function initialize(DAppToken _dapp, LPToken _lp) public initializer {
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();

        name = "Proportional Token Farm (V2)";
        dappToken = _dapp;
        lpToken = _lp;

        minRewardPerBlock = 0;
        maxRewardPerBlock = 100e18;
        rewardPerBlock    = 1e18;

        feeBps = 0;
        feeCollector = owner();
    }

    function initializeV2() public reinitializer(2) {
        if (feeCollector == address(0)) feeCollector = owner();
    }

    //Deposita tokens LP para staking//
    function deposit(uint256 _amount) external {
        require(_amount > 0, "amount = 0");
        UserInfo storage u = users[msg.sender];
       // Si ya tenia checkpoint y esta stakeando, acumula recompensas previas//
        if (u.checkpoint != 0 && u.isStaking) {
            _distributeRewards(msg.sender, u);
        } else {
          // primer staking: inicializa el chekpoint//
            u.checkpoint = block.number;
        }
          //mueve LPT a la farm//
        lpToken.transferFrom(msg.sender, address(this), _amount);
          // actualiza el estado//
        u.balance += _amount;
        totalStakingBalance += _amount;

        if (!u.hasStaked) { stakers.push(msg.sender); u.hasStaked = true; }
        u.isStaking = true;

        emit Deposit(msg.sender, _amount);
    }
    // retira el total del stake en LP (las recompensas pendientes se pueden reclamar luego)//
    function withdraw() external onlyStaker {
        UserInfo storage u = users[msg.sender];
        uint256 balance = u.balance; 
        require(balance > 0, "nothing to withdraw");
    // acumula recompensas pendientes antes de tocar saldos//
        _distributeRewards(msg.sender, u);

        u.balance = 0;
        totalStakingBalance -= balance;
        u.isStaking = false;

        lpToken.transfer(msg.sender, balance);
        emit Withdraw(msg.sender, balance);
    }

    //reclama la recompensas pendientes antes de tocar saldos//
    //la farm debe ser owner del DAppToken//
    function claimRewards() external {
        UserInfo storage u = users[msg.sender];
        uint256 pendingAmount = u.pending; 
        require(pendingAmount > 0, "no rewards");

        u.pending = 0; // efectos antes de iteracciones//
       //calcula fee//
        uint256 fee = (pendingAmount * feeBps) / 10_000;
        uint256 net = pendingAmount - fee;
       // acumula fee en el contrato; mintea todoal contrato y luego enviamos neto al usuario//
        if (fee > 0) {
            feeAccrued += fee;
            dappToken.mint(address(this), fee);
        }
        //minteo neto directo al usuario//
        dappToken.mint(msg.sender, net);

        emit RewardsClaimed(msg.sender, net);
    }

    // cambia la recompensa por bloque dentro del rango permitido//
    function setRewardPerBlock(uint256 newReward) external onlyOwner {
        require(newReward >= minRewardPerBlock && newReward <= maxRewardPerBlock, "reward out of range");
        rewardPerBlock = newReward;
        emit RewardPerBlockUpdated(newReward);
    }

    //actualiza el rango permitido para la recompensa por bloque//
    //si el reward actual queda fuera del rango nuevo, se ajusta al borde mas cercano//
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
             emit RewardPerBlockUpdated(rewardPerBlock); }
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

    // Recalcula y acumula recompensas de todos los stakers activos,
    // avanzando su checkpoint, y cuenta cuántos realmente recibieron reward efectiva//
    function distributeRewardsAll() external onlyOwner {
        uint256 len = stakers.length;  //cache length//
        uint256 totalStake = totalStakingBalance; //cache total//
        uint256 active;        // cuantos realmente tuvieron recompensa efectiva//

        for (uint256 i = 0; i < len; ) {
            address user = stakers[i];
            UserInfo storage u = users[user];

            if (u.isStaking) {
            //verifica si el usuario resalmente tiene recompensas pendientes en este bloque//    
                bool effective = (
                    u.checkpoint != 0 &&
                    u.balance != 0 &&
                    totalStake != 0 &&
                    block.number > u.checkpoint
                );
            // siempre actualiza checkpoint del staker activo//   
                _distributeRewards(user, u);
                if (effective) { unchecked { active++; } }
            }
            unchecked { ++i; } 
        }
        //emite la cantidad de stakers que realmente acumularon reward en esta pasada//
        emit RewardsDistributedAll(active);
    }

    // helpers de solo lectura//
    function pendingRewards(address account) external view returns (uint256) {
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

     function _authorizeUpgrade (address) internal override onlyOwner {}     

    // calcula y acumula recompensas del "beneficiary" desde su ultimo checkpoint//
    // reparte rewardsPerBlock * bloques * (stakeUser / totalStake)//
    function _distributeRewards(address beneficiary, UserInfo storage u) private {
        uint256 last = u.checkpoint;
     // sin checkpoint previo -> inicializa y sale//
        if (last == 0) {
            u.checkpoint = block.number;
            return;    
        }
     // si no hay stake o total, solo avanza chekpoint//
        if (u.balance == 0 || totalStakingBalance == 0) { 
            u.checkpoint = block.number;
            return; 
        }
         
        uint256 blocksPassed = block.number - last;
        if (blocksPassed == 0) {
        return; 
        } 
       // share con precision 1e18//
        uint256 share = (u.balance * 1e18) / totalStakingBalance;
        uint256 reward = (rewardPerBlock * blocksPassed * share) / 1e18;

        u.pending += reward;
        u.checkpoint = block.number;

        emit RewardsDistributed(beneficiary, reward, blocksPassed);
    }
}



