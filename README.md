# Simple Token Farm (DeFi Yield Farming)

Proyecto educativo de una granja de staking donde los usuarios depositan un token LP (mock) y ganan recompensas en DAPP proporcionalmente a su participación.
Incluye pruebas, despliegue local y despliegue/verificación en Sepolia.

Funcionalidades

Depositar/retirar LPToken (deposit, withdraw)

Reclamar recompensas DAppToken (claimRewards)

Recalculo proporcional por bloque y distribución masiva (distributeRewardsAll)

Bonus 1: onlyOwner, onlyStaker

Bonus 2: struct UserInfo reemplaza mappings

Bonus 3: tests básicos (depósito, claim, withdraw, distribución)

Bonus 4: recompensa variable por bloque (rewardPerBlock, setRewardBounds)

Bonus 5: comisión (feeBps, withdrawFees)

Bonus 6 (opcional): arquitectura upgradeable/cloneable

Contratos deployados en Sepolia (verificados en Etherscan)

DAppToken.sol – ERC20 de recompensas (mintable por la Farm):
0xE7b4Cf2728674b0AEa16D900e6D157BbF7647057

LPToken.sol – ERC20 mock para staking:
0xadD645d593283544f02130797Ff3263018a611Dd

TokenFarm.sol – lógica de la granja (staking y rewards):
0x86a179e05328602b67842FC09Cc563C58b11Ba34

# instalar dependencias
npm install

# compilar contratos
npx hardhat compile

# correr tests
npx hardhat test

# levantar nodo local
npx hardhat node

# desplegar en localhost
npm run deploy:local



