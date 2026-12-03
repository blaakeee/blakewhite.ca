// "On this page" list: marks the section being read, and steps aside
// while a full-width figure (.wide-shot) passes. The list works without this.
(function () {
  var toc = document.querySelector('.toc');
  if (!toc) return;
  var links = Array.prototype.slice.call(toc.querySelectorAll('a'));
  var targets = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
  var ticking = false;

  function update() {
    ticking = false;
    var current = 0;
    for (var i = 0; i < targets.length; i++) {
      if (targets[i] && targets[i].getBoundingClientRect().top <= 160) current = i;
    }
    // A short last section never reaches the top: at the very bottom, mark it.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = targets.length - 1;
    links.forEach(function (a, i) {
      if (i === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    var tocBox = toc.getBoundingClientRect();
    var blocked = Array.prototype.some.call(document.querySelectorAll('.wide-shot'), function (f) {
      var r = f.getBoundingClientRect();
      return r.right > tocBox.left && r.bottom > tocBox.top && r.top < tocBox.bottom;
    });
    toc.classList.toggle('toc--hidden', blocked);
  }

  function onScroll() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
