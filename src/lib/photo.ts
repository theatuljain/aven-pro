/** Address of a photo saved in the database. */
const PHOTO_URL = /^\/api\/photos\/([0-9a-f-]{36})$/;

export const photoUrl = (id: string) => `/api/photos/${id}`;
export const photoId = (url: string) => PHOTO_URL.exec(url)?.[1] ?? "";
export const isPhotoUrl = (url: string) => PHOTO_URL.test(url);
