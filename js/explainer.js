// Explainer panels (explainers/*.html) report their height so each iframe fits its panel with no inner scrollbar.
window.addEventListener('message', function (e) {
  if (!e.data || e.data.type !== 'explainer-height') return;
  document.querySelectorAll('iframe.explainer').forEach(function (frame) {
    if (frame.contentWindow === e.source) frame.style.height = e.data.height + 'px';
  });
});
