const { ethers, network } = require("hardhat");

const toWei = (v) => ethers.parseUnits(v, 18);

// Mina n bloques vacíos (para simular tiempo/recompensas)//
async function mineBlocks(n) {
  await network.provider.send("hardhat_mine", ["0x" + n.toString(16)]);
}

// Fixture de despliegue para tests: LP, DAPP, Farm + ownership + fondos mock//
async function deployFixture() {
  const [deployer, alice, bob, carol] = await ethers.getSigners();

  const LPToken = await ethers.getContractFactory("LPToken");
  const lp = await LPToken.deploy(deployer.address);
  await lp.waitForDeployment();

  const DAppToken = await ethers.getContractFactory("DAppToken");
  const dapp = await DAppToken.deploy(deployer.address);
  await dapp.waitForDeployment();

  const TokenFarm = await ethers.getContractFactory("TokenFarm");
  const farm = await TokenFarm.deploy(await dapp.getAddress(), await lp.getAddress());
  await farm.waitForDeployment();

  // La Farm debe poder mintear DAPP//
  await (await dapp.transferOwnership(await farm.getAddress())).wait();

  // Fondos de LPT para pruebas//
  await (await lp.mint(alice.address, toWei("1000"))).wait();
  await (await lp.mint(bob.address,   toWei("1000"))).wait();
  await (await lp.mint(carol.address, toWei("1000"))).wait();

  return { deployer, alice, bob, carol, lp, dapp, farm, toWei, mineBlocks };
}

module.exports = { toWei, mineBlocks, deployFixture };

