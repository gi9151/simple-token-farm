const { ethers, upgrades } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer, alice, bob] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // 1) Tokens base//
  const DAppToken = await ethers.getContractFactory("DAppToken");
  const dapp = await DAppToken.deploy(deployer.address);
  await dapp.waitForDeployment();

  const LPToken = await ethers.getContractFactory("LPToken");
  const lp = await LPToken.deploy(deployer.address);
  await lp.waitForDeployment();

  // 2) Proxy UUPS de la farm (se usa V2 como “V1 inicial”)//
  const TokenFarm = await ethers.getContractFactory("TokenFarmV2Upgradeable");
  const farm = await upgrades.deployProxy(
    TokenFarm,
    [await dapp.getAddress(), await lp.getAddress()],
    { kind: "uups", initializer: "initialize" }
  );
  await farm.waitForDeployment();

  console.log("DAppToken:", await dapp.getAddress());
  console.log("LPToken  :", await lp.getAddress());
  console.log("TokenFarm Proxy:", await farm.getAddress());

  // el PROXY sea el owner del DAPP (para mintear en claimRewards)//
  await (await dapp.transferOwnership(await farm.getAddress())).wait();
  console.log("DAppToken owner => TokenFarm Proxy");

  // 4) Mintea LPT a cuentas de prueba//
  const amount = ethers.parseUnits("1000", 18);
  await (await lp.mint(alice.address, amount)).wait();
  await (await lp.mint(bob.address, amount)).wait();
  console.log("Minted 1000 LPT to Alice & Bob");

  // Guarda la dirección del proxy en un JSON para el upgrade//
  const addrs = {
    dapp: await dapp.getAddress(),
    lp: await lp.getAddress(),
    farmProxy: await farm.getAddress(),
  };
  fs.writeFileSync("addresses.json", JSON.stringify(addrs, null, 2));
  console.log("addresses.json guardado:", addrs);
}

main().catch((e) => { console.error(e); process.exit(1); });
