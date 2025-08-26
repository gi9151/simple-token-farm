const { expect } = require("chai");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { ethers, network } = require("hardhat");

const toWei = (v) => ethers.parseUnits(v, 18);
async function mineBlocks(n) {
  await network.provider.send("hardhat_mine", ["0x" + n.toString(16)]);
}

async function deployFixture() {
  const [deployer, alice, bob] = await ethers.getSigners();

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
  await (await lp.mint(bob.address,   toWei("1000"))).wait();

  return { deployer, alice, bob, lp, dapp, farm };
}

describe("TokenFarm - Bonus 5: fee en claim + retiro", function () {
  it("setFeeBps / setFeeCollector solo owner", async () => {
    const { alice, farm } = await loadFixture(deployFixture);
    await expect(farm.connect(alice).setFeeBps(100)).to.be.revertedWith("Not owner");
    await expect(farm.connect(alice).setFeeCollector(alice.address)).to.be.revertedWith("Not owner");
  });

  it("aplica fee en claim y permite retirar fees", async () => {
    const { deployer, alice, dapp, lp, farm } = await loadFixture(deployFixture);

    // configura fee = 5% //
    await farm.setFeeBps(500);

    // usuario Alice stakea//
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));

    // genera recompensas//
    await mineBlocks(4);
    await farm.distributeRewardsAll();

    const pending = await farm.pendingRewards(alice.address);
    expect(pending).to.be.gt(0n);

    // claim: recibirá 95%, el 5% se quedara en el contrato//
    const fee = (pending * 500n) / 10_000n;
    const net = pending - fee;

    const balUserBefore = await dapp.balanceOf(alice.address);
    const balFarmBefore = await dapp.balanceOf(await farm.getAddress());

    await farm.connect(alice).claimRewards();

    const balUserAfter = await dapp.balanceOf(alice.address);
    const balFarmAfter = await dapp.balanceOf(await farm.getAddress());
    const feeAccrued = await farm.feeAccrued();

    expect(balUserAfter - balUserBefore).to.equal(net);
    // el contrato recibio el fee vía mint//
    expect(balFarmAfter - balFarmBefore).to.equal(fee);
    expect(feeAccrued).to.equal(fee);

    // owner retira el fee al feeCollector (por defecto el owner)//
    const collector = await farm.feeCollector();
    const balCollectorBefore = await dapp.balanceOf(collector);
    await farm.withdrawFees(fee);
    const balCollectorAfter = await dapp.balanceOf(collector);

    expect(balCollectorAfter - balCollectorBefore).to.equal(fee);
    expect(await farm.feeAccrued()).to.equal(0n);
  });

  it("no permite fee > 100% ni collector cero", async () => {
    const { farm } = await loadFixture(deployFixture);
    await expect(farm.setFeeBps(10001)).to.be.revertedWith("fee > 100%");
    await expect(farm.setFeeCollector(ethers.ZeroAddress)).to.be.revertedWith("zero collector");
  });
});
