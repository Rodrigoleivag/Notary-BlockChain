require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const authRouter = require('./controllers/auth');
const documentsRouter = require('./controllers/documents');
const oauthRouter = require('./controllers/oauth');
const passport = require('passport');

const app = express();
app.use(cors());
app.use(express.json());
app.use(passport.initialize());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/auth', authRouter);
app.use('/auth', oauthRouter);
app.use('/documents', documentsRouter);
app.use('/certs', express.static(path.join(__dirname, '..', 'certs')));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on ${PORT}`));
