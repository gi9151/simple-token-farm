async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying LPToken with account:", deployer.address);

  const LPToken = await ethers.getContractFactory("LPToken");
  const lp = await LPToken.deploy(deployer.address); // owner inicial//
  await lp.waitForDeployment();

  console.log("LPToken deployed at:", await lp.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
