import wall from './art/wall.svg';
import ranger from './art/ranger.webp';
import cannon from './art/cannon.webp';
import frost from './art/frost.webp';
import storm from './art/storm.webp';
import g from './art/g.webp';
import w from './art/w.webp';
import a from './art/a.webp';
import b from './art/b.webp';
export const pictures = { wall, ranger, cannon, frost, storm, g, w, a, b };
const icons = {
  shield:
    '<path fill="#ffd451" d="M3 6 9 8 16 3 23 8 29 6 28 18Q27 25 16 30 5 25 4 18Z"/><path fill="#3777d2" d="M7 10 10 11 16 7 22 11 25 10 24 18Q23 23 16 26 9 23 8 18Z"/><path fill="#fff3d6" stroke="none" d="M11 12h2v2h2v-3h2v3h2v-2h2v9h-4v-3h-2v3h-4z"/>',
  heart:
    '<path d="M16 29 4 17Q-2 10 4 5 10 0 16 7 22 0 28 5 34 10 28 17Z" fill="#c62243"/><path stroke="none" fill="#ff4852" d="M16 23 5 14Q1 10 6 6 11 3 16 10 23 2 27 7 32 11 23 18Z"/><path stroke="#ffb3a3" fill="none" stroke-width="3" d="M7 11Q7 8 10 8"/>',
  coin: '<circle cx="16" cy="17" r="14" fill="#d37212"/><circle cx="16" cy="15" r="13" stroke="#ffb21a" fill="#ffdb33"/><circle cx="16" cy="15" r="9" stroke="#e48a15" fill="#ffb91d"/><path stroke="none" fill="#fff293" d="M16 7 21 15 16 22 11 15Z"/><path stroke="#ffffad" d="M6 12q1-5 7-7"/>',
  flag: '<path stroke="#ecbc6e" stroke-width="3" d="M6 29V3"/><path d="M7 5Q14 1 21 5L30 4 25 11 29 19Q23 22 17 18L7 19Z" fill="#ff5955"/><path fill="#fff" stroke="none" d="M15 7 19 12 15 16 12 12Z"/>',
  party:
    '<g fill="currentColor" stroke="none"><circle cx="12" cy="11" r="6"/><circle cx="24" cy="12" r="4.5"/><path d="M2 27v-3q0-6 10-6t10 6v3Zm18-9q10-2 10 6v3h-6v-3q0-4-4-6"/></g>',
  audio:
    '<path d="M3 11H9L17 4V28L9 21H3Z" stroke="none" fill="currentColor"/><path d="M21 11q4 5 0 10M25 6q9 10 0 20" fill="none" stroke-width="3" stroke="currentColor"/>',
  muted:
    '<path d="M3 11H9L17 4V28L9 21H3Z" stroke="none" fill="currentColor"/><path d="m21 12 8 8m0-8-8 8" stroke-width="3" stroke="currentColor"/>',
  play: '<path d="M7 4Q7 1 10 3L29 15Q30 16 29 17L10 29Q7 31 7 28Z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M6 16H26M16 6V26" stroke="currentColor" stroke-width="4"/>',
  minus: '<path d="M6 16H26" stroke="currentColor" stroke-width="4"/>',
  meteor:
    '<path d="M2 21Q2 14 16 4L15 10 30 1 26 16 30 12Q27 31 12 31 2 31 2 21" fill="#ff530c"/><path d="M6 21Q6 17 21 10L19 15 24 13Q19 31 11 28Z" fill="#ffdf1d" stroke="none"/><circle cx="11" cy="22" r="7" stroke="#ff9e18" fill="#6d3341"/><path fill="#ec6330" stroke="none" d="M6 20 11 17 16 19 11 21 8 25Z"/>',
};
export const icon = (k: keyof typeof icons) =>
  '<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#41293a" stroke-linejoin="round" stroke-width="2" stroke-linecap="round">' +
  icons[k] +
  '</svg>';
export const brand = icon('shield') + '<span>Rally<span>keep</span></span>';
export const coin = (n: number) => '<span class="cost">' + icon('coin') + n + '</span>';
export const el = (id: string) => document.getElementById(id)!;
export const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!;
export function html(node: HTMLElement, content: string) {
  if (node.dataset.html !== content) {
    node.dataset.html = content;
    node.innerHTML = content;
  }
}
export function safe(name: string) {
  return name.replace(/[^a-z0-9_-]/gi, '');
}
export function local() {
  const q = new URLSearchParams(location.search);
  return { room: q.get('room') || 'meadow', name: q.get('name') || 'Scout' };
}
