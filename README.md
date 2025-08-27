# Simple Token Farm (DeFi Yield Farming)

Proyecto educativo de una granja de staking donde los usuarios depositan un token LP (mock) y ganan recompensas en DAppToken proporcionalmente a su participación.
Incluye pruebas, despliegue local y despliegue/verificación en Sepolia.

Funcionalidades

Depósito y retiro de LPToken (deposit, withdraw)

Reclamo de recompensas DAppToken (claimRewards)

Recalculo proporcional por bloque y distribución masiva (distributeRewardsAll)

Bonus implementados

Bonus 1: onlyOwner, onlyStaker

Bonus 2: struct UserInfo reemplaza mappings

Bonus 3: tests básicos (depósito, claim, withdraw, distribución)

Bonus 4: recompensa variable por bloque (rewardPerBlock, setRewardBounds)

Bonus 5: comisión en claimRewards (feeBps, withdrawFees)

Bonus 6 (opcional): arquitectura upgradeable/cloneable para escalar farms y ahorrar gas

Contratos deployados en Sepolia (verificados en Etherscan)

DAppToken (ERC20 recompensas, mintable por la Farm):
0xE7b4Cf2728674b0AEa16D900e6D157BbF7647057

LPToken (ERC20 mock para staking):
0xadD645d593283544f02130797Ff3263018a611Dd

TokenFarm (staking & rewards):
0x86a179e05328602b67842FC09Cc563C58b11Ba34

Requisitos

Node.js 18+ (recomendado)

NPM o Yarn

Cuenta y RPC en Sepolia (Alchemy/Infura)

API Key de Etherscan (para verificación)

Configuración de entorno (.env)

Este proyecto usa variables de entorno. No subas tu .env.
Incluye un archivo de ejemplo .env.example con la estructura requerida:

SEPOLIA_URL=https://eth-sepolia.g.alchemy.com/v2/TU_API_KEY
PRIVATE_KEY=0xTU_PRIVATE_KEY
ETHERSCAN_API_KEY=TU_ETHERSCAN_API_KEY


Copia el ejemplo y edítalo con tus datos:

cp .env.example .env


Verifica que .env NO está en el repo (está ignorado en .gitignore).

Scripts útiles
# instalar dependencias
npm install

# compilar contratos
npx hardhat compile

# correr tests
npx hardhat test

# levantar nodo local
npx hardhat node

# desplegar en localhost (usa scripts/deploy.js)
npm run deploy:local

Despliegue en Sepolia

Ejecuta los scripts (ejemplo):

# 1) Deploy del DAppToken
npx hardhat run scripts/deploy-dapp.js --network sepolia

# 2) Deploy del LPToken
npx hardhat run scripts/deploy-lp.js --network sepolia

# 3) Deploy del TokenFarm (pasando direcciones previas)
npx hardhat run scripts/deploy-farm.js --network sepolia


Asegúrate de anotar las direcciones que te imprime cada script.

Verificación en Etherscan
# Ejemplo: verificar TokenFarm con los 2 constructor args (DAppToken, LPToken)
npx hardhat verify --network sepolia <TokenFarmAddress> <DAppTokenAddress> <LPTokenAddress>

# Verificar DAppToken o LPToken (sin argumentos extra)
npx hardhat verify --network sepolia <DAppTokenAddress>
npx hardhat verify --network sepolia <LPTokenAddress>


Si Etherscan te dice “More than one contract was found…”, especifica el contrato con --contract, por ejemplo:

npx hardhat verify --network sepolia --contract contracts/DAppToken.sol:DAppToken <DAppTokenAddress>

Notas de arquitectura (Bonus 6)

Upgradeable: permite actualizar la lógica sin migrar usuarios (manteniendo estado y dirección del Proxy).

Cloneable (Factory + Clones): permite desplegar múltiples farms baratas en gas, compartiendo implementación.

Estructura del proyecto
contracts/
  DAppToken.sol
  LPToken.sol
  TokenFarm.sol
  (opcional upgradeable/cloneable: TokenFarmV2Upgradeable.sol, TokenFarmCloneable.sol, Factory...)
scripts/
  deploy-dapp.js
  deploy-lp.js
  deploy-farm.js
test/
  TokenFarm.test.js
hardhat.config.js
.env.example
.gitignore
README.md
