// scripts/deploy-farm.js
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying TokenFarm with account:", deployer.address);

  // ⚠️ Reemplaza estas direcciones por las que obtengas al desplegar DAPP y LP.
  const DAPP_ADDR = "0xE7b4Cf2728674b0AEa16D900e6D157BbF7647057";
  const LP_ADDR   = "0xadD645d593283544f02130797Ff3263018a611Dd";

  const TokenFarm = await ethers.getContractFactory("TokenFarm");
  const farm = await TokenFarm.deploy(DAPP_ADDR, LP_ADDR);
  await farm.waitForDeployment();

  console.log("TokenFarm deployed at:", await farm.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
