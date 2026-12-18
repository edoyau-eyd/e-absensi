# E-Absensi frontend

The React/Vite frontend can be installed as a Progressive Web App (PWA) on
supported mobile and desktop browsers. Serve the production build over HTTPS
(localhost is allowed for development). On Android or desktop, use the
**Pasang aplikasi** button or the browser's install option. On iPhone or iPad,
open the site in Safari, tap **Bagikan**, then **Tambahkan ke Layar Utama**.

The service worker caches the application shell and static assets so the UI can
open offline after its first successful visit. Attendance, login, and other API
data still require a network connection; API responses and credentials are
never cached.

For attendance, choose **Scan ID Siswa** and tap **Buka kamera untuk scan QR**
to scan using the phone's rear camera. The QR code must contain only the
student's 10-digit NISN. Camera scanning requires HTTPS and a browser that
supports the built-in Barcode Detection API; keyboard barcode scanners remain
supported as before.

```bash
npm install
npm run dev
npm run build
```
