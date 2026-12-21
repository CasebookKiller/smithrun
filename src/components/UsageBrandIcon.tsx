// src/components/UsageBrandIcon.tsx
//
// Монохромные бренд-иконки площадок для блока «Где открыть СмитРан»:
// знак СмитРан для сайта и силуэты Telegram, MAX и VK в золотой палитре.

import { withBase } from '../lib/router';

export type UsageBrand = 'site' | 'telegram' | 'max' | 'vk';

export default function UsageBrandIcon({ brand }: { brand: UsageBrand }) {
  if (brand === 'site') {
    return (
      <span className="app-usage-icon app-usage-icon--site">
        <img src={withBase('/logo-mark.svg')} alt="" />
      </span>
    );
  }
  if (brand === 'telegram') {
    return (
      <span className="app-usage-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M22.5 2.5 1.8 10.6c-1.2.5-1.15 2.2.07 2.65l5.27 1.94 1.93 5.5c.38 1.08 1.78 1.22 2.35.23l2.84-4.92 5.64 4.15c.9.66 2.17.15 2.35-.95l2.08-14.3c.17-1.16-1.03-2.05-2.13-1.6l-.7.28Z"
          />
        </svg>
      </span>
    );
  }
  if (brand === 'max') {
    return (
      <span className="app-usage-icon">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path
            fill="currentColor"
            d="M50.7571 0.261719C78.2929 0.261719 99.8857 22.5974 99.8857 50.1474C99.8857 77.6974 77.6071 99.4903 51.0214 99.4903C41.5857 99.4903 37.0143 98.1617 29.65 92.9474C29.1429 92.5903 28.45 92.6831 28.0214 93.1403C22.3571 99.1831 7.85 103.426 7.18571 95.176C7.18571 80.7903 0 71.4474 0 49.876C0 21.5546 23.2214 0.261719 50.7571 0.261719ZM51.5286 24.8117C38.4643 24.126 28.2643 33.1974 26.0143 47.3831C24.15 59.1332 27.45 73.4546 30.2786 74.176C31.4786 74.4832 34.3571 72.276 36.4571 70.2974C36.85 69.926 37.45 69.8617 37.9071 70.1474C41.1786 72.1474 44.8786 73.6474 48.9571 73.8617C62.3714 74.5617 74.2571 64.0617 74.9643 50.6474C75.6643 37.2331 64.9429 25.5046 51.5286 24.8046V24.8117Z"
          />
        </svg>
      </span>
    );
  }
  return (
    <span className="app-usage-icon app-usage-icon--vk">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M6.79 7.3H4.05c.13 6.24 3.25 9.99 8.72 9.99h.31v-3.57c2.01.2 3.53 1.67 4.14 3.57h2.84c-.78-2.84-2.83-4.41-4.11-5.01 1.28-.74 3.08-2.54 3.51-4.98h-2.58c-.56 1.98-2.22 3.78-3.8 3.95V7.3H10.5v6.92c-1.6-.4-3.62-2.34-3.71-6.92Z"
        />
      </svg>
    </span>
  );
}
