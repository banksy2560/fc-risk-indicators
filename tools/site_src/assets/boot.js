/* colour scheme before first paint: dark unless the visitor stored Light, or System (follow the device) */
(function () {
  var s = null;
  try { s = localStorage.getItem('fc-theme'); } catch (e) {}
  if (s !== 'light' && s !== 'system') s = 'dark';
  document.documentElement.setAttribute('data-theme', s);
  var m = document.querySelectorAll('meta[name="theme-color"]');
  for (var i = 0; i < m.length; i++) m[i].setAttribute('content', s === 'dark' || (s === 'system' && /dark/.test(m[i].media)) ? '#170f1f' : '#fbf7fb');
  window.FC_V = document.documentElement.getAttribute('data-dver') || '';
  document.documentElement.classList.add('js');
  if (location.hash.length > 1) document.documentElement.setAttribute('data-deep', '');   // flow.js takes it off once the entry is drawn
})();
