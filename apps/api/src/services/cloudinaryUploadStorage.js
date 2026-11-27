import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';

export function createCloudinaryUploadStorage(url) {
  cloudinary.config({ cloudinary_url: url, secure: true });
  return {
    async save(buffer, contentType) {
      const extension = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'webp';
      const publicId = `passentry/events/${randomUUID()}`;
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({ public_id: publicId, resource_type: 'image', overwrite: false }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
        stream.end(buffer);
      });
      return { storageKey: result.public_id, publicUrl: result.secure_url, contentType, extension };
    },
  };
}
