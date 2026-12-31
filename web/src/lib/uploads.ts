import path from "path";

export function uploadDir() {
  return process.env.UPLOAD_DIR || "./uploads";
}

export function signaturePhotoPath(photo: string | null | undefined) {
  return photo ? path.join(uploadDir(), photo) : null;
}
