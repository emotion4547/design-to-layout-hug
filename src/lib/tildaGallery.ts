// Повторная загрузка всего CSV не должна скачивать сотни тех же фотографий.
export async function galleryHash(urls: string[]) {
  const bytes = new TextEncoder().encode(urls.join('\n'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

// В CSV раздела «Цветы» Tilda отдаёт только обложку. Полный список снимков
// доступен в публичном каталоге. Покупатели читают только наше хранилище.
export async function loadTildaGalleries() {
  const galleries = new Map<string, string[]>();
  const url = new URL('https://store.tildacdn.com/api/getproductslist/');
  url.searchParams.set('storepartuid', '425337629232');
  url.searchParams.set('recid', '3596866001');
  url.searchParams.set('size', '50');
  let page = 1;
  while (page) {
    url.searchParams.set('slice', String(page));
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Каталог Tilda недоступен');
    const data = await response.json();
    for (const row of data.products) {
      const photos = typeof row.gallery === 'string' ? JSON.parse(row.gallery) : row.gallery;
      if (!Array.isArray(photos)) continue;
      const urls = photos.map(photo => photo.img).filter((src): src is string =>
        typeof src === 'string' && /^https:\/\/static\.tildacdn\.com\//i.test(src)
      );
      galleries.set(String(row.uid), [...new Set(urls)]);
    }
    const next = Number(data.nextslice);
    if (!next || next <= page || galleries.size >= Number(data.total)) break;
    page = next;
  }
  return galleries;
}
