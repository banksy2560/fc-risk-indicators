/* Old catalogue addresses lived on /. The hash is not sent to the server, so this
   runs before paint and sends /#ML-MULE, /?… and similar links to /browse with
   the query and hash unchanged. Landing section hashes such as #how stay here. */
(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/' && path !== '/index.html') return;
  var hash = location.hash.slice(1);
  var stay = { top: 1, main: 1, how: 1, domains: 1, mapper: 1, status: 1, questions: 1 };
  var id = hash;
  try { id = decodeURIComponent(hash); } catch (e) {}
  var head = id.split('&')[0];
  var key = head.indexOf('=') === -1 ? head : head.split('=')[0];
  if (location.search || (hash && !Object.prototype.hasOwnProperty.call(stay, key))) {
    location.replace('/browse' + location.search + location.hash);
  }
})();
