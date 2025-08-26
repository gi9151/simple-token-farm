const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { ethers, network } = require("hardhat");

const toWei = (v) => ethers.parseUnits(v, 18);
async function mineBlocks(n) {
  await network.provider.send("hardhat_mine", ["0x" + n.toString(16)]);
}

async function deployFixture() {
  const [deployer, alice] = await ethers.getSigners();

  const LPToken = await ethers.getContractFactory("LPToken");
  const lp = await LPToken.deploy(deployer.address);
  await lp.waitForDeployment();

  const DAppToken = await ethers.getContractFactory("DAppToken");
  const dapp = await DAppToken.deploy(deployer.address);
  await dapp.waitForDeployment();

  const TokenFarm = await ethers.getContractFactory("TokenFarm");
  const farm = await TokenFarm.deploy(await dapp.getAddress(), await lp.getAddress());
  await farm.waitForDeployment();

  await (await dapp.transferOwnership(await farm.getAddress())).wait();

  await (await lp.mint(alice.address, toWei("1000"))).wait();

  return { deployer, alice, lp, dapp, farm };
}

describe("para el bonus 4: recompensa variable por bloque", function () {
  it("tiene rewardPerBlock por defecto en 1e18 y rango editable", async () => {
    const { farm } = await loadFixture(deployFixture);
    expect(await farm.rewardPerBlock()).to.equal(toWei("1")); // 1e18//
    // defaults del rango//
    expect(await farm.minRewardPerBlock()).to.equal(0n);
    expect(await farm.maxRewardPerBlock()).to.equal(ethers.parseUnits("100", 18));
  });

  it("solo owner puede setRewardPerBlock y setRewardBounds", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).setRewardPerBlock(toWei("2"))).to.be.revertedWith("Not owner");
    await expect(farm.connect(alice).setRewardBounds(0, toWei("50"))).to.be.revertedWith("Not owner");
  });

  it("setRewardPerBlock valida rango", async () => {
    const { farm } = await loadFixture(deployFixture);
    // fuera de rango superior//
    await expect(farm.setRewardPerBlock(toWei("1000"))).to.be.revertedWith("reward out of range");
    // dentro de rango//
    await expect(farm.setRewardPerBlock(toWei("2")))
      .to.emit(farm, "RewardPerBlockUpdated")
      .withArgs(toWei("2"));
    expect(await farm.rewardPerBlock()).to.equal(toWei("2"));
  });

  it("setRewardBounds actualiza rango y ajusta reward si queda fuera", async () => {
    const { farm } = await loadFixture(deployFixture);
    // Pone reward actual en 3//
    await farm.setRewardPerBlock(toWei("3"));
    // Ajusta rango que deja fuera al 3 -> se recorta a 2 y emite evento//
    await expect(farm.setRewardBounds(toWei("1"), toWei("2")))
      .to.emit(farm, "RewardBoundsUpdated")
      .withArgs(toWei("1"), toWei("2"));
    expect(await farm.rewardPerBlock()).to.equal(toWei("2"));
  });

  it("cambia el ritmo de acumulación (delta con reward x2)", async () => {
    const { alice, lp, farm } = await loadFixture(deployFixture);

    // usuario Alice stakea 100//
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));

    // Ejemplo: si pasan 5 bloques, se entrega 1 DAPP por bloque//
    await mineBlocks(5);
    await farm.distributeRewardsAll();
    const p0 = await farm.pendingRewards(alice.address);

    // Calcula la diferencia despues de 3 bloques, con 1 DAPP de recompensa por bloque//
    await mineBlocks(3);
    await farm.distributeRewardsAll();
    const p1 = await farm.pendingRewards(alice.address);
    const delta1 = p1 - p0; // Aproximadamente 3 DAPP (usando 18 decimales del token)//

    // duplica reward a 2
    await farm.setRewardPerBlock(toWei("2"));

    // Para que el # de bloques “efectivos” sea igual al tramo anterior (4)//
    // 1 bloque (setReward) + 2 minados + 1 (distribute) = 4//
    await mineBlocks(2);
    await farm.distributeRewardsAll();

    const p2 = await farm.pendingRewards(alice.address);
    const delta2 = p2 - p1;

    expect(delta2).to.equal(delta1 * 2n);
 
});
});
