const express = require('express');

const app = express();
app.use(express.json());

const VERIFICATION_TOKEN = process.env.EBAY_VERIFY_TOKEN || 'your-shared-secret';

app.get('/', (req, res) => {
  res.status(200).send('CardIQ eBay webhook is running');
});


app.post('/ebay/webhook', (req, res) => {
  const body = req.body || {};

  // Verification handshake
  if (body.challenge && body.verificationToken) {
    if (body.verificationToken !== VERIFICATION_TOKEN) {
      return res.status(403).json({ message: 'invalid token' });
    }
    return res.status(200).json({ challengeResponse: body.challenge });
  }

  // Real notifications
  console.log('Received eBay event:', JSON.stringify(body, null, 2));
  return res.status(200).send('ok');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Webhook listening on ${PORT}`);
});
