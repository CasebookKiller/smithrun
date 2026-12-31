// Короткая подпись версии модели прогноза для интерфейса.
export function forecastVersionLabel(version: string | null | undefined): string {
  if (!version) return '';
  if (version === 'lab-60-180-365' || version.startsWith('lab-60-180-365')) {
    return 'лаб v11';
  }
  const match = version.match(/v(\d+)/);
  const tag = match ? `v${match[1]}` : '';
  if (version.startsWith('lab')) return tag ? `лаб ${tag}` : 'лаб';
  if (version.startsWith('v11')) return 'v11';
  return tag || version;
}
