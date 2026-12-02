import { formattedGrid } from './coordinates.mjs';
import { swiftDate } from './core.mjs';

export const DEFAULT_PIN_LABEL_FIELDS = Object.freeze(['name']);
export const PIN_LABEL_LINE_HEIGHT = 13;

const coordinate = (value, digits) => Number.isFinite(value) ? value.toFixed(digits) : '';
const compact = value => String(value ?? '').trim().replace(/\s+/gu, ' ');
const standardFields = new Map([
  ['name', { label: 'Pin name' }],
  ['unitID', { label: 'Unit ID' }],
  ['mineSite', { label: 'Site / Field ID', prefix: 'Site' }],
  ['layerName', { label: 'Layer' }],
  ['timestamp', { label: 'Recorded date and time', prefix: 'Recorded', read: pin => {
    const date = swiftDate(pin.timestamp);
    return date && Number.isFinite(date.getTime()) ? date.toLocaleString() : '';
  } }],
  ['note', { label: 'Note' }],
  ['easting', { label: 'Easting', read: (_pin, grid) => grid()?.eastingText }],
  ['northing', { label: 'Northing', read: (_pin, grid) => grid()?.northingText }],
  ['grid', { label: 'Coordinate system', read: (_pin, grid) => grid()?.label }],
  ['latitude', { label: 'WGS84 latitude', prefix: 'Latitude', read: pin => coordinate(pin.latitude, 7) }],
  ['longitude', { label: 'WGS84 longitude', prefix: 'Longitude', read: pin => coordinate(pin.longitude, 7) }],
  ['savedEasting', { label: 'Saved easting', read: pin => pin.easting }],
  ['savedNorthing', { label: 'Saved northing', read: pin => pin.northing }]
]);

export const PIN_LABEL_FIELDS = [...standardFields].map(([key, { label }]) => [key, label]);

// The iOS table converter stores selected columns in the synced note as "Field: value" lines.
function fieldsFromNote(note) {
  const fields = new Map();
  if (typeof note !== 'string') return fields;
  for (const line of note.split(/\r\n?|\n/)) {
    const match = line.trim().match(/^([^:]+):[ \t]+(.+)$/u);
    if (!match) continue;
    const label = compact(match[1]);
    const value = compact(match[2]);
    if (!label || !value) continue;
    const key = `note:${label.toLowerCase()}`;
    if (!fields.has(key)) fields.set(key, { label, values: [] });
    fields.get(key).values.push(value);
  }
  return fields;
}

export function customPinLabelFields(pins) {
  const options = new Map();
  for (const pin of pins) {
    for (const [key, { label }] of fieldsFromNote(pin.note)) {
      if (!options.has(key)) options.set(key, label);
    }
  }
  return [...options].sort((a, b) => a[1].localeCompare(b[1]));
}

function shorten(text, limit) {
  if (text.length <= limit) return text;
  const characters = Array.from(text);
  return characters.length <= limit ? text : characters.slice(0, limit - 1).join('') + '…';
}

export function pinLabelLines(pin, selected = DEFAULT_PIN_LABEL_FIELDS, crs = null) {
  const lines = [];
  let grid, custom;
  const getGrid = () => {
    if (grid === undefined) grid = formattedGrid(pin, crs);
    return grid;
  };
  for (const key of selected) {
    const field = standardFields.get(key);
    if (field) {
      const value = compact(field.read ? field.read(pin, getGrid) : pin[key]);
      if (value) lines.push(key === 'name' ? shorten(value, 35) : shorten(`${field.prefix || field.label}: ${value}`, 72));
    } else if (key.startsWith('note:')) {
      custom ??= fieldsFromNote(pin.note);
      const entry = custom.get(key);
      if (entry) lines.push(shorten(`${entry.label}: ${entry.values.join(' · ')}`, 72));
    }
  }
  return lines;
}
