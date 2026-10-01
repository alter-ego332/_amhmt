window.MK = window.MK || {};
MK.WishAPI = (() => {
  'use strict';
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const configured = MK.SiteConfig?.wishApiOrigin || '';
  let remote = '';
  if (!local && configured) {
    const url = new URL(configured);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
      throw new Error('wishApiOrigin must be an HTTPS origin without credentials or a path.');
    }
    remote = url.origin;
  }
  return Object.freeze({
    endpoint: remote ? remote + '/api/wishes' : 'api/wishes',
    staticMemories: !!remote || location.hostname.endsWith('.github.io'),
  });
})();
