// Consent banner for the plain pages. Built into consent.js at the root of the site.
// Visitors without JavaScript never run this file: no banner, no statistics, same page.
import { createConsent } from './consent.js';

const TEXT = {
  en: {
    title: 'May I count your visit?',
    text: 'With your OK, Google Analytics shows me which pages get read. It sets cookies and data goes to Google. Without it, visits are only counted anonymously through Cloudflare, without cookies.',
    link: 'Privacy notice', yes: 'Yes, that is fine', no: 'No, thanks', settings: 'Privacy settings',
  },
  de: {
    title: 'Darf ich deinen Besuch zählen?',
    text: 'Mit deinem OK zeigt mir Google Analytics, welche Seiten gelesen werden. Dabei werden Cookies gesetzt und Daten gehen an Google. Ohne dein OK werden Besuche nur anonym und ohne Cookies über Cloudflare gezählt.',
    link: 'Datenschutz', yes: 'Ja, ist okay', no: 'Nein, danke', settings: 'Datenschutz Einstellungen',
  },
};

const CSS = `
.consent { position: fixed; left: 24px; bottom: 24px; z-index: 10; width: min(420px, calc(100vw - 32px)); padding: 18px 20px; background: #071a2b; border: 1px solid rgba(92, 225, 255, 0.35); border-radius: 4px; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5); font-size: 15px; line-height: 1.5; }
.consent[hidden] { display: none; }
.consent-title { color: var(--head, #eef9fd); font-size: 17px; font-weight: 600; margin: 0 0 6px; }
.consent-text { margin: 0; }
.consent-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.consent-actions button { flex: 1 1 140px; min-height: 44px; padding: 8px 14px; font: inherit; font-weight: 600; cursor: pointer; color: #04101c; background: var(--cyan); border: 1px solid var(--cyan); border-radius: 4px; }
.consent-actions button:hover { filter: brightness(1.12); }
.consent-settings { padding: 0; font: inherit; color: var(--cyan); background: none; border: 0; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.consent button:focus-visible, .consent-settings:focus-visible { outline: 2px solid var(--amber, #ffb35c); outline-offset: 3px; }
@media (max-width: 760px) { .consent { left: 16px; bottom: 16px; padding: 14px 16px; font-size: 14px; } }
`;

const t = TEXT[document.documentElement.lang] || TEXT.en;
// this file sits at the root of the site, so the privacy page is found from any depth
const privacyUrl = new URL('privacy/', document.currentScript.src).href;

const style = document.createElement('style');
style.textContent = CSS;
document.head.appendChild(style);

const consent = createConsent({ page: { ...t, privacyUrl } });

const settings = document.createElement('button');
settings.type = 'button';
settings.className = 'consent-settings';
settings.textContent = t.settings;
settings.addEventListener('click', () => consent.open());
(document.querySelector('footer div') || document.querySelector('main')).appendChild(settings);

// the privacy notice itself stays free to read, its settings button is enough
if (!document.body.hasAttribute('data-no-banner')) consent.offer();
