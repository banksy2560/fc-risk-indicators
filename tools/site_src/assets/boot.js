/* colour scheme before first paint: dark unless the visitor stored Light, or System (follow the device) */
(function () {
  var s = null;
  try { s = localStorage.getItem('fc-theme'); } catch (e) {}
  if (s !== 'light' && s !== 'system') s = 'dark';
  document.documentElement.setAttribute('data-theme', s);
  if (s !== 'system') {
    var c = s === 'light' ? '#f8fafc' : '#07090e';
    var m = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < m.length; i++) m[i].setAttribute('content', c);
  }
  window.FC_V = document.documentElement.getAttribute('data-dver') || '';
  document.documentElement.classList.add('js');
})();
