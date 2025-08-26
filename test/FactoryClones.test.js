const { expect } = require("chai");
const { ethers, network } = require("hardhat");

// mina n bloques "vacios"//
async function mineBlocks(n) {
  await network.provider.send("hardhat_mine", ["0x" + n.toString(16)]);
}

describe("TokenFarmFactory + Clones (mínimo)", function () {
  let deployer, alice, bob;
  let dapp, lp, impl, factory;
  const toWei = (v) => ethers.parseUnits(v, 18);

  beforeEach(async () => {
    [deployer, alice, bob] = await ethers.getSigners();

    // Deploy implementación (plantilla) de la Farm clonable//
    const Impl = await ethers.getContractFactory("TokenFarmCloneable");
    impl = await Impl.deploy();
    await impl.waitForDeployment();

    // Deploy Factory con la implementacion//
    const Factory = await ethers.getContractFactory("TokenFarmFactory");
    factory = await Factory.deploy(await impl.getAddress());
    await factory.waitForDeployment();

    // Deploy de tokens //
    const DAppToken = await ethers.getContractFactory("DAppToken");
    dapp = await DAppToken.deploy(deployer.address);
    await dapp.waitForDeployment();

    const LPToken = await ethers.getContractFactory("LPToken");
    lp = await LPToken.deploy(deployer.address);
    await lp.waitForDeployment();
  });

  it("crea un clon y permite depositar, acumular y reclamar recompensas", async () => {
    // crear un clon via factory//
    const farmName = "Farm LPT/DAPP #1";
    await expect(factory.createFarm(dapp.target, lp.target, farmName))
      .to.emit(factory, "FarmCreated");

    // recuperar la dirección del clon recien creado//
    const farms = await factory.getFarmsByCreator(deployer.address);
    expect(farms.length).to.equal(1);
    const farmAddr = farms[0];

    // instanciar el clon//
    const Farm = await ethers.getContractFactory("TokenFarmCloneable");
    const farm = await Farm.attach(farmAddr);

    // nombre configurado//
    expect(await farm.name()).to.equal(farmName);

    //da ownership del DAPP al clon para que pueda mintear en claimRewards()//
    await (await dapp.transferOwnership(farmAddr)).wait();

    // mintear LPT a usuario Alice y depositar//
    await (await lp.mint(alice.address, toWei("1000"))).wait();
    await lp.connect(alice).approve(farmAddr, toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));

    // minar bloques y distribuir rewards //
    await mineBlocks(8);
    await farm.distributeRewardsAll();

    // verificar que hay pendientes//
    const pending = await farm.pendingRewardsOf(alice.address);
    expect(pending).to.be.gt(0n);

    // balance DAPP de usuario Alice antes//
    const dappBefore = await dapp.balanceOf(alice.address);

    // claim//
    await farm.connect(alice).claimRewards();

    // balance DAPP de usuario Alice aumento exactamente lo pendiente//
    const dappAfter = await dapp.balanceOf(alice.address);
    expect(dappAfter - dappBefore).to.equal(pending);

    // pendientes en cero//
    expect(await farm.pendingRewardsOf(alice.address)).to.equal(0n);
  });

  it("registra todas las farms del creador", async () => {
    // crear 2 clones//
    await factory.createFarm(dapp.target, lp.target, "Farm #1");
    await factory.createFarm(dapp.target, lp.target, "Farm #2");
    const farms = await factory.getFarmsByCreator(deployer.address);
    expect(farms.length).to.equal(2);

    //deben aparecer en el listado global//
    const all = await factory.getAllFarms();
    expect(all.length).to.be.gte(2);
  });
});
