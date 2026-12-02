import test from 'node:test';
import assert from 'node:assert/strict';
import { formattedGrid, identifyMapCRS } from '../docs/portal/coordinates.mjs';
import { decodeGroup } from '../docs/portal/core.mjs';
import { customPinLabelFields, pinLabelLines } from '../docs/portal/pin-labels.mjs';

test('synced converter notes expose each populated column, including zero and custom names', () => {
  const items = { 'layer-drill': { kind: 'layer', layerID: 'drill', isDeleted: false } };
  const notes = [
    'Free-form note\r\nActual Depth: 24\r\nAZI: 0\r\nDIP: 90',
    'EOH: 66\nAzI: 90\nComments: Re-drill required: keep clear\nRock type: Basalt\nEmpty: ',
  ];
  notes.forEach((note, index) => {
    items[`pin-drill-${index}`] = {
      kind: 'pin', layerID: 'drill', isDeleted: false,
      pin: { id: String(index), name: `Collar ${index}`, latitude: -22, longitude: 119, note },
    };
  });
  const [{ pins }] = decodeGroup({ items, isDeleted: false });
  assert.deepEqual(customPinLabelFields(pins), [
    ['note:actual depth', 'Actual Depth'], ['note:azi', 'AZI'], ['note:comments', 'Comments'],
    ['note:dip', 'DIP'], ['note:eoh', 'EOH'], ['note:rock type', 'Rock type'],
  ]);
  const selected = ['note:eoh', 'note:actual depth', 'note:azi', 'note:comments'];
  assert.deepEqual(pinLabelLines(pins[0], selected), ['Actual Depth: 24', 'AZI: 0']);
  assert.deepEqual(pinLabelLines(pins[1], selected), ['EOH: 66', 'AzI: 90', 'Comments: Re-drill required: keep clear']);
});

test('pin labels default to the name and allow metadata-only labels or no labels', () => {
  const pin = { name: 'Collar 1', mineSite: 'Demo site', unitID: '', note: 'Ready\nfor logging' };
  assert.deepEqual(pinLabelLines(pin), ['Collar 1']);
  assert.deepEqual(pinLabelLines(pin, ['mineSite', 'unitID', 'note']), ['Site: Demo site', 'Note: Ready for logging']);
  assert.deepEqual(pinLabelLines(pin, []), []);
});

test('grid labels match the active map while saved grid fields reflect the pin', () => {
  const pin = { latitude: -22, longitude: 119, easting: 654321, northing: 7654321 };
  const { crs } = identifyMapCRS(28350);
  const grid = formattedGrid(pin, crs);
  const selected = ['easting', 'northing', 'grid', 'savedEasting', 'savedNorthing'];
  assert.deepEqual(pinLabelLines(pin, selected, crs), [
    `Easting: ${grid.eastingText}`, `Northing: ${grid.northingText}`, `Coordinate system: ${grid.label}`,
    'Saved easting: 654321', 'Saved northing: 7654321',
  ]);
});
