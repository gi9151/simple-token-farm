// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "./TokenFarmV2Upgradeable.sol";

// Versión V3 para demostrar upgrade //
contract TokenFarmV3Upgradeable is TokenFarmV2Upgradeable {

    uint256 public versionNumber;

    event VersionUpdated(uint256 value);

    // Nueva funcion //
    function setVersionNumber(uint256 value) external onlyOwner {
        versionNumber = value;
        emit VersionUpdated(value);
    }
}

