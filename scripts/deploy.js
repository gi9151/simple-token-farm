const { ethers } = require("hardhat");

async function main() {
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

  // La Farm será la dueña del DAPP para poder mintear recompensas
  await (await dapp.transferOwnership(await farm.getAddress())).wait();

  // Mintea LPT a cuentas de prueba
  const amount = ethers.parseUnits("1000", 18);
  await (await lp.mint(alice.address, amount)).wait();
  await (await lp.mint(bob.address, amount)).wait();

  console.log("LPToken:", await lp.getAddress());
  console.log("DAppToken:", await dapp.getAddress());
  console.log("TokenFarm:", await farm.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });
