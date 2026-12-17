require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const pixRoutes = require('./src/routes/pix');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    name: 'CRISPAY GATEWAY',
    status: 'online',
    version: '1.0.0'
  });
});

app.use('/api/pix', pixRoutes);

mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ MongoDB conectado'))
  .catch(err => console.error('❌ MongoDB erro:', err.message));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🔥 CRISPAY rodando na porta ${PORT}`);
});
