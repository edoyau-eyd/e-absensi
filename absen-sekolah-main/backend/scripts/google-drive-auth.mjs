import { createServer } from 'node:http';
import { URL } from 'node:url';

const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
const redirectUri = 'http://localhost:53682/oauth2callback';

if (!clientId || !clientSecret) {
  console.error(
    'Atur GOOGLE_DRIVE_CLIENT_ID dan GOOGLE_DRIVE_CLIENT_SECRET di backend/.env terlebih dahulu.',
  );
  process.exitCode = 1;
} else {
  const authorizationUrl = new URL(
    'https://accounts.google.com/o/oauth2/v2/auth',
  );
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.file',
    access_type: 'offline',
    prompt: 'consent',
  }).toString();

  const server = createServer(async (request, response) => {
    const callbackUrl = new URL(request.url ?? '/', redirectUri);
    if (callbackUrl.pathname !== '/oauth2callback') {
      response.writeHead(404).end('Not found');
      return;
    }

    const oauthError = callbackUrl.searchParams.get('error');
    const code = callbackUrl.searchParams.get('code');
    if (oauthError || !code) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Persetujuan Google gagal. Silakan tutup jendela ini.');
      console.error(
        `Persetujuan Google gagal: ${oauthError ?? 'kode tidak ditemukan'}`,
      );
      server.close();
      return;
    }

    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
        signal: AbortSignal.timeout(20_000),
      });

      const tokens = await tokenResponse.json();
      if (!tokenResponse.ok || !tokens.refresh_token) {
        throw new Error(
          tokens.error_description ??
            'Refresh token tidak dikembalikan Google.',
        );
      }

      response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Otorisasi berhasil. Token ditampilkan di terminal.');
      console.log(
        '\nSimpan nilai ini sebagai GOOGLE_DRIVE_REFRESH_TOKEN di server:',
      );
      console.log(tokens.refresh_token);
      console.log('\nJangan bagikan token ini atau masukkan ke Git.');
    } catch (error) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Gagal mendapatkan token. Periksa terminal untuk detail.');
      console.error(
        `Gagal menukar authorization code: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`,
      );
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });

  server.on('error', (error) => {
    console.error(`Tidak dapat membuka callback lokal: ${error.message}`);
    process.exitCode = 1;
  });

  server.listen(53682, '127.0.0.1', () => {
    console.log(
      'Buka URL berikut di browser dan setujui akses Google Drive:\n',
    );
    console.log(authorizationUrl.toString());
    console.log('\nMenunggu callback OAuth pada http://localhost:53682 ...');
  });
}
