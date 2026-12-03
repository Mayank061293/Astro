const cosmos = document.querySelector('.cosmos');
if (cosmos && matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference) and (update: fast)').matches) {
  const hero = cosmos.closest('.hero-art');
  hero.addEventListener('pointermove', event => {
    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    cosmos.style.setProperty('--rx', (18 - y * 24) + 'deg');
    cosmos.style.setProperty('--ry', (x * 35 - 25) + 'deg');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    cosmos.style.removeProperty('--rx');
    cosmos.style.removeProperty('--ry');
  });
}
if (cosmos && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    cosmos.classList.toggle('paused', !entry.isIntersecting);
  }).observe(cosmos);
}
const signs = [...document.querySelectorAll('[data-sign]')];
for (const sign of signs) {
  sign.addEventListener('click', () => {
    for (const button of signs) button.setAttribute('aria-pressed', String(button === sign));
    const name = sign.querySelector('strong').textContent;
    const alternate = sign.querySelector('small').textContent;
    const index = Number(sign.dataset.sign) + 1;
    document.querySelector('.zodiac-reading').textContent = document.documentElement.lang === 'hi'
      ? name + ' (' + alternate + ') — राशि चक्र में स्थान ' + index + ' / 12।'
      : alternate + ' (' + name + ') — position ' + index + ' of 12 in the Vedic zodiac.';
  });
}
const booking = document.querySelector('#booking-portal');
const enquiry = document.querySelector('#contact-form');
const service = new URLSearchParams(location.search).get('service');
let selectedService;
if ((booking || enquiry) && service) {
  fetch('/assets/booking-services.json').then(response => response.ok ? response.json() : null)
    .then(links => {
      if (!links || !Object.hasOwn(links, service)) return;
      const option = links[service];
      selectedService = option[document.documentElement.lang];
      if (!booking || !option.url) return;
      const destination = new URL(option.url);
      if (document.documentElement.lang === 'hi') destination.searchParams.set('lang', 'hi');
      booking.href = destination.href;
      document.querySelector('#portal-label').textContent += ' · ' + selectedService;
      const item = [...document.querySelectorAll('[data-booking-service]')]
        .find(element => element.dataset.bookingService === service);
      item?.setAttribute('data-selected', '');
    }).catch(() => {});
}
if (enquiry) {
  enquiry.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(enquiry);
    const body = String(values.get('name')).trim() + '\n\n' + String(values.get('message')).trim();
    location.href = 'mailto:bharatpatniastrogler@gmail.com?subject=' + encodeURIComponent(selectedService ? 'Website enquiry — ' + selectedService : 'Website enquiry') + '&body=' + encodeURIComponent(body);
  });
}
const mapPanel = document.querySelector('.map');
if (mapPanel) {
  mapPanel.addEventListener('toggle', () => {
    const target = mapPanel.querySelector('[data-map]');
    if (!mapPanel.open || target.firstChild) return;
    const frame = document.createElement('iframe');
    frame.src = target.dataset.map;
    frame.title = target.dataset.mapTitle;
    frame.referrerPolicy = 'no-referrer';
    target.append(frame);
  });
}
