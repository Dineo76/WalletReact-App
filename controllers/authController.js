const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Register (already provided, but ensure wallet creation)
exports.register = async (req, res) => {
  const { fullname, email, password, role } = req.body;
  try {
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        fullname,
        email,
        password: hashed,
        role: role || 'BIDDER',
        wallet: { create: {} } // auto-create wallet
      },
      include: { wallet: true }
    });
    // Generate token
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
    res.json({ user: { id: user.id, fullname, email, role: user.role, registrationPaid: user.registrationPaid }, token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
    res.json({ user: { id: user.id, fullname: user.fullname, email, role: user.role, registrationPaid: user.registrationPaid }, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};