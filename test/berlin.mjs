// The tests' time zone: the person's. Imported first by shape.test.mjs, before anything reads the clock, so the window's edges
// are checked where a local day and its UTC date differ (east of UTC).
process.env.TZ = 'Europe/Berlin';
