const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  externalId: { type: String, required: true, unique: true },
  asaasId: { type: String },
  apiKeyUsed: { type: String },

  amount: { type: Number, required: true },
  description: { type: String, default: 'Pagamento Crispay' },

  customer: {
    name: String,
    email: String,
    cpf: String,
    phone: String
  },

  status: {
    type: String,
    enum: ['pending', 'paid', 'cancelled', 'expired'],
    default: 'pending'
  },

  qrCode: { type: String },
  qrCodeBase64: { type: String },
  ticketUrl: { type: String },

  paidAt: { type: Date },
  metadata: { type: Object },

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transaction', TransactionSchema);
