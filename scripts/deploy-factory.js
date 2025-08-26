const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // Deploy implementación (plantilla) de la Farm clonable//
  const Impl = await ethers.getContractFactory("TokenFarmCloneable");
  const impl = await Impl.deploy(); // sin constructor relevante
  await impl.waitForDeployment();
  console.log("TokenFarmCloneable (implementation):", await impl.getAddress());

  // Deploy Factory con la dirección de la implementacion//
  const Factory = await ethers.getContractFactory("TokenFarmFactory");
  const factory = await Factory.deploy(await impl.getAddress());
  await factory.waitForDeployment();
  console.log("TokenFarmFactory:", await factory.getAddress());

  // Guarda direcciones//
  const addrs = {
    farmImpl: await impl.getAddress(),
    factory: await factory.getAddress(),
  };
  fs.writeFileSync("factory-addresses.json", JSON.stringify(addrs, null, 2));
  console.log("factory-addresses.json", addrs);
}

main().catch((e) => { console.error(e); process.exit(1); });
