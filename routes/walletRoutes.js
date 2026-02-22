const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');          // ✅ only here
const walletController = require('../controllers/walletController');

router.get('/', auth, walletController.getWallet);
router.post('/deposit', auth, walletController.deposit);
router.post('/withdraw', auth, walletController.withdraw);
router.post('/pay-registration', auth, walletController.payRegistration);

module.exports = router;