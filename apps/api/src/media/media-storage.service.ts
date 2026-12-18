import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import sharp from 'sharp';

export type MediaCategory = 'services' | 'fuel' | 'expenses' | 'odometer';

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB sesuai PRD 03 Section 2

@Injectable()
export class MediaStorageService {
  private readonly uploadsRoot = path.join(process.cwd(), 'uploads');

  /**
   * Sesuai PRD 03 Section 2:
   * - Validasi MIME (jpeg/png/webp) & ukuran maks 10MB
   * - Strip EXIF bloat, auto-orient (.rotate()), max 1600px inside tanpa pembesaran
   * - Encode WebP (quality: 80, effort: 4) -> target ~120-250 KB tajam pada zoom 200-300%
   * - Simpan ke /uploads/{category}/{YYYY}/{MM}/{uuid}.webp
   */
  async saveCompressedImage(
    file: Express.Multer.File,
    category: MediaCategory,
  ): Promise<string> {
    if (!file || !file.buffer) {
      throw new BadRequestException('File gambar tidak ditemukan.');
    }
    if (!ALLOWED_MIMES.includes(file.mimetype.toLowerCase())) {
      throw new BadRequestException(
        'Format file tidak didukung. Gunakan gambar JPEG, PNG, atau WebP.',
      );
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('Ukuran file gambar maksimal 10 MB.');
    }

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const filename = `${randomUUID()}.webp`;

    const targetDir = path.join(this.uploadsRoot, category, year, month);
    await fs.mkdir(targetDir, { recursive: true });

    const optimizedBuffer = await sharp(file.buffer)
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();

    const fullPath = path.join(targetDir, filename);
    await fs.writeFile(fullPath, optimizedBuffer);

    return `/uploads/${category}/${year}/${month}/${filename}`;
  }

  async deleteImageIfLocal(relativeUrl: string | null | undefined) {
    if (!relativeUrl || !relativeUrl.startsWith('/uploads/')) return;
    try {
      const safeRel = relativeUrl.replace(/^\/uploads\//, '');
      const fullPath = path.join(this.uploadsRoot, safeRel);
      const resolved = path.resolve(fullPath);
      if (resolved.startsWith(path.resolve(this.uploadsRoot))) {
        await fs.unlink(resolved).catch(() => {});
      }
    } catch {
      /* ignore missing file */
    }
  }
}
