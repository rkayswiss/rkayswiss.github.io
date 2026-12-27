// Video picker: shows one video at a time. The YouTube player only loads after a click on its picture.
// Without this file both videos stand on the page and the picture links to YouTube.
(() => {
  const box = document.querySelector('.videos');
  const figures = [...box.querySelectorAll('figure')], picks = [...box.querySelectorAll('.picks a')];
  const stop = (figure) => {
    figure.querySelector('video')?.pause();
    figure.querySelector('iframe')?.remove();
    const still = figure.querySelector('.yt');
    if (still) still.hidden = false;
  };
  const show = (i) => figures.forEach((figure, n) => {
    if (n !== i) stop(figure);
    figure.hidden = n !== i;
    if (n === i) picks[n].setAttribute('aria-current', 'true'); else picks[n].removeAttribute('aria-current');
  });
  const plain = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey);
  picks.forEach((a, i) => a.addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); show(i); } }));
  box.querySelectorAll('.yt').forEach((a) => a.addEventListener('click', (e) => {
    if (!plain(e)) return;
    e.preventDefault();
    const frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.id + '?autoplay=1&playsinline=1&rel=0';
    frame.title = a.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    a.hidden = true;
    a.after(frame);
    frame.focus();
  }));
  show(0);
})();
