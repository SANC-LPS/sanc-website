// Exposes site.json's newsletter signup link to the blog templates as {{ newsletter }}.
// null when newsletter.url is empty, so no signup box renders.
const fs = require('fs');
const path = require('path');
const { newsletterLink } = require('../../lib/newsletter.js');

module.exports = newsletterLink(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'site.json'), 'utf8')));
