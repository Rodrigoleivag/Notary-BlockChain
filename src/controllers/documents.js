const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { hashFileSync } = require('../utils/hash');
const db = require('../db');
const PDFDocument = require('pdfkit');
const { ethers } = require('ethers');
const { authenticateToken, requireRole } = require('../middleware/auth');

const upload = multer({ dest: path.join(__dirname, '..', '..', 'uploads') });

function getProviderAndContract() {
  const rpc = process.env.LOCAL_RPC || 'http://127.0.0.1:8545';
  const provider = new ethers.providers.JsonRpcProvider(rpc);
  const signer = provider.getSigner(0);
  const abi = [
    'function registerDocument(bytes32 hash) external',
    'function getDocumentInfo(bytes32 hash) external view returns (address,uint256)',
    'function verifyDocument(bytes32) external view returns (bool)'
  ];
  const address = process.env.CONTRACT_ADDRESS;
  if (!address) throw new Error('CONTRACT_ADDRESS not set in .env');
  const contract = new ethers.Contract(address, abi, signer);
  return { provider, contract };
}

router.post('/', authenticateToken, requireRole('notary'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file required' });
    const filePath = req.file.path;
    const name = req.file.originalname;
    const hashHex = hashFileSync(filePath);
    const hashBytes32 = '0x' + hashHex;

    const { contract } = getProviderAndContract();
    const tx = await contract.registerDocument(hashBytes32);
    const receipt = await tx.wait();

    // get info from contract
    const info = await contract.getDocumentInfo(hashBytes32);
    const issuer = info[0];
    const timestamp = info[1].toNumber();

    const stmt = db.prepare('INSERT OR IGNORE INTO documents (name, hash, issuer, timestamp, tx_hash) VALUES (?,?,?,?,?)');
    stmt.run(name, hashHex, issuer, timestamp, receipt.transactionHash);

    // generate simple PDF certificate
    const pdfPath = path.join(__dirname, '..', '..', 'certs', `${hashHex}.pdf`);
    fs.mkdirSync(path.dirname(pdfPath), { recursive: true });
    const doc = new PDFDocument();
    const writeStream = fs.createWriteStream(pdfPath);
    doc.pipe(writeStream);
    doc.fontSize(20).text('Certificado de Registro de Documento', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Nombre: ${name}`);
    doc.text(`Hash SHA-256: ${hashHex}`);
    doc.text(`Issuer: ${issuer}`);
    doc.text(`Timestamp: ${new Date(timestamp * 1000).toISOString()}`);
    doc.text(`TxHash: ${receipt.transactionHash}`);
    doc.end();

    // wait for stream finish
    await new Promise((resolve) => writeStream.on('finish', resolve));

    res.json({ ok: true, hash: hashHex, tx: receipt.transactionHash, certificate: `/certs/${hashHex}.pdf` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/', authenticateToken, (req, res) => {
  const rows = db.prepare('SELECT id, name, hash, issuer, timestamp, tx_hash, created_at FROM documents ORDER BY created_at DESC').all();
  res.json(rows);
});

router.post('/verify', upload.single('file'), async (req, res) => {
  try {
    if (!req.file && !req.body.hash) return res.status(400).json({ error: 'file or hash required' });
    let hashHex;
    if (req.file) {
      hashHex = hashFileSync(req.file.path);
    } else {
      hashHex = req.body.hash.replace(/^0x/, '');
    }
    const hashBytes32 = '0x' + hashHex;
    const { contract } = getProviderAndContract();
    const exists = await contract.verifyDocument(hashBytes32);
    let info = null;
    if (exists) {
      const r = await contract.getDocumentInfo(hashBytes32);
      info = { issuer: r[0], timestamp: r[1].toNumber() };
    }
    res.json({ exists, info });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
