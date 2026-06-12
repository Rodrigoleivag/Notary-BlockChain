const fs = require('fs');
const crypto = require('crypto');

function hashFileSync(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

module.exports = { hashFileSync };
