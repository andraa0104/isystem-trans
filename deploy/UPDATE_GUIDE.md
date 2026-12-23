# Panduan Update Produksi — **isystem trans**

Panduan ini digunakan setiap kali ada perubahan kode baru yang di-push ke GitHub (`https://github.com/andraa0104/isystem-trans.git`).

- **Server Aplikasi:** `103.180.164.173:8093` (Ubuntu + Bun + systemd + Caddy)
- **Server Database:** `116.212.73.22:3306` (`db_sjt`)
- **Direktori Proyek di VPS:** `/var/www/isystem-trans`
- **Service Backend:** `isystem-trans-api.service` (entry point: `dist/src/main.js`, port internal `3000`)

---

## 1. Update dari Lokal (PC Windows) ke GitHub

```powershell
Set-Location "d:\aplikasi SJT web"
git add .
git commit -m "chore: update fitur terbaru"
git push origin main
```

---

## 2. Update Backend (`apps/api`) di VPS Ubuntu

Jalankan di terminal **SSH Ubuntu (`root@sja`)**:

```bash
cd /var/www/isystem-trans
git pull origin main

cd /var/www/isystem-trans/apps/api
bun install
bun run db:generate

# Jalankan HANYA jika ada perubahan pada prisma/schema.prisma
# bun run db:push

bun run build
sudo systemctl restart isystem-trans-api
sudo systemctl status isystem-trans-api --no-pager
```

---

## 3. Update Frontend (`apps/web-admin`) dari PC Windows

Karena TypeScript 7 belum kompatibel dengan Bun saat `vite build`, build frontend dilakukan di **PowerShell Windows** lalu folder `build/` diunggah ke VPS:

```powershell
Set-Location "d:\aplikasi SJT web\apps\web-admin"
# Pastikan apps/web-admin/.env berisi VITE_API_BASE_URL=/api/v1 sebelum build
npm run build
scp -r build root@103.180.164.173:/var/www/isystem-trans/apps/web-admin/
```

---

## 4. Reload Caddy (Hanya jika `Caddyfile` Berubah)

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

---

## 5. Verifikasi & Cek Log Cepat

```bash
# Cek status backend & log terakhir
sudo systemctl status isystem-trans-api --no-pager
sudo journalctl -u isystem-trans-api -n 30 --no-pager

# Cek koneksi API langsung & melalui Caddy (normal = 401 Unauthorized)
curl -I http://127.0.0.1:3000/api/v1/vehicles
curl -I http://127.0.0.1:8093/api/v1/vehicles
```
