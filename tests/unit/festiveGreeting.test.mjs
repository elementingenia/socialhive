// Unit tests for lib/festiveGreeting.js -- when the fireworks play, and for whom.
//   npm run test:unit
// Every time is passed in; nothing here reads the real clock.

import { GREETING, isPreview, isInWindow, msUntilStart, seenKey, firstNameOf, greetingLine } from '../../lib/festiveGreeting.js'

let pass = 0, fail = 0
const eq = (a, b, m) => { a === b ? pass++ : (fail++, console.log('  ✗', `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`)) }
const at = (s) => new Date(s)

// ── window, Sydney time ──
eq(isInWindow(at('2026-12-31T23:59:59+11:00')), false, 'a second before midnight')
eq(isInWindow(at('2027-01-01T00:00:00+11:00')), true, 'midnight exactly')
eq(isInWindow(at('2026-12-31T13:00:00Z')), true, 'the same instant written in UTC')
eq(isInWindow(at('2027-01-07T23:59:59+11:00')), true, 'end of 7 January')
eq(isInWindow(at('2027-01-08T00:00:00+11:00')), false, '8 January: off')
eq(isInWindow(at('2028-01-01T00:00:00+11:00')), false, 'next year: off')

eq(msUntilStart(at('2026-12-31T23:59:00+11:00')), 60000, 'one minute to go')
eq(msUntilStart(at('2027-01-01T00:00:00+11:00')), null, 'started')

// ── preview link ──
eq(isPreview('?fireworks=preview'), true, 'preview')
eq(isPreview('?event=1&fireworks=preview'), true, 'preview with other params')
eq(isPreview('?fireworks=1'), false, 'anything else')
eq(isPreview(''), false, 'no params')

// ── remembered per resident ──
eq(seenKey('a') !== seenKey('b'), true, 'two residents on one tablet each get it')
eq(seenKey('a').includes(GREETING.id), true, 'a new greeting plays again')

// ── names ──
eq(firstNameOf('Margaret Smith'), 'Margaret', 'first word')
eq(firstNameOf('Jan.'), 'Jan', 'trailing full stop')
eq(firstNameOf('Hermi@26'), 'Hermi', 'symbols and digits')
eq(firstNameOf('Mary-Anne Smith'), 'Mary-Anne', 'hyphenated')
eq(firstNameOf("D'Arcy Jones"), "D'Arcy", 'apostrophe')
eq(firstNameOf('  Zoë  '), 'Zoë', 'accents and spaces')
eq(firstNameOf(null), '', 'nothing')
eq(greetingLine({ display_name: 'Bob Collard', name: 'Robert Collard' }), 'Happy New Year, Bob!', 'display name wins')
eq(greetingLine({ display_name: '92', name: 'Julie Fletcher' }), 'Happy New Year, Julie!', 'falls back to real name')
eq(greetingLine({}), 'Happy New Year!', 'no name at all')

console.log(`festiveGreeting: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
