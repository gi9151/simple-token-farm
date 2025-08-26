const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Upgrade UUPS: TokenFarmV2 -> V3", function () {
  it("mantiene estado y expone nueva lógica después del upgrade", async () => {
    const [deployer] = await ethers.getSigners();

    // 1) Deploy tokens base
    const DAppToken = await ethers.getContractFactory("DAppToken");
    const dapp = await DAppToken.deploy(deployer.address); await dapp.waitForDeployment();

    const LPToken = await ethers.getContractFactory("LPToken");
    const lp = await LPToken.deploy(deployer.address); await lp.waitForDeployment();

    // 2) Deploy proxy (V2)
    const V2 = await ethers.getContractFactory("TokenFarmV2Upgradeable");
    const farmV2 = await upgrades.deployProxy(V2, [await dapp.getAddress(), await lp.getAddress()], {
      kind: "uups",
      initializer: "initialize",
    });
    await farmV2.waitForDeployment();

    const proxyAddr = await farmV2.getAddress();

    await (await dapp.transferOwnership(proxyAddr)).wait();

    // Deja estado previo (p. ej. feeBps=100)//
    await farmV2.setFeeBps(100);
    expect(await farmV2.feeBps()).to.equal(100);

    //Upgrade a V3 (misma dirección)//
    const V3 = await ethers.getContractFactory("TokenFarmV3Upgradeable");
    const farmV3 = await upgrades.upgradeProxy(proxyAddr, V3);

    // Dirección del proxy no cambia//
    expect(await farmV3.getAddress()).to.equal(proxyAddr);

    expect(await farmV3.feeBps()).to.equal(100);

    await farmV3.setVersionNumber(123);
    expect(await farmV3.versionNumber()).to.equal(123n);
  });
});
