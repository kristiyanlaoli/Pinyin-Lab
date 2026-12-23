'use strict';
// Without JS the full contents list, language links and policy remain readable.
const printButton = document.getElementById('print');
printButton.hidden = false;
printButton.onclick = () => window.print();

const toc = document.querySelector('details');
const compact = matchMedia('(max-width: 920px)');
function resizeContents() { toc.open = !compact.matches; }
resizeContents();
compact.addEventListener('change', resizeContents);
const links = [...document.querySelectorAll('.contents a')];
const sections = links.map(link => document.querySelector(link.hash));
const translation = document.querySelector('.language a:not([aria-current])');
const translationPath = translation.getAttribute('href');
for (const link of links) {
  link.addEventListener('click', () => { if (compact.matches) toc.open = false; });
}
let active = -1;
function markSection() {
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const first = sections.findIndex(section => section.getBoundingClientRect().top > innerHeight * 0.28);
  const index = atEnd || first === -1 ? sections.length - 1 : Math.max(0, first - 1);
  if (active === index) return;
  active = index;
  links.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  translation.href = translationPath + (index ? links[index].hash : '');
}
addEventListener('scroll', markSection, {passive:true});
addEventListener('resize', markSection);
markSection();
