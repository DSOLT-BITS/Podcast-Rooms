import { inject } from '@vercel/analytics';
import './style.css';

// Initialize analytics with privacy-conscious URL stripping
const consentKey = 'podcast-room-analytics';
function analyticsChoice() {
  try { return localStorage.getItem(consentKey); } catch { return null; }
}

if (analyticsChoice() === 'accepted') {
  inject({
    beforeSend: (event) => {
      const url = new URL(event.url, location.origin);
      url.search = '';
      url.hash = '';
      return { ...event, url: url.href };
    }
  });
}
