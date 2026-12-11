local forecast = dofile("Spoons/DWDWeather.spoon/forecast.lua")

local M = forecast.MISSING

-- 2026-12-11 00:00 local time (make test pins TZ, UTC+1 in December), as the API's series start
local midnight = os.time({ year = 2026, month = 12, day = 11, hour = 0 })
local hour = 3600

-- a station as the API returns it, from midnight with hourly values
local function station(overrides)
  local s = {
    forecast1 = {
      start = midnight * 1000, timeStep = hour * 1000,
      temperature = { 40, 30, 26, 26, 23, 19, 16, 10, 1, 5, 6, 22, 25, 28 },
      precipitationTotal = { M, M, M, M, M, M, M, M, 0, M, 2, 3, 0, 15 },
      icon = { M, M, M, M, M, M, M, 2, 16, 15, 7, 7, 4, 8 },
      isDay = { false, false, false, false, false, false, false, false, true, true, true, true, true, true },
    },
    days = {
      { dayDate = "2026-12-11", temperatureMin = 1, temperatureMax = 30, precipitation = 47, icon = 7 },
      { dayDate = "2026-12-12", temperatureMin = 9, temperatureMax = 20, precipitation = 33, icon = 14 },
      { dayDate = "2026-12-13", temperatureMin = -6, temperatureMax = 37, precipitation = 0, icon = 1 },
      { dayDate = "2026-12-14", temperatureMin = M, temperatureMax = 16, precipitation = 32, icon = 12 },
    },
    warnings = {},
  }
  for k, v in pairs(overrides or {}) do s[k] = v end
  return s
end

describe("forecast.parseCatalogue", function()
  local text = table.concat({
    "ID    ICAO NAME                 LAT    LON     ELEV",
    "----- ---- -------------------- -----  ------- -----",
    "01001 ENJA JAN MAYEN             70.56   -8.40    10",
    "10865 ---- MUENCHEN STADT        48.10   11.32   515",
    " G369 ---- SCHWABMUENCHEN        48.11   10.47   556",
  }, "\n")

  it("reads ID, name and position, skipping the header lines", function()
    local st = forecast.parseCatalogue(text)
    assert.are.equal(3, #st)
    assert.are.equal("10865", st[2].id)
    assert.are.equal("MUENCHEN STADT", st[2].name)
    assert.are.equal("G369", st[3].id)
  end)

  it("reads positions as degrees and minutes", function()
    local st = forecast.parseCatalogue(text)
    assert.is_true(math.abs(st[2].lat - (48 + 10 / 60)) < 1e-9)
    assert.is_true(math.abs(st[1].lon - -(8 + 40 / 60)) < 1e-9)
  end)
end)

describe("forecast.findStations", function()
  local stations = {
    { id = "10865", name = "MUENCHEN STADT" },
    { id = "10870", name = "MUENCHEN-FL." },
    { id = "10471", name = "LEIPZIG" },
    { id = "10469", name = "LEIPZIG/SCHKEUDITZ" },
    { id = "G369", name = "SCHWABMUENCHEN" },
    { id = "10400", name = "DUESSELDORF" },
    { id = "99999", name = "LEIPZIG-HOLZHAUSEN" },
  }
  local function ids(list)
    local out = {}
    for _, s in ipairs(list) do out[#out + 1] = s.id end
    return table.concat(out, ",")
  end

  it("puts an exact match first, then whole-word prefixes", function()
    assert.are.equal("10471,10469,99999", ids(forecast.findStations(stations, "Leipzig")))
  end)

  it("spells out umlauts and ignores case and punctuation", function()
    assert.are.equal("10400", ids(forecast.findStations(stations, "Düsseldorf")))
    assert.are.equal("10469", ids(forecast.findStations(stations, "leipzig schkeuditz")))
    assert.are.equal("10865,10870,G369", ids(forecast.findStations(stations, "München")))
  end)

  it("finds nothing for an empty or unknown name", function()
    assert.are.equal("", ids(forecast.findStations(stations, "")))
    assert.are.equal("", ids(forecast.findStations(stations, "Hamburg")))
  end)
end)

describe("forecast.isStationId", function()
  it("tells station IDs from town names", function()
    assert.is_true(forecast.isStationId("10865"))
    assert.is_true(forecast.isStationId(" G005 "))
    assert.is_false(forecast.isStationId("Leipzig"))
    assert.is_false(forecast.isStationId("BONN"))
    assert.is_false(forecast.isStationId("123456"))
    assert.is_false(forecast.isStationId(nil))
  end)
end)

describe("forecast.titleCase", function()
  it("capitalises each word of a catalogue name", function()
    assert.are.equal("Muenchen-Fl.", forecast.titleCase("MUENCHEN-FL."))
    assert.are.equal("Muenchen Stadt", forecast.titleCase("MUENCHEN STADT"))
  end)
end)

describe("forecast formatting", function()
  it("rounds temperatures without a minus zero", function()
    assert.are.equal("3°", forecast.temp(2.8))
    assert.are.equal("-1°", forecast.temp(-0.6))
    assert.are.equal("0°", forecast.temp(-0.3))
    assert.are.equal("–", forecast.temp(nil))
    assert.are.equal("0.0°", forecast.tempExact(-0.04))
    assert.are.equal("-1.5°", forecast.tempExact(-1.5))
  end)

  it("formats rain", function()
    assert.are.equal("0 mm", forecast.mm(0))
    assert.are.equal("0.4 mm", forecast.mm(0.4))
    assert.are.equal("12 mm", forecast.mm(11.6))
  end)

  it("maps icon numbers to a glyph and text, with night glyphs", function()
    assert.are.equal("light rain", forecast.condition(7, true).text)
    assert.are.equal("🌙", forecast.condition(1, false).glyph)
    assert.are.equal("☀️", forecast.condition(1, true).glyph)
    assert.are.equal("🌧", forecast.condition(7, false).glyph)
    assert.are.equal("", forecast.condition(99).text)
  end)
end)

describe("forecast.current", function()
  it("takes the values of the current hour", function()
    local now = forecast.current(station(), midnight + 10 * hour + 20 * 60) -- 10:20
    assert.are.equal(0.6, now.temp)
    assert.are.equal(0.2, now.precip)
    assert.are.equal(7, now.icon)
    assert.is_true(now.isDay)
  end)

  it("falls back to the nearest hour with data, earlier first", function()
    local now = forecast.current(station(), midnight + 9 * hour + 5 * 60) -- 09:05, no rain value
    assert.are.equal(0.5, now.temp)
    assert.are.equal(0, now.precip)
  end)

  it("is nil without a series", function()
    assert.is_nil(forecast.current({}, midnight))
    assert.is_nil(forecast.current(nil, midnight))
  end)
end)

describe("forecast.hours", function()
  it("lists hours from the current one, with nil for missing values", function()
    local hours = forecast.hours(station(), midnight + 9 * hour + 30 * 60, 3)
    assert.are.equal(3, #hours)
    assert.are.equal(midnight + 9 * hour, hours[1].time)
    assert.are.equal(0.5, hours[1].temp)
    assert.is_nil(hours[1].precip)
    assert.are.equal(0.2, hours[2].precip)
  end)

  it("stops at the end of the series", function()
    local hours = forecast.hours(station(), midnight + 12 * hour, 12)
    assert.are.equal(2, #hours)
  end)
end)

describe("forecast.today and forecast.days", function()
  local now = midnight + 10 * hour

  it("finds today's min, max and rain", function()
    local today = forecast.today(station(), now)
    assert.are.equal(0.1, today.min)
    assert.are.equal(3.0, today.max)
    assert.are.equal(4.7, today.precip)
  end)

  it("lists the days after today, up to a count", function()
    local days = forecast.days(station(), now, 2)
    assert.are.equal(2, #days)
    assert.are.equal("2026-12-12", days[1].date)
    assert.are.equal(-0.6, days[2].min)
    assert.are.equal("Sat 12", forecast.dayLabel(days[1]))
  end)

  it("leaves missing values nil", function()
    local days = forecast.days(station(), now, 5)
    assert.are.equal(3, #days)
    assert.is_nil(days[3].min)
  end)
end)

describe("forecast.warnings", function()
  local now = midnight + 10 * hour
  local function warning(level, event, startH, endH)
    return { level = level, event = event, start = (midnight + startH * hour) * 1000,
             ["end"] = (midnight + endH * hour) * 1000, description = "…" }
  end

  it("keeps the ones not over yet, most severe first", function()
    local s = station({ warnings = {
      warning(1, "FROST", 18, 34),
      warning(2, "LEICHTER SCHNEEFALL", 6, 13),
      warning(1, "GLÄTTE", 0, 9),
    } })
    local ws = forecast.warnings(s, now)
    assert.are.equal(2, #ws)
    assert.are.equal("Leichter Schneefall", ws[1].event)
    assert.are.equal("Frost", ws[2].event)
  end)

  it("keeps umlauts when changing the case", function()
    local ws = forecast.warnings(station({ warnings = { warning(2, "STURMBÖEN", 6, 13) } }), now)
    assert.are.equal("Sturmböen", ws[1].event)
  end)

  it("says when a warning applies", function()
    local ws = forecast.warnings(station({ warnings = {
      warning(2, "A", 6, 13), warning(1, "B", 15, 18), warning(1, "C", 30, 42), warning(1, "D", 6, 34),
    } }), now)
    local by = {}
    for _, w in ipairs(ws) do by[w.event] = forecast.warningTime(w, now) end
    assert.are.equal("until 13:00", by.A)
    assert.are.equal("from 15:00", by.B)
    assert.are.equal("Sat 06:00–18:00", by.C)
    assert.are.equal("until Sat 10:00", by.D)
  end)

  it("copes with no warnings", function()
    assert.are.same({}, forecast.warnings(station({ warnings = nil }), now))
  end)
end)

describe("forecast.strip", function()
  local hours = forecast.hours(station(), midnight + 8 * hour, 6) -- 08:00 to 13:00

  it("places one point per hour with data, higher for warmer", function()
    local s = forecast.strip(hours, 120, 60, { labelH = 10, labelEvery = 3 })
    assert.are.equal(6, s.n)
    assert.are.equal(10, s.points[1].x)
    assert.is_true(s.points[6].y < s.points[1].y)
    for _, p in pairs(s.points) do
      assert.is_true(p.y >= 13 and p.y <= 47)
    end
  end)

  it("draws rain bars only for hours with rain", function()
    local s = forecast.strip(hours, 120, 60, { labelH = 10 })
    assert.are.equal(3, #s.bars) -- 10:00, 11:00, 13:00
  end)

  it("labels every few hours with hour and temperature", function()
    local s = forecast.strip(hours, 120, 60, { labelEvery = 3 })
    assert.are.equal(2, #s.labels)
    assert.are.equal("08", s.labels[1].hour)
    assert.are.equal("0°", s.labels[1].temp)
    assert.are.equal("11", s.labels[2].hour)
  end)

  it("is empty without hours", function()
    local s = forecast.strip({}, 120, 60)
    assert.are.same({}, s.points)
  end)
end)

-- ---------------------------------------------------------------- air quality

local airquality = dofile("Spoons/DWDWeather.spoon/airquality.lua")

describe("airquality.fillNulls", function()
  it("turns nulls in arrays into empty strings, also several in a row", function()
    assert.are.equal('["a","",""," ",1]', airquality.fillNulls('["a",null,null," ",1]'))
    assert.are.equal('["",""]', airquality.fillNulls('[null, null]'):gsub(" ", ""))
  end)

  it("leaves object values and strings alone", function()
    assert.are.equal('{"x":null,"y":"null"}', airquality.fillNulls('{"x":null,"y":"null"}'))
  end)
end)

-- rows as /stations/json has them, after fillNulls
local function stationRow(id, code, name, city, lon, lat, setting, type_, activeTo)
  return { id, code, name, city, "", "1984-11-01", activeTo or "", lon, lat, "3", "1", "1",
           "BY", "Bayern", setting, "", type_, "Street", "", "80000" }
end
local stationsJson = { data = {
  ["1"] = stationRow("1", "DEBY039", "München/Johanneskirchen", "München", "11.6476", "48.1731", "suburban area", "background"),
  ["2"] = stationRow("2", "DEBY115", "München/Landshuter Allee", "München", "11.5365", "48.1497", "urban area", "traffic"),
  ["3"] = stationRow("3", "DEBY089", "München/Lothstraße", "München", "11.5546", "48.1546", "urban area", "background"),
  ["4"] = stationRow("4", "DEBY999", "Closed", "München", "11.5500", "48.1500", "urban area", "background", "2020-01-01"),
  ["5"] = stationRow("5", "DEBY072", "Forest", "Ebersberg", "11.5400", "48.1400", "rural regional", "background"),
} }

describe("airquality.parseStations", function()
  it("reads code, name, position and kind, sorted by code", function()
    local st = airquality.parseStations(stationsJson)
    assert.are.equal(5, #st)
    assert.are.equal("DEBY039", st[1].code)
    assert.are.equal(48.1731, st[1].lat)
    assert.are.equal("background", st[1].type)
    assert.is_true(st[1].active)
    assert.is_false(airquality.findStation(st, "DEBY999").active)
  end)

  it("copes with a broken answer", function()
    assert.are.same({}, airquality.parseStations(nil))
    assert.are.same({}, airquality.parseStations({ data = "x" }))
  end)
end)

describe("airquality.findStation", function()
  local st = airquality.parseStations(stationsJson)
  it("finds a station by code, any case, or by ID", function()
    assert.are.equal("DEBY089", airquality.findStation(st, "deby089").code)
    assert.are.equal("DEBY115", airquality.findStation(st, "2").code)
    assert.is_nil(airquality.findStation(st, "DEHE001"))
  end)
end)

describe("airquality.nearest", function()
  local st = airquality.parseStations(stationsJson)
  it("prefers active urban and suburban background stations", function()
    -- right next to the closed station, the traffic one and the rural one
    local s, d = airquality.nearest(st, 48.15, 11.54)
    assert.are.equal("DEBY089", s.code)
    assert.is_true(d > 0.5 and d < 2)
  end)

  it("falls back to any active station", function()
    local only = { airquality.findStation(st, "DEBY115"), airquality.findStation(st, "DEBY999") }
    assert.are.equal("DEBY115", airquality.nearest(only, 48.15, 11.54).code)
    assert.is_nil(airquality.nearest({}, 48.15, 11.54))
  end)
end)

describe("airquality.latest and readings", function()
  local json = { data = { ["121"] = {
    ["2026-12-11 08:00:00"] = { "2026-12-11 09:00:00", 1, 0, { 5, 30, 1, "1.5" } },
    ["2026-12-11 09:00:00"] = { "2026-12-11 10:00:00", 2, 1,
      { 9, 4, 0, "0.8" }, { 1, 5, 0, "0.556" }, { 3, 26, 1, "1.021" }, { 5, 38, 2, "2.241" } },
  } } }

  it("takes the last hour, with its end time and index", function()
    local l = airquality.latest(json)
    assert.are.equal(os.time({ year = 2026, month = 12, day = 11, hour = 10, min = 0, sec = 0 }), l.time)
    assert.are.equal(2, l.index)
    assert.is_true(l.incomplete)
    assert.are.same({ value = 38, index = 2 }, l.values[5])
  end)

  it("lists the pollutants in display order", function()
    local labels = {}
    for _, r in ipairs(airquality.readings(airquality.latest(json))) do
      labels[#labels + 1] = r.label .. "=" .. r.value .. "/" .. r.index
    end
    assert.are.equal("PM2.5=4/0 PM10=5/0 NO2=38/2 O3=26/1", table.concat(labels, " "))
  end)

  it("is nil without data, and drops an index outside 0-4", function()
    assert.is_nil(airquality.latest({ data = {} }))
    assert.is_nil(airquality.latest(nil))
    local l = airquality.latest({ data = { ["1"] = { ["2026-12-11 09:00:00"] = { "2026-12-11 10:00:00", 5, 1 } } } })
    assert.is_nil(l.index)
    assert.are.same({}, airquality.readings(l))
  end)
end)

describe("airquality.queryParams and shortName", function()
  it("asks for yesterday and today", function()
    local now = os.time({ year = 2026, month = 1, day = 1, hour = 0, min = 30 })
    assert.are.equal("date_from=2025-12-31&time_from=1&date_to=2026-01-01&time_to=24", airquality.queryParams(now))
  end)

  it("drops the city from the station name", function()
    assert.are.equal("Lothstraße", airquality.shortName({ name = "München Lothstraße", city = "München" }))
    assert.are.equal("München/Lothstraße", airquality.shortName({ name = "München/Lothstraße", city = "München" }))
    assert.are.equal("DEBY1", airquality.shortName({ code = "DEBY1" }))
  end)
end)
