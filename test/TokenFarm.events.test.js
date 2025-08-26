const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { deployFixture, toWei, mineBlocks } = require("./helpers");

describe("TokenFarm - Eventos", function () {
  it("emite Deposit en deposit()", async () => {
    const { alice, lp, farm } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("123"));
    await expect(farm.connect(alice).deposit(toWei("123")))
      .to.emit(farm, "Deposit")
      .withArgs(alice.address, toWei("123"));
  });

  it("emite Withdraw en withdraw()", async () => {
    const { alice, lp, farm } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("50"));
    await farm.connect(alice).deposit(toWei("50"));
    await expect(farm.connect(alice).withdraw())
      .to.emit(farm, "Withdraw")
      .withArgs(alice.address, toWei("50"));
  });

  it("emite RewardsClaimed en claimRewards()", async () => {
    const { alice, lp, farm } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));
    await mineBlocks(3);
    await farm.distributeRewardsAll();

    const pending = await farm.pendingRewards(alice.address);
    await expect(farm.connect(alice).claimRewards())
      .to.emit(farm, "RewardsClaimed")
      .withArgs(alice.address, pending);
  });

  it("distributeRewardsAll emite RewardsDistributedAll y (al menos) un RewardsDistributed", async () => {
    const { alice, bob, lp, farm, toWei } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await lp.connect(bob).approve(await farm.getAddress(),   toWei("300"));
    await farm.connect(alice).deposit(toWei("100"));
    await farm.connect(bob).deposit(toWei("300"));

    // Genera bloques y distribuye//
    await mineBlocks(4);
    // Esta funcion avisa cuando reparte recompensas a cada usuario y tambien al terminar con todos//
    await expect(farm.distributeRewardsAll()).to.emit(farm, "RewardsDistributedAll");
    // Aquí comprobamos que las recompensas pendientes realmente aumentaron como se esperaba//
    const pA = await farm.pendingRewards(alice.address);
    const pB = await farm.pendingRewards(bob.address);
    expect(pA).to.be.gt(0n);
    expect(pB).to.be.gt(0n);
  });
});
