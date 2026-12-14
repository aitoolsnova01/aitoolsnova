/* Newsletter email capture is disabled until double opt-in, delivery and
   unsubscribe are implemented. Existing placeholders now link to RSS only. */
(function () {
  'use strict';
  function render() {
    var hosts = document.querySelectorAll('[data-atn-newsletter]');
    hosts.forEach(function (host) {
      if (host.getAttribute('data-atn-ready')) return;
      host.setAttribute('data-atn-ready', '1');
      host.innerHTML =
        '<div class="atn-rss-follow">' +
          '<h3>Follow AIToolsNova updates</h3>' +
          '<p>Use the public RSS feed to follow new guides. No email address is collected.</p>' +
          '<a href="/feed.xml" rel="alternate" type="application/rss+xml">Open RSS feed</a>' +
        '</div>';
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }
})();
