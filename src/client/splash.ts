import './style.css';
import './splash.css';
import { el, brand, icon, local } from './ui';

el('feed').querySelector('.brand')!.innerHTML = brand;
const launch = el('launch');
launch.innerHTML = icon('play') + 'Join battle';
if (import.meta.env.DEV) {
  launch.onclick = () => {
    location.href = './' + location.search;
  };
} else {
  const { requestExpandedMode } = await import('@devvit/web/client');
  launch.onclick = (event) => requestExpandedMode(event, 'game', { title: 'Rallykeep' });
}
async function refresh() {
  try {
    const headers = new Headers();
    if (import.meta.env.DEV) headers.set('x-room', local().room);
    const res = await fetch('/api/preview', { headers });
    if (!res.ok) return;
    const { count, wave, phase, best } = await res.json();
    el('preview').textContent =
      (phase === 'lost' ? 'Castle fallen' : 'Wave ' + wave) +
      '   •   ' +
      count +
      '/8 here' +
      (best ? '   •   Best ' + best : '');
  } catch {
    /* Launch stays available when the preview is offline. */
  }
}
void refresh();
window.addEventListener('focus', refresh);
