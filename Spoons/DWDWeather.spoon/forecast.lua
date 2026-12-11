-- Plain-Lua part of DWDWeather (no hs.*), tested in spec/dwd_weather_spec.lua.
-- Works on the JSON of the DWD app API
-- (https://app-prod-ws.warnwetter.de/v30/stationOverviewExtended?stationIds=…,
-- documented at https://dwd.api.bund.dev/) and on DWD's MOSMIX station
-- catalogue (mosmix_stationskatalog.cfg), which maps town names to station IDs.
local M = {}

-- The API's value for "no data" in its series
M.MISSING = 32767

local function num(v)
    if type(v) ~= "number" or v == M.MISSING then return nil end
    return v
end

-- ---------------------------------------------------------------- stations

-- "52.28" in the catalogue is 52°28', not 52.28°
local function degMin(s)
    local v = tonumber(s)
    if not v then return nil end
    local sign = v < 0 and -1 or 1
    v = math.abs(v)
    local deg = math.floor(v)
    return sign * (deg + (v - deg) * 100 / 60)
end

local function trim(s)
    return (s:gsub("^%s+", ""):gsub("%s+$", ""))
end

-- The stations in the MOSMIX catalogue's fixed-width text, in file order:
-- { id = "10865", name = "MUENCHEN STADT", lat = 48.17, lon = 11.53 }
function M.parseCatalogue(text)
    local stations = {}
    for line in (text or ""):gmatch("[^\r\n]+") do
        local id = trim(line:sub(1, 5))
        if id:match("^%w+$") and id ~= "ID" then
            stations[#stations + 1] = {
                id = id,
                name = trim(line:sub(12, 31)),
                lat = degMin(line:sub(33, 38)),
                lon = degMin(line:sub(39, 46)),
            }
        end
    end
    return stations
end

-- Upper case, umlauts spelt out as in the catalogue (MUENCHEN), and anything
-- but letters and digits turned into single spaces
function M.normalize(name)
    local s = (name or ""):gsub("ä", "ae"):gsub("ö", "oe"):gsub("ü", "ue")
        :gsub("Ä", "AE"):gsub("Ö", "OE"):gsub("Ü", "UE"):gsub("ß", "SS")
    s = s:upper():gsub("[^%w]+", " ")
    return trim(s)
end

-- True if `s` looks like a station ID (10865, G005, X104) rather than a town:
-- up to five letters and digits with at least one digit
function M.isStationId(s)
    if type(s) ~= "string" then return false end
    local id = s:match("^%s*(%w+)%s*$")
    return id ~= nil and #id <= 5 and id:find("%d") ~= nil
end

-- Stations whose name matches `query`: exact matches first, then names
-- starting with it as a whole word ("Muenchen" → MUENCHEN STADT), then names
-- containing it; within each group in catalogue order.
function M.findStations(stations, query)
    local q = M.normalize(query)
    if q == "" then return {} end
    local exact, prefix, contains = {}, {}, {}
    for _, st in ipairs(stations) do
        local n = M.normalize(st.name)
        if n == q then
            exact[#exact + 1] = st
        elseif n:sub(1, #q + 1) == q .. " " then
            prefix[#prefix + 1] = st
        elseif n:find(q, 1, true) then
            contains[#contains + 1] = st
        end
    end
    local all = exact
    for _, st in ipairs(prefix) do all[#all + 1] = st end
    for _, st in ipairs(contains) do all[#all + 1] = st end
    return all
end

-- "MUENCHEN-FL." → "Muenchen-Fl.", "KOELN (BOTAN.GART.)" → "Koeln (Botan.Gart.)"
function M.titleCase(name)
    return ((name or ""):lower():gsub("(%a)(%a*)", function(a, b) return a:upper() .. b end))
end

-- ---------------------------------------------------------------- weather

-- The DWD app's icon numbers. Not documented by DWD; this is the numbering
-- the app's icon set uses. `night` replaces the glyph when the sun is down.
M.conditions = {
    [1]  = { glyph = "☀️", night = "🌙", text = "sunny" },
    [2]  = { glyph = "🌤", night = "🌙", text = "partly cloudy" },
    [3]  = { glyph = "⛅", night = "☁️", text = "mostly cloudy" },
    [4]  = { glyph = "☁️", text = "overcast" },
    [5]  = { glyph = "🌫", text = "fog" },
    [6]  = { glyph = "🌫", text = "freezing fog" },
    [7]  = { glyph = "🌧", text = "light rain" },
    [8]  = { glyph = "🌧", text = "rain" },
    [9]  = { glyph = "🌧", text = "heavy rain" },
    [10] = { glyph = "🌧", text = "light freezing rain" },
    [11] = { glyph = "🌧", text = "freezing rain" },
    [12] = { glyph = "🌨", text = "rain and snow" },
    [13] = { glyph = "🌨", text = "sleet" },
    [14] = { glyph = "🌨", text = "light snow" },
    [15] = { glyph = "❄️", text = "snow" },
    [16] = { glyph = "❄️", text = "heavy snow" },
    [17] = { glyph = "🌨", text = "hail" },
    [18] = { glyph = "🌦", text = "sun and light rain" },
    [19] = { glyph = "🌦", text = "sun and heavy rain" },
    [20] = { glyph = "🌦", text = "sun, rain and snow" },
    [21] = { glyph = "🌦", text = "sun, rain and sleet" },
    [22] = { glyph = "🌨", text = "sun and light snow" },
    [23] = { glyph = "🌨", text = "sun and snow" },
    [24] = { glyph = "🌨", text = "sun and hail" },
    [25] = { glyph = "🌨", text = "sun and heavy hail" },
    [26] = { glyph = "⛈", text = "thunderstorm" },
    [27] = { glyph = "⛈", text = "thunderstorm with rain" },
    [28] = { glyph = "⛈", text = "thunderstorm with heavy rain" },
    [29] = { glyph = "⛈", text = "thunderstorm with hail" },
    [30] = { glyph = "⛈", text = "thunderstorm with heavy hail" },
    [31] = { glyph = "💨", text = "windy" },
}

-- { glyph, text } for an icon number; `isDay` false gives the night glyph
function M.condition(icon, isDay)
    local c = M.conditions[icon]
    if not c then return { glyph = "·", text = "" } end
    return { glyph = (isDay == false and c.night) or c.glyph, text = c.text }
end

-- "3°" for 2.8 (°C), "-1°" for -0.6, "0°" for -0.3 (never "-0°")
function M.temp(t)
    if not t then return "–" end
    return string.format("%d°", math.floor(t + 0.5))
end

-- "2.8°" with one decimal, "-0.0" shown as "0.0°"
function M.tempExact(t)
    if not t then return "–" end
    local s = string.format("%.1f°", t)
    if s == "-0.0°" then s = "0.0°" end
    return s
end

-- "0 mm", "0.4 mm", "12 mm"
function M.mm(v)
    if not v then return "–" end
    if v < 0.05 then return "0 mm" end
    if v >= 10 then return string.format("%d mm", math.floor(v + 0.5)) end
    return string.format("%.1f mm", v)
end

-- The 1-based index of `now` (seconds) in a series that starts at
-- series.start and steps series.timeStep (both milliseconds)
function M.index(series, now)
    if type(series) ~= "table" or not series.start or not series.timeStep then return nil end
    return math.floor((now * 1000 - series.start) / series.timeStep) + 1
end

-- The value of `field` at index i, or the nearest one with data within
-- `reach` steps (earlier first), as the newest hours are often still missing
local function near(series, field, i, reach)
    local arr = series[field]
    if type(arr) ~= "table" then return nil end
    if num(arr[i]) then return arr[i] end
    for d = 1, reach do
        if num(arr[i - d]) then return arr[i - d] end
        if num(arr[i + d]) then return arr[i + d] end
    end
    return nil
end

-- The weather now: { temp (°C), precip (mm this hour), icon, isDay }, or nil
function M.current(station, now)
    local f = type(station) == "table" and station.forecast1
    local i = M.index(f, now)
    if not i then return nil end
    local t = near(f, "temperature", i, 3)
    if not t then return nil end
    local p = near(f, "precipitationTotal", i, 3)
    local isDay = type(f.isDay) == "table" and f.isDay[i]
    if isDay == nil then isDay = true end
    return { temp = t / 10, precip = p and p / 10, icon = near(f, "icon", i, 3), isDay = isDay }
end

-- The next `count` hours from the current one: { time (seconds), temp,
-- precip, icon, isDay }; temp/precip nil where the series has no data
function M.hours(station, now, count)
    local f = type(station) == "table" and station.forecast1
    local i = M.index(f, now)
    if not i then return {} end
    local out = {}
    for k = 0, count - 1 do
        local j = i + k
        if j >= 1 and (type(f.temperature) ~= "table" or j <= #f.temperature) then
            local t = f.temperature and num(f.temperature[j])
            local p = f.precipitationTotal and num(f.precipitationTotal[j])
            out[#out + 1] = {
                time = (f.start + (j - 1) * f.timeStep) // 1000,
                temp = t and t / 10, precip = p and p / 10,
                icon = f.icon and num(f.icon[j]), isDay = f.isDay and f.isDay[j],
            }
        end
    end
    return out
end

local function dayFrom(entry)
    local y, m, d = (entry.dayDate or ""):match("^(%d+)-(%d+)-(%d+)$")
    if not y then return nil end
    local min, max, p = num(entry.temperatureMin), num(entry.temperatureMax), num(entry.precipitation)
    return {
        date = entry.dayDate,
        time = os.time({ year = tonumber(y), month = tonumber(m), day = tonumber(d), hour = 12 }),
        min = min and min / 10, max = max and max / 10, precip = p and p / 10,
        icon = num(entry.icon),
    }
end

-- Today's entry of `days` (local date of `now`), or nil
function M.today(station, now)
    local today = os.date("%Y-%m-%d", now)
    for _, e in ipairs(type(station) == "table" and station.days or {}) do
        if e.dayDate == today then return dayFrom(e) end
    end
    return nil
end

-- Up to `count` days after today: { date, time, min, max, precip, icon }
function M.days(station, now, count)
    local today = os.date("%Y-%m-%d", now)
    local out = {}
    for _, e in ipairs(type(station) == "table" and station.days or {}) do
        if #out >= count then break end
        if (e.dayDate or "") > today then
            local d = dayFrom(e)
            if d then out[#out + 1] = d end
        end
    end
    return out
end

-- "Sat 12" for a day from M.days
function M.dayLabel(day)
    return os.date("%a %d", day.time)
end

-- ---------------------------------------------------------------- warnings

-- DWD warning levels: 1 weather warning, 2 severe, 3 storm-force, 4 extreme
M.levelNames = { [1] = "warning", [2] = "severe", [3] = "storm-force", [4] = "extreme" }

-- "LEICHTER SCHNEEFALL" → "Leichter Schneefall" (keeps umlauts intact)
local function wordCase(s)
    s = s or ""
    local out = s:lower():gsub("Ä", "ä"):gsub("Ö", "ö"):gsub("Ü", "ü")
    return (out:gsub("^%l", string.upper):gsub("([%s%-/])(%l)", function(sep, c) return sep .. c:upper() end))
end

-- The warnings not over yet at `now`, most severe first, then by start:
-- { level, event, headline, description, start, ["end"] } (times in seconds)
function M.warnings(station, now)
    local out = {}
    for _, w in ipairs(type(station) == "table" and type(station.warnings) == "table" and station.warnings or {}) do
        local stop = tonumber(w["end"])
        if not stop or stop // 1000 > now then
            out[#out + 1] = {
                level = tonumber(w.level) or 1,
                event = wordCase(w.event or w.headline),
                headline = w.headline, description = w.description or w.descriptionText,
                start = tonumber(w.start) and w.start // 1000, ["end"] = stop and stop // 1000,
            }
        end
    end
    table.sort(out, function(a, b)
        if a.level ~= b.level then return a.level > b.level end
        return (a.start or 0) < (b.start or 0)
    end)
    return out
end

-- When a warning applies, relative to `now`: "until 13:00", "from 15:00",
-- "Sat 06:00–18:00" (another day), "until Sat 10:00"
function M.warningTime(w, now)
    local function at(t)
        if os.date("%Y-%m-%d", t) == os.date("%Y-%m-%d", now) then return os.date("%H:%M", t) end
        return os.date("%a %H:%M", t)
    end
    if w.start and w.start > now then
        if w["end"] and os.date("%Y-%m-%d", w.start) ~= os.date("%Y-%m-%d", now)
            and os.date("%Y-%m-%d", w.start) == os.date("%Y-%m-%d", w["end"]) then
            return os.date("%a %H:%M", w.start) .. "–" .. os.date("%H:%M", w["end"])
        end
        return "from " .. at(w.start)
    end
    if w["end"] then return "until " .. at(w["end"]) end
    return ""
end

-- ---------------------------------------------------------------- hour strip

-- Geometry of the hourly strip in a box `w` × `h`: a temperature line
-- (`points`, {x, y}, nil gaps where data is missing), rain bars (`bars`,
-- {x, y, w, h}, scaled to at least `minRainScale` mm) and every `labelEvery`
-- hours a label ({ x, hour = "14", temp = "3°" }). The top `labelH` and the
-- bottom `labelH` are left for the labels.
function M.strip(hours, w, h, opts)
    opts = opts or {}
    local labelH = opts.labelH or 12
    local labelEvery = opts.labelEvery or 3
    local n = #hours
    local out = { points = {}, bars = {}, labels = {} }
    if n == 0 then return out end

    local lo, hi, rainMax = math.huge, -math.huge, opts.minRainScale or 2
    for _, hr in ipairs(hours) do
        if hr.temp then lo, hi = math.min(lo, hr.temp), math.max(hi, hr.temp) end
        if hr.precip then rainMax = math.max(rainMax, hr.precip) end
    end
    if lo > hi then lo, hi = 0, 1 end
    if hi - lo < 2 then local mid = (hi + lo) / 2; lo, hi = mid - 1, mid + 1 end

    local slot = w / n
    local top, bottom = labelH + 3, h - labelH - 3
    for k, hr in ipairs(hours) do
        local cx = (k - 0.5) * slot
        if hr.temp then
            out.points[k] = { x = cx, y = bottom - (hr.temp - lo) / (hi - lo) * (bottom - top) }
        end
        if hr.precip and hr.precip > 0 then
            local bh = math.max(1, hr.precip / rainMax * (bottom - top))
            out.bars[#out.bars + 1] = { x = cx - slot * 0.35, y = bottom - bh, w = slot * 0.7, h = bh }
        end
        if (k - 1) % labelEvery == 0 then
            out.labels[#out.labels + 1] = { x = cx, hour = os.date("%H", hr.time), temp = M.temp(hr.temp) }
        end
    end
    out.n = n
    return out
end

return M
