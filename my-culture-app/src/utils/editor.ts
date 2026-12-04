import { authHeaders } from '@/lib/auth-headers';

export async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('name', file.name);

  const response = await fetch('/api/file/upload', {
    method: 'POST',
    body: formData,
    headers: authHeaders(),
  });

  return (await response.json()).url;
}
