// Short content hash of blog.css, used as ?v= on the stylesheet link so a
// phone that cached the old file for a week fetches the new one on the next
// deploy. Changes only when the CSS changes.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = crypto
  .createHash('md5')
  .update(fs.readFileSync(path.join(__dirname, '..', 'assets', 'blog.css')))
  .digest('hex')
  .slice(0, 8);
