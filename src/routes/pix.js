const router = require('express').Router();
const { v4: uuid } = require('uuid');
const asaas = require('../services/asaas');
const Transaction = require('../models/Transaction');

// CRIAR COBRANÇA PIX
router.post('/create', async (req, res) => {
  try {
    const { amount, description, customer, metadata } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valor inválido' });
    }
    if (!customer?.cpf && !customer?.email) {
      return res.status(400).json({ error: 'cliente: nome/email/cpf obrigatório' });
    }

    const externalId = 'cris_' + uuid().replace(/-/g, '');

    let asaasCustomer;
    try {
      const find = await asaas.get(`/customers?email=${encodeURIComponent(customer.email)}`);
      if (find.data.data && find.data.data.length > 0) {
        asaasCustomer = find.data.data[0];
      }
    } catch (_) {}

    if (!asaasCustomer) {
      const create = await asaas.post('/customers', {
        name: customer.name || 'Cliente Crispay',
        email: customer.email || 'cliente@crispay.com.br',
        cpfCnpj: (customer.cpf || '').replace(/\D/g, ''),
        mobilePhone: customer.phone
      });
      asaasCustomer = create.data;
    }

    const payment = await asaas.post('/payments', {
      customer: asaasCustomer.id,
      billingType: 'PIX',
      value: Number(amount),
      dueDate: new Date().toISOString().split('T')[0],
      description: description || 'Pagamento Crispay',
      externalReference: externalId
    });

    const asaasId = payment.data.id;
    const qr = await asaas.get(`/payments/${asaasId}/pixQrCode`);

    const tx = await Transaction.create({
      externalId,
      asaasId,
      amount: Number(amount),
      description: description || 'Pagamento Crispay',
      customer,
      status: 'pending',
      qrCode: qr.data.payload,
      qrCodeBase64: qr.data.encodedImage,
      ticketUrl: qr.data.ticketUrl,
      metadata
    });

    res.json({
      transactionId: tx._id,
      externalId,
      asaasId,
      amount: tx.amount,
      status: tx.status,
      qrCode: qr.data.payload,
      qrCodeBase64: qr.data.encodedImage,
      ticketUrl: qr.data.ticketUrl,
      expiresAt: qr.data.expirationDate
    });

  } catch (err) {
    console.error('createPix:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.errors || err.message });
  }
});

// CONSULTAR STATUS
router.get('/:id', async (req, res) => {
  try {
    const tx = await Transaction.findById(req.params.id);
    if (!tx) return res.status(404).json({ error: 'Transação não encontrada' });

    if (tx.status !== 'paid') {
      const response = await asaas.get(`/payments/${tx.asaasId}`);
      const s = response.data.status;
      if (s === 'RECEIVED' || s === 'CONFIRMED') {
        tx.status = 'paid';
        tx.paidAt = new Date();
        await tx.save();
      }
    }

    res.json({
      transactionId: tx._id,
      externalId: tx.externalId,
      status: tx.status,
      amount: tx.amount,
      paidAt: tx.paidAt,
      metadata: tx.metadata
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WEBHOOK
router.post('/webhook', async (req, res) => {
  try {
    const token = req.headers['asaas-access-token'];
    if (token !== process.env.ASAAS_WEBHOOK_TOKEN) {
      return res.status(401).json({ error: 'Token inválido' });
    }

    const { event, payment } = req.body;

    if (event === 'PAYMENT_RECEIVED' || event === 'PAYMENT_CONFIRMED') {
      const tx = await Transaction.findOne({ asaasId: payment.id });
      if (tx && tx.status !== 'paid') {
        tx.status = 'paid';
        tx.paidAt = new Date();
        await tx.save();
        console.log(`Crispay pago: ${tx.externalId} - R$ ${tx.amount}`);
      }
    }

    if (event === 'PAYMENT_OVERDUE') {
      const tx = await Transaction.findOne({ asaasId: payment.id });
      if (tx) { tx.status = 'expired'; await tx.save(); }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error('webhook:', err.message);
    res.sendStatus(200);
  }
});

module.exports = router;
