// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import "./TokenFarmCloneable.sol";
import "./DAppToken.sol";
import "./LPToken.sol";

contract TokenFarmFactory {
    address public immutable implementation; 
    address public owner;

    // indexado por creador//
    mapping(address => address[]) public farmsByCreator;
    address[] public allFarms;

    event FarmCreated(address indexed creator, address indexed farm, address dapp, address lp);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address _implementation) {
        require(_implementation != address(0), "impl=0");
        implementation = _implementation;
        owner = msg.sender;
    }

    function transferFactoryOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "newOwner=0");
        owner = newOwner;
    }

    function createFarm(
        DAppToken dapp,
        LPToken lp,
        string memory farmName
    ) external returns (address farm) {
        //clonar//
        farm = Clones.clone(implementation);

        //inicializar//
        TokenFarmCloneable(farm).initialize(dapp, lp, farmName, msg.sender);

        // contabilidad//
        farmsByCreator[msg.sender].push(farm);
        allFarms.push(farm);

        emit FarmCreated(msg.sender, farm, address(dapp), address(lp));
    }

    function getFarmsByCreator(address creator) external view returns (address[] memory) {
        return farmsByCreator[creator];
    }

    function getAllFarms() external view returns (address[] memory) {
        return allFarms;
    }
}
