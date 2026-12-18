import { scryptSync, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { PrismaClient } from '@prisma/client';

function question(rl, text) {
  return rl.question(text);
}

function hiddenQuestion(text) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Jalankan perintah ini dari terminal interaktif.');
  }

  stdout.write(text);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');

  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          finish(new Error('Dibatalkan.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          finish();
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else {
          value += character;
        }
      }
    };

    stdin.on('data', onData);
  });
}

function passwordHash(password) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });

  return `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
}

const prisma = new PrismaClient();
const rl = createInterface({ input: stdin, output: stdout });

try {
  const adminCount = await prisma.user.count({
    where: { role: 'ADMIN', isActive: true },
  });
  if (adminCount > 0) {
    throw new Error('Admin aktif sudah ada. Buat akun berikutnya dari menu Manajemen Akun.');
  }

  const email = (await question(rl, 'Email admin: ')).trim().toLowerCase();
  const fullName = (await question(rl, 'Nama admin: ')).trim();
  rl.close();
  const password = await hiddenQuestion('Kata sandi admin (min. 12 karakter): ');
  const confirmation = await hiddenQuestion('Ulangi kata sandi: ');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Format email tidak valid.');
  }
  if (!fullName || fullName.length > 150) {
    throw new Error('Nama wajib diisi dan maksimal 150 karakter.');
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error('Kata sandi harus 12–128 karakter.');
  }
  if (password !== confirmation) {
    throw new Error('Konfirmasi kata sandi tidak cocok.');
  }

  await prisma.user.create({
    data: {
      email,
      fullName,
      passwordHash: passwordHash(password),
      role: 'ADMIN',
    },
  });
  console.log('Admin awal berhasil dibuat. Login melalui halaman E-Absensi.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Gagal membuat admin awal.');
  process.exitCode = 1;
} finally {
  rl.close();
  await prisma.$disconnect();
}
