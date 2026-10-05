(function() {
  if (window._googleAdsInitialized) return;
  window._googleAdsInitialized = true;

  function signalGooglefcPresent() {
    if (!window.frames['googlefcPresent']) {
      if (document.body) {
        var iframe = document.createElement('iframe');
        iframe.style = 'width: 0; height: 0; border: none; z-index: -1000; left: -1000px; top: -1000px; display: none;';
        iframe.name = 'googlefcPresent';
        document.body.appendChild(iframe);
      } else {
        setTimeout(signalGooglefcPresent, 0);
      }
    }
  }
  signalGooglefcPresent();

  // Load Google AdSense
  var s1 = document.createElement('script');
  s1.async = true;
  s1.crossOrigin = 'anonymous';
  s1.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8779273358415917';
  document.head.appendChild(s1);

  // Load Google Funding Choices Messages
  var s2 = document.createElement('script');
  s2.async = true;
  s2.src = 'https://fundingchoicesmessages.google.com/i/pub-8779273358415917?ers=1';
  document.head.appendChild(s2);

  // Load Funding Choices Ad-Blocking Recovery & Protection
  var s3 = document.createElement('script');
  s3.async = true;
  s3.src = '/assets/fc-recovery.js';
  document.head.appendChild(s3);
})();
