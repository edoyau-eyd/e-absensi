import { createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { link, open, rm, stat, unlink } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';

const [inputArgument, outputArgument] = process.argv.slice(2);
const encodedKey = process.env.BACKUP_ENCRYPTION_KEY;

if (!inputArgument || !outputArgument || !encodedKey) {
  console.error(
    'Penggunaan: npm run backup:decrypt -- <backup.dump.enc> <database.dump>\nPastikan BACKUP_ENCRYPTION_KEY sudah diatur di backend/.env.',
  );
  process.exitCode = 1;
} else {
  const inputPath = resolve(inputArgument);
  const outputPath = resolve(outputArgument);
  const temporaryPath = `${outputPath}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`;
  let temporaryFileCreated = false;

  try {
    if (inputPath === outputPath) {
      throw new Error('Path input dan output harus berbeda.');
    }

    const inputStats = await stat(inputPath);
    if (inputStats.size < 34)
      throw new Error('File backup terlalu kecil atau rusak.');

    const key = Buffer.from(encodedKey, 'base64');
    if (key.length !== 32) {
      throw new Error(
        'BACKUP_ENCRYPTION_KEY harus berupa Base64 dari 32 byte.',
      );
    }

    const header = Buffer.alloc(17);
    const authTag = Buffer.alloc(16);
    const handle = await open(inputPath, 'r');
    try {
      const { bytesRead: headerBytes } = await handle.read(
        header,
        0,
        header.length,
        0,
      );
      const { bytesRead: tagBytes } = await handle.read(
        authTag,
        0,
        authTag.length,
        inputStats.size - authTag.length,
      );
      if (headerBytes !== header.length || tagBytes !== authTag.length) {
        throw new Error('File backup tidak lengkap.');
      }
    } finally {
      await handle.close();
    }

    if (!header.subarray(0, 5).equals(Buffer.from('EABK1'))) {
      throw new Error('Format file backup tidak dikenal.');
    }

    const decipher = createDecipheriv('aes-256-gcm', key, header.subarray(5));
    decipher.setAuthTag(authTag);
    const outputHandle = await open(temporaryPath, 'wx', 0o600);
    temporaryFileCreated = true;
    const output = outputHandle.createWriteStream();
    await pipeline(
      createReadStream(inputPath, {
        start: header.length,
        end: inputStats.size - authTag.length - 1,
      }),
      decipher,
      output,
    );
    await link(temporaryPath, outputPath);
    await unlink(temporaryPath);
    temporaryFileCreated = false;
    console.log(`Backup berhasil didekripsi ke ${basename(outputPath)}.`);
  } catch (error) {
    if (temporaryFileCreated) {
      await rm(temporaryPath, { force: true });
    }
    console.error(
      `Gagal mendekripsi backup: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`,
    );
    process.exitCode = 1;
  }
}
