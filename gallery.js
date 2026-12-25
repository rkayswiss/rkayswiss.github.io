// Opens the pictures of the gallery page large. Without it the links still lead to the pictures.
(() => {
  const links = [...document.querySelectorAll('.gallery a')], box = document.querySelector('.viewer');
  if (!box.showModal) return;
  const img = document.createElement('img'), text = box.querySelector('p');
  box.prepend(img);
  let at = 0;
  const show = (i) => {
    at = (i + links.length) % links.length;
    const small = links[at].querySelector('img');
    img.src = small.currentSrc || small.src; img.alt = small.alt;
    const big = new Image(), now = at;
    big.onload = () => { if (now === at) img.src = big.src; };
    big.src = links[at].href;
    text.textContent = links[at].parentNode.querySelector('strong').textContent + ' ' + (at + 1) + ' of ' + links.length;
  };
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); show(i); box.showModal();
  }));
  box.addEventListener('click', (e) => {
    if (e.target.dataset.step) show(at + Number(e.target.dataset.step));
    else if ('close' in e.target.dataset) box.close();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  box.addEventListener('close', () => links[at].focus());
})();
