// Exposes site.json's tip link to the blog templates as {{ tip }}.
// null when tip.url is empty, so the footer renders nothing.
const fs = require('fs');
const path = require('path');
const { tipLink } = require('../../lib/tip.js');

module.exports = tipLink(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'site.json'), 'utf8')));
