// Opens the very large picture of a page to zoom into. Without it the links still lead to a normal large version.
// OpenSeadragon and the tiles come from this site and load only when somebody opens the picture.
(() => {
  const root = new URL('.', document.currentScript.src).href;
  const box = document.querySelector('.zoom'), links = document.querySelectorAll('a[data-zoom]');
  if (!box || !box.showModal) return;
  const stage = box.querySelector('.stage'), text = box.querySelector('p'), help = text.textContent;
  const { tiles, width, height } = box.dataset;
  let viewer, loading, from, want;

  const library = () => loading ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = root + 'vendor/openseadragon.min.js';
    s.onload = ok;
    s.onerror = () => { loading = null; s.remove(); no(); };
    document.head.append(s);
  });
  // data-zoom holds the part of the picture to start with: left, top, width, height in pixels. Empty means all of it.
  const go = (now) => {
    if (!want) return viewer.viewport.goHome(now);
    viewer.viewport.fitBounds(viewer.viewport.imageToViewportRectangle(...want), now);
  };
  const start = () => {
    viewer = OpenSeadragon({
      element: stage, showNavigationControl: false, maxZoomPixelRatio: 2, visibilityRatio: 0.6,
      gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
      immediateRender: matchMedia('(prefers-reduced-motion: reduce)').matches,
      tileSources: { Image: { xmlns: 'http://schemas.microsoft.com/deepzoom/2008', Url: root + tiles, Format: 'webp', Overlap: '1', TileSize: '512', Size: { Width: width, Height: height } } },
    });
    viewer.addHandler('open', () => go(true));
  };

  for (const a of links) a.addEventListener('click', async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    from = a;
    want = a.dataset.zoom ? a.dataset.zoom.split(',').map(Number) : null;
    text.textContent = help;
    box.showModal();
    try { await library(); } catch { text.textContent = 'The viewer could not be loaded. Please try again.'; return; }
    if (!box.open) return;
    if (!viewer) start();
    // the dialog had no size while it was closed
    else requestAnimationFrame(() => { viewer.forceResize(); go(true); });
  });
  box.addEventListener('click', (e) => {
    const { zoomBy, all, close } = e.target.dataset;
    if (close !== undefined) box.close();
    if (!viewer) return;
    if (zoomBy) { viewer.viewport.zoomBy(Number(zoomBy)); viewer.viewport.applyConstraints(); }
    if (all !== undefined) viewer.viewport.goHome();
  });
  box.addEventListener('close', () => from?.focus());
})();
