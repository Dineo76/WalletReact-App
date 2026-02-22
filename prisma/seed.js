const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // ---------- AUCTIONEER (essential) ----------
  let auctioneer = await prisma.user.findFirst({
    where: { role: 'AUCTIONER' }
  });

//   if (!auctioneer) {
//     const hashedPassword = await bcrypt.hash('auctioneer123', 10);
//     auctioneer = await prisma.user.create({
//       data: {
//         fullname: 'Dineo Makofane',
//         email: 'dm@auctioner.com',
//         password: hashedPassword,
//         role: 'AUCTIONER',
//         // Wallet is auto‑created by Prisma
//       }
//     });
//     console.log('✅ Auctioneer created:', auctioneer.email);
//   } else {
//     console.log('ℹ️ Auctioneer already exists.');
//   }
// Inside seed.js, when creating auctioneer:
if (!auctioneer) {
  const hashedPassword = await bcrypt.hash('auctioneer123', 10);
  auctioneer = await prisma.user.create({
    data: {
      fullname: 'Dineo Makofane',
      email: 'dm@auctioner.com',
      password: hashedPassword,
      role: 'AUCTIONER',
      wallet: { create: {} }  // ← this creates the wallet
    }
  });
  console.log('✅ Auctioneer created:', auctioneer.email);
}

  // ---------- TEST BIDDER 1: Fresh user (balance 0, fee unpaid) ----------
  let bidder1 = await prisma.user.findFirst({
    where: { email: 'sbu@bidder.com' }
  });

  if (!bidder1) {
    const hashedPassword = await bcrypt.hash('bidder123', 10);
    bidder1 = await prisma.user.create({
      data: {
        fullname: 'Sbu Peu',
        email: 'sbu@bidder.com',
        password: hashedPassword,
        role: 'BIDDER',
        registrationPaid: false,
        wallet: {
          create: { balance: 0 }  // starts with R0 – must deposit first
        }
      }
    });
    console.log('✅ Fresh bidder created:', bidder1.email);
  } else {
    console.log('ℹ️ Fresh bidder already exists.');
  }

  // ---------- (Optional) TEST BIDDER 2: Ready to bid (balance 5000, fee paid) ----------
  let bidder2 = await prisma.user.findFirst({
    where: { email: 'tso@bidder.com' }
  });

  if (!bidder2) {
    const hashedPassword = await bcrypt.hash('bidder123', 10);
    bidder2 = await prisma.user.create({
      data: {
        fullname: 'Tso Mokoena',
        email: 'tso@bidder.com',
        password: hashedPassword,
        role: 'BIDDER',
        registrationPaid: true,
        wallet: {
          create: { balance: 5000 } // already has funds for bidding
        }
      }
    });
    console.log('✅ Ready bidder created:', bidder2.email);
  } else {
    console.log('ℹ️ Ready bidder already exists.');
  }
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });