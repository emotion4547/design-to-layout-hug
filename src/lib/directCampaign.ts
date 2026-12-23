// При первой загрузке сохраняем только метку кампании, без yclid и поисковых запросов.
// Не переносим её через перезагрузки или новые визиты.
export function directCampaign(search: string): string | undefined {
  const query = new URLSearchParams(search);
  if (query.get('utm_source') !== 'yandex' || query.get('utm_medium') !== 'cpc') return;
  const tag = query.get('utm_campaign') || '';
  return /^(?:ny27|(?:ny27_)?[0-9]{5,14})$/.test(tag) ? tag : undefined;
}

const entry = directCampaign(window.location.search);
const entryTime = Date.now();
export function currentCampaign() {
  return Date.now() - entryTime < 30 * 60 * 1000 ? entry : undefined;
}
