import { supabase } from '@/integrations/supabase/client';

// Повторная загрузка всего CSV не должна скачивать сотни тех же фотографий.
export async function galleryHash(urls: string[]) {
  const bytes = new TextEncoder().encode(urls.join('\n'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function loadTildaGalleries(): Promise<Map<string, string[]>> {
  const { data, error } = await supabase.functions.invoke('import-image', {
    body: { action: 'tilda-galleries' },
  });
  if (error || !data?.galleries) throw new Error('Не удалось получить галереи Tilda');
  return new Map(Object.entries(data.galleries));
}
