import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);

export function createLocalUploadStorage(uploadDir) {
  return {
    async save(buffer, contentType) {
      const extension = extensions.get(contentType);
      if (!extension) {
        const error = new Error('Unsupported image type');
        error.code = 'UNSUPPORTED_IMAGE';
        throw error;
      }
      await mkdir(uploadDir, { recursive: true });
      const storageKey = `${randomUUID()}.${extension}`;
      const absolutePath = path.join(uploadDir, storageKey);
      await writeFile(absolutePath, buffer, { flag: 'wx', mode: 0o640 });
      return { storageKey, publicUrl: `/media/${storageKey}`, contentType };
    },
  };
}
