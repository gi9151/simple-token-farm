const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { deployFixture, toWei, mineBlocks } = require("./helpers");

describe("TokenFarm - Validaciones y errores", function () {
  it("deposit(0) revierte", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).deposit(0)).to.be.revertedWith("amount = 0");
  });

  it("claimRewards sin recompensas revierte", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).claimRewards()).to.be.revertedWith("no rewards");
  });

  it("withdraw sin stake revierte por onlyStaker", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).withdraw()).to.be.revertedWith("Not staking");
  });

  it("checkpoint avanza aun si no hay total stake", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    // No hay stake -> distributeRewardsAll debe avanzar checkpoints sin errores (no emite nada relevante)//
    // Llamamos como owner (deployer es owner en la fixture)//
    await expect(farm.distributeRewardsAll()).to.emit(farm, "RewardsDistributedAll");
  });

  it("claim después de generar pendientes funciona y deja pendientes en 0", async () => {
    const { alice, lp, dapp, farm } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));

    await mineBlocks(5);
    await farm.distributeRewardsAll();

    const pending = await farm.pendingRewards(alice.address);
    expect(pending).to.be.gt(0n);

    const balBefore = await dapp.balanceOf(alice.address);
    await farm.connect(alice).claimRewards();
    const balAfter = await dapp.balanceOf(alice.address);

    expect(balAfter - balBefore).to.equal(pending);
    expect(await farm.pendingRewards(alice.address)).to.equal(0n);
  });
});
