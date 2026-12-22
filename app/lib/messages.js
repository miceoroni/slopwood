'use strict';
// Custom message blocks ("Message Channel" rows in the original), read from messages.json:
//   [{ "text": "...", "after": "HBO" }, { "text": "...", "before": "11", "from": "...", "until": "..." }]
// "after"/"before" name a channel by call letters, number or XMLTV id; "at": "start" or "end"
// puts a block at the top or bottom of the lineup. "from"/"until" are optional local times.
const fs = require('fs');

function parseTime(value, field, i) {
  if (value === undefined || value === null || value === '') return null;
  // A date on its own means local midnight (Date.parse would read it as UTC).
  const text = /^\d{4}-\d\d-\d\d$/.test(String(value).trim()) ? `${String(value).trim()}T00:00` : String(value);
  const t = Date.parse(text);
  if (Number.isNaN(t)) throw new Error(`message ${i + 1}: "${field}" is not a date and time: ${value}`);
  return t;
}

/** Validates the file's contents; returns { messages, problems }. Bad entries are skipped. */
function parseMessages(json) {
  const problems = [];
  if (!Array.isArray(json)) return { messages: [], problems: ['messages.json must be a list: [ ... ]'] };
  const messages = [];
  json.forEach((m, i) => {
    try {
      if (!m || typeof m !== 'object') throw new Error(`message ${i + 1} is not an object`);
      const text = String(m.text ?? '').trim();
      if (!text) throw new Error(`message ${i + 1} has no "text"`);
      const places = ['after', 'before', 'at'].filter((k) => m[k] !== undefined && m[k] !== '');
      if (places.length !== 1) throw new Error(`message ${i + 1} needs exactly one of "after", "before" or "at"`);
      const where = places[0];
      if (where === 'at' && !['start', 'end'].includes(String(m.at))) {
        throw new Error(`message ${i + 1}: "at" must be "start" or "end"`);
      }
      messages.push({ text, where, anchor: String(m[where]), from: parseTime(m.from, 'from', i), until: parseTime(m.until, 'until', i) });
    } catch (err) {
      problems.push(err.message);
    }
  });
  return { messages, problems };
}

function readMessages(file) {
  if (!fs.existsSync(file)) return { messages: [], problems: [] };
  let json;
  try {
    json = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return { messages: [], problems: [`messages.json could not be read: ${err.message}`] };
  }
  return parseMessages(json);
}

module.exports = { parseMessages, readMessages };
