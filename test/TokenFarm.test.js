const { expect } = require("chai");
const { ethers, network } = require("hardhat");

// Mina n bloques vacios//
async function mineBlocks(n) {
  await network.provider.send("hardhat_mine", ["0x" + n.toString(16)]);
}

describe("TokenFarm (simple)", function () {
  let deployer, alice, bob;
  let lp, dapp, farm;

  const toWei = (v) => ethers.parseUnits(v, 18);

  beforeEach(async () => {
    [deployer, alice, bob] = await ethers.getSigners();

    const LPToken = await ethers.getContractFactory("LPToken");
    lp = await LPToken.deploy(deployer.address);
    await lp.waitForDeployment();

    const DAppToken = await ethers.getContractFactory("DAppToken");
    dapp = await DAppToken.deploy(deployer.address);
    await dapp.waitForDeployment();

    const TokenFarm = await ethers.getContractFactory("TokenFarm");
    farm = await TokenFarm.deploy(await dapp.getAddress(), await lp.getAddress());
    await farm.waitForDeployment();

    // La Farm debe ser owner del DAPP para poder mintear en claimRewards()//
    await dapp.transferOwnership(await farm.getAddress());

    // Mintea LP para usuarios//
    await lp.mint(alice.address, toWei("1000"));
    await lp.mint(bob.address, toWei("1000"));
  });

  it("permite depositar LPT y acumular recompensas, luego claim", async () => {
    // usuario Alice aprueba y deposita 100 LPT//
    await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
    await farm.connect(alice).deposit(toWei("100"));

    // Minar 10 bloques y distribuir//
    await mineBlocks(10);
    await farm.distributeRewardsAll();

    const pendingBefore = await farm.pendingRewards(alice.address);
    expect(pendingBefore).to.be.gt(0n);

    const balBefore = await dapp.balanceOf(alice.address);

    // Claim//
    await farm.connect(alice).claimRewards();

    const balAfter = await dapp.balanceOf(alice.address);
    expect(balAfter - balBefore).to.equal(pendingBefore);

    // Pendientes quedan en 0//
    expect(await farm.pendingRewards(alice.address)).to.equal(0n);
  });

  it("permite retirar todo el stake y luego aún reclamar pendientes", async () => {
    // usuario Bob deposita 200 LPT//
    await lp.connect(bob).approve(await farm.getAddress(), toWei("200"));
    await farm.connect(bob).deposit(toWei("200"));

    await mineBlocks(5);
    await farm.distributeRewardsAll();

    // Retira LPT (esta tx mina 1 bloque y actualiza rewards)//
    const lptBefore = await lp.balanceOf(bob.address);
    await farm.connect(bob).withdraw();
    const lptAfter = await lp.balanceOf(bob.address);
    expect(lptAfter - lptBefore).to.equal(toWei("200"));

    // Leer pendientes DESPUES del withdraw (incluye el bloque del withdraw)//
    const pendingAfterWithdraw = await farm.pendingRewards(bob.address);
    expect(pendingAfterWithdraw).to.be.gt(0n);

    // Claim y verificar que minteo exactamente lo pendiente//
    const dappBefore = await dapp.balanceOf(bob.address);
    await farm.connect(bob).claimRewards();
    const dappAfter = await dapp.balanceOf(bob.address);
    expect(dappAfter - dappBefore).to.equal(pendingAfterWithdraw);
  });

  it("reparte proporcionalmente con 2 usuarios", async () => {
  //usuario Alice 100, usuario Bob 300 -> total 400 (25% / 75%)//
  await lp.connect(alice).approve(await farm.getAddress(), toWei("100"));
  await farm.connect(alice).deposit(toWei("100"));

  await lp.connect(bob).approve(await farm.getAddress(), toWei("300"));
  await farm.connect(bob).deposit(toWei("300"));

  // Sincroniza checkpoints y **toma baseline** de pendientes//
  await farm.distributeRewardsAll();
  const pA0 = await farm.pendingRewards(alice.address);
  const pB0 = await farm.pendingRewards(bob.address);

  // Mina 10 bloques “medidos” y distribuye//
  await mineBlocks(10);
  await farm.distributeRewardsAll();

  // Lee pendientes otra vez//
  const pA1 = await farm.pendingRewards(alice.address);
  const pB1 = await farm.pendingRewards(bob.address);

  // Compara **delta** (lo ganado desde la sincronización)//
  const dA = pA1 - pA0;  // debería ser 25% de 10 bloques → 2.5e18 aprox (exacto con nuestra aritmética)//
  const dB = pB1 - pB0;  // debería ser 75% de 10 bloques → 7.5e18//

  expect(dB).to.equal(dA * 3n); // relación 1:3 exacta//
});

});
