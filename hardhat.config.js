require("@nomicfoundation/hardhat-toolbox");
require("@openzeppelin/hardhat-upgrades");
require("dotenv").config();

const {
  SEPOLIA_URL,
  PRIVATE_KEY,
  ETHERSCAN_API_KEY,
  COINMARKETCAP_API_KEY, // opcional si usas gasReporter
} = process.env;

// Helper: devuelve [] si no hay PRIVATE_KEY para no romper
const accounts =
  PRIVATE_KEY && PRIVATE_KEY.startsWith("0x") ? [PRIVATE_KEY] : [];

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.22",

  networks: {
    hardhat: {
    },
    
    localhost: {
      url: "http://127.0.0.1:8545",
    
    },

    sepolia: {
      url: SEPOLIA_URL || "https://rpc.sepolia.org",
      accounts, 
    },
  },

  etherscan: {
    apiKey: ETHERSCAN_API_KEY || "",
  },

};



