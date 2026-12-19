// The collective: Biblical indie rock artists who have signed up. Abe keeps the list alone.
//
// collective.json owns the record: { members: [ { id, name, joined } ] }.
//   id      short lowercase code (letters, digits, hyphens), unique; guest entries in site.json point to it
//   name    the artist's public name
//   joined  YYYY-MM-DD, the date the artist signed up to the collective
//   site    optional: the host name of the member's own website (example.com, no https:// and no path). Only sites listed
//           here may show the BIR Open Mic embed (/embed/). A website address is public by nature; no private details.
// A broken entry stops the build. Names only: the repo is public, so no private contact details.

const fs = require('fs');
const path = require('path');

function members(root) {
  const file = path.join(root, 'collective.json');
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(raw.members) ? raw.members : [];
  const seen = {};
  return list.map(function (m, i) {
    const where = 'collective.json members[' + i + ']';
    const id = String((m && m.id) || '').trim();
    const name = String((m && m.name) || '').trim();
    const joined = String((m && m.joined) || '').trim();
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(where + ' id must be lowercase letters, digits and hyphens, got: ' + id);
    if (seen[id]) throw new Error(where + ' id is used twice: ' + id);
    seen[id] = true;
    if (!name || name.length > 40) throw new Error(where + ' needs a name of 1 to 40 characters');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joined) || isNaN(Date.parse(joined))) throw new Error(where + ' (' + name + ') needs joined: the date (YYYY-MM-DD) they signed up');
    const site = String((m && m.site) || '').trim().toLowerCase();
    if (site && !/^(?=.{4,100}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(site)) throw new Error(where + ' (' + name + ') site must be a plain host name like example.com (no https://, no path), got: ' + site);
    return { id: id, name: name, joined: joined, site: site };
  });
}

module.exports = { members: members };
