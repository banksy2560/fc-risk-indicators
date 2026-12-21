/* colour scheme before first paint: light unless the visitor stored Dark, or System (follow the device) */
(function () {
  var s = null;
  try { s = localStorage.getItem('fc-theme'); } catch (e) {}
  if (s !== 'dark' && s !== 'system') s = 'light';
  document.documentElement.setAttribute('data-theme', s);
  if (s !== 'system') {
    var c = s === 'dark' ? '#0b1220' : '#f6f9fc';
    var m = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < m.length; i++) m[i].setAttribute('content', c);
  }
  window.FC_V = document.documentElement.getAttribute('data-dver') || '';
  document.documentElement.classList.add('js');
})();
