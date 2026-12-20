import './style.css';
import { mountApp } from './ui/app';

mountApp(document.getElementById('app')!);

// ₸ and ₴ live in the latin-ext and cyrillic-ext font subsets, which load only when a currency
// figure is painted. Fetch them now (same origin, ~40 kB), so the sample still renders offline
// with no failed requests in the console.
for (const w of [400, 500, 600]) void document.fonts?.load(`${w} 16px "Golos Text"`, '₸₴').catch(() => undefined);
