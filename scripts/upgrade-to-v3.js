const { ethers, upgrades } = require("hardhat");
const fs = require("fs");

async function main() {
  const { farmProxy } = JSON.parse(fs.readFileSync("addresses.json", "utf8"));
  console.log("Upgrading proxy at:", farmProxy);

  const TokenFarmV3 = await ethers.getContractFactory("TokenFarmV3Upgradeable");
  const farmV3 = await upgrades.upgradeProxy(farmProxy, TokenFarmV3);

  console.log("Proxy upgraded. Address (unchanged):", await farmV3.getAddress());

  // demo: usar la nueva funcion//
  const tx = await farmV3.setVersionNumber(123);
  await tx.wait();

  const v = await farmV3.versionNumber();
  console.log("versionNumber:", v.toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
