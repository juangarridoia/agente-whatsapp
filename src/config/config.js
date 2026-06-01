require('dotenv').config();

module.exports = {
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    whatsappNumber: process.env.TWILIO_WHATSAPP_NUMBER,
  },
  server: {
    port: process.env.PORT || 3000,
    baseUrl: process.env.BASE_URL || 'http://localhost:3000',
  },
  business: {
    name: process.env.BUSINESS_NAME || 'Nuestro Negocio',
    ownerPhone: process.env.BUSINESS_OWNER_PHONE,
    phoneDisplay: process.env.BUSINESS_PHONE_DISPLAY || '+52 000 000 0000',
    city: process.env.BUSINESS_CITY || 'México',
    hours: process.env.BUSINESS_HOURS || 'Lunes a Viernes 9am-6pm',
  },
  admin: {
    // Token para proteger los endpoints /admin — dejar vacío para desarrollo sin auth
    token: process.env.ADMIN_TOKEN || '',
  },
  ia: {
    // Clave de Claude API para responder preguntas libres — opcional
    apiKey: process.env.ANTHROPIC_API_KEY || '',
  },
};
