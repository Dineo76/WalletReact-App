const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function addWallet() {
  const auctioneer = await prisma.user.findFirst({ where: { role: 'AUCTIONER' } });
  if (!auctioneer) {
    console.log('No auctioneer found. Run seed first.');
    return;
  }
  const existingWallet = await prisma.wallet.findUnique({ where: { userId: auctioneer.id } });
  if (existingWallet) {
    console.log('Auctioneer already has a wallet.');
    return;
  }
  await prisma.wallet.create({
    data: {
      userId: auctioneer.id,
      balance: 0
    }
  });
  console.log('Wallet created for auctioneer:', auctioneer.email);
}

addWallet()
  .catch(console.error)
  .finally(() => prisma.$disconnect());