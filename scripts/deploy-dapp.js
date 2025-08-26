async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying DAppToken with account:", deployer.address);

  const DAppToken = await ethers.getContractFactory("DAppToken");
  const dapp = await DAppToken.deploy(deployer.address); // owner inicial
  await dapp.waitForDeployment();

  console.log("DAppToken deployed at:", await dapp.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


