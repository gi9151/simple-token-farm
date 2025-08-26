const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { deployFixture, toWei } = require("./helpers");

describe("TokenFarm - Modifiers", function () {
  it("solo el owner puede llamar distributeRewardsAll()", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).distributeRewardsAll()).to.be.revertedWith("Not owner");
  });

  it("solo stakers pueden withdraw()", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).withdraw()).to.be.revertedWith("Not staking");
  });

  it("flujo feliz de staker permite withdraw()", async () => {
    const { alice, lp, farm } = await loadFixture(deployFixture);
    await lp.connect(alice).approve(await farm.getAddress(), toWei("50"));
    await farm.connect(alice).deposit(toWei("50"));
    await expect(farm.connect(alice).withdraw()).to.emit(farm, "Withdraw").withArgs(alice.address, toWei("50"));
  });
});
