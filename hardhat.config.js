require("dotenv").config();
require("@nomiclabs/hardhat-ethers");

module.exports = {
  solidity: "0.8.20",
  networks: {
    localhost: {
      url: process.env.LOCAL_RPC || "http://127.0.0.1:8545"
    }
  }
};
