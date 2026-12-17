const axios = require('axios');

const asaas = axios.create({
  baseURL: process.env.ASAAS_URL,
  headers: {
    'access_token': process.env.ASAAS_API_KEY,
    'Content-Type': 'application/json'
  }
});

module.exports = asaas;
