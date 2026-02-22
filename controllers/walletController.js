// controllers/walletController.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const REGISTRATION_FEE = 200;
const WITHDRAW_FEE_PERCENT = 0.02;

// Helper to find auctioneer wallet (improved error messages)
async function getAuctioneerWallet() {
  const auctioneer = await prisma.user.findFirst({ where: { role: 'AUCTIONER' } });
  if (!auctioneer) throw new Error('No auctioneer found in system');
  const wallet = await prisma.wallet.findUnique({ where: { userId: auctioneer.id } });
  if (!wallet) throw new Error('Auctioneer wallet not found');
  return wallet;
}

// Get wallet + transaction history (including related user details)
exports.getWallet = async (req, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.user.id },
      include: { user: { select: { fullname: true, email: true } } }
    });

    // Fetch all transactions for this user, including the related user if any
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        relatedUser: { select: { id: true, fullname: true, email: true } }
      }
    });

    // Combine wallet data with transactions
    res.json({ ...wallet, transactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Deposit
exports.deposit = async (req, res) => {
  const { amount } = req.body;
  if (amount < 1000) return res.status(400).json({ error: 'Minimum deposit is R1000' });

  try {
    const result = await prisma.$transaction(async (prisma) => {
      const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
      const updated = await prisma.wallet.update({
        where: { userId: req.user.id },
        data: { balance: wallet.balance + amount }
      });
      await prisma.transaction.create({
        data: { type: 'DEPOSIT', amount, userId: req.user.id }
      });
      return updated;
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Withdraw (with 2% fee to auctioneer)
exports.withdraw = async (req, res) => {
  const { amount, method } = req.body;
  const fee = amount * WITHDRAW_FEE_PERCENT;
  const totalDeduction = amount + fee;

  if (amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

  try {
    const result = await prisma.$transaction(async (prisma) => {
      const bidderWallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
      if (bidderWallet.balance < totalDeduction) {
        throw new Error('Insufficient balance');
      }

      const auctioneerWallet = await getAuctioneerWallet();

      // Deduct from bidder
      const updatedBidder = await prisma.wallet.update({
        where: { userId: req.user.id },
        data: { balance: bidderWallet.balance - totalDeduction }
      });

      // Add fee to auctioneer
      await prisma.wallet.update({
        where: { id: auctioneerWallet.id },
        data: { balance: auctioneerWallet.balance + fee }
      });

      // Record transactions
      // 1. Withdrawal for bidder (the amount they receive)
      await prisma.transaction.create({
        data: { type: 'WITHDRAWAL', amount, userId: req.user.id }
      });
      // 2. Fee paid by bidder
      await prisma.transaction.create({
        data: { type: 'FEE', amount: fee, userId: req.user.id }
      });
      // 3. Fee received by auctioneer (with relatedUserId = bidder's ID)
      await prisma.transaction.create({
        data: {
          type: 'FEE',
          amount: fee,
          userId: auctioneerWallet.userId,
          relatedUserId: req.user.id   // <-- store the bidder's ID
        }
      });

      return updatedBidder;
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Pay registration fee (R200, one‑time)
exports.payRegistration = async (req, res) => {
  try {
    if (req.user.registrationPaid) {
      return res.status(400).json({ error: 'Registration fee already paid' });
    }

    const result = await prisma.$transaction(async (prisma) => {
      const bidderWallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
      if (bidderWallet.balance < REGISTRATION_FEE) {
        throw new Error('Insufficient balance to pay registration fee');
      }

      const auctioneerWallet = await getAuctioneerWallet();

      // Deduct from bidder
      await prisma.wallet.update({
        where: { userId: req.user.id },
        data: { balance: bidderWallet.balance - REGISTRATION_FEE }
      });

      // Add to auctioneer
      await prisma.wallet.update({
        where: { id: auctioneerWallet.id },
        data: { balance: auctioneerWallet.balance + REGISTRATION_FEE }
      });

      // Mark user as paid
      const updatedUser = await prisma.user.update({
        where: { id: req.user.id },
        data: { registrationPaid: true }
      });

      // Record transaction for bidder (fee paid)
      await prisma.transaction.create({
        data: { type: 'REGISTRATION', amount: REGISTRATION_FEE, userId: req.user.id }
      });

      // Record transaction for auctioneer (fee received) with relatedUserId = bidder's ID
      await prisma.transaction.create({
        data: {
          type: 'REGISTRATION',
          amount: REGISTRATION_FEE,
          userId: auctioneerWallet.userId,
          relatedUserId: req.user.id   // <-- store the bidder's ID
        }
      });

      return updatedUser;
    });
    res.json({ message: 'Registration fee paid successfully', user: result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};