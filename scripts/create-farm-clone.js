const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const { factory } = JSON.parse(fs.readFileSync("factory-addresses.json", "utf8"));
  const [creator, alice, bob] = await ethers.getSigners();

  const DAppToken = await ethers.getContractFactory("DAppToken");
  const dapp = await DAppToken.deploy(creator.address);
  await dapp.waitForDeployment();

  const LPToken = await ethers.getContractFactory("LPToken");
  const lp = await LPToken.deploy(creator.address);
  await lp.waitForDeployment();

  // Crea el clon//
  const factoryCtr = await ethers.getContractAt("TokenFarmFactory", factory);
  const tx = await factoryCtr.connect(creator).createFarm(dapp.target, lp.target, "Farm LPT/DAPP #1");
  const rcpt = await tx.wait();

  const ev = rcpt.logs.find(l => l.fragment?.name === "FarmCreated");
  const farmAddr = ev?.args?.farm ?? "UNKNOWN";
  console.log("New Farm Clone:", farmAddr);


  console.log("DAppToken owner => farm clone");

  // demo mintea LPT a (usuario Alice/ usuario Bob) //
  const amount = ethers.parseUnits("1000", 18);
  await (await lp.mint(alice.address, amount)).wait();
  await (await lp.mint(bob.address, amount)).wait();
  console.log("Minted LPT to Alice & Bob");
}

main().catch((e) => { console.error(e); process.exit(1); });
