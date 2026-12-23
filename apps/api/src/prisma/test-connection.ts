import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';

async function testVpsDatabaseConnection() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || dbUrl.includes('YOUR_VPS_IP')) {
    console.error('❌ DATABASE_URL belum diisi dengan kredensial VPS MySQL di apps/api/.env');
    process.exit(1);
  }

  const adapter = new PrismaMariaDb(dbUrl);
  const prisma = new PrismaClient({ adapter });
  const start = Date.now();

  try {
    console.log('🔌 Menghubungkan ke VPS MySQL database...');
    await prisma.$connect();

    const result = await prisma.$queryRaw<Array<{ version: string; db: string }>>`
      SELECT VERSION() AS version, DATABASE() AS db
    `;

    const latencyMs = Date.now() - start;
    console.log('✅ Koneksi VPS MySQL berhasil!');
    console.log(`   - Database : ${result[0]?.db}`);
    console.log(`   - Version  : ${result[0]?.version}`);
    console.log(`   - Latency  : ${latencyMs} ms`);
  } catch (error) {
    console.error('❌ Gagal terhubung ke VPS MySQL:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testVpsDatabaseConnection();
