-- Plain-Lua part of DWDWeather's air quality (no hs.*), tested in
-- spec/dwd_weather_spec.lua. Works on the JSON of the Umweltbundesamt (UBA)
-- air data API v4 (https://luftdaten.umweltbundesamt.de/api/air-data/v4/doc):
-- /stations/json?use=airquality and /airquality/json.
local M = {}

-- UBA's air quality index, 0 to 4, with the colours of its scale
M.levels = {
    [0] = { text = "very good", color = "#50F0E6" },
    [1] = { text = "good",      color = "#50CCAA" },
    [2] = { text = "moderate",  color = "#F0E641" },
    [3] = { text = "poor",      color = "#FF5050" },
    [4] = { text = "very poor", color = "#D2325A" },
}

-- The pollutants that go into the index, by UBA component ID, in the order shown
M.components = {
    { id = 9, label = "PM2.5" },
    { id = 1, label = "PM10" },
    { id = 5, label = "NO2" },
    { id = 3, label = "O3" },
    { id = 4, label = "SO2" },
    { id = 2, label = "CO", unit = "mg/m³" },
}

-- The JSON text with each null in an array replaced by "". hs.json.decode
-- drops nulls from arrays, moving the later entries down, and UBA's rows
-- are arrays read by position (an active station's end date is null).
function M.fillNulls(body)
    local s = body or ""
    -- twice, as a match takes the comma a following null would need
    for _ = 1, 2 do
        s = s:gsub("([%[,]%s*)null(%s*[,%]])", '%1""%2')
    end
    return s
end

-- Stations from /stations/json: { id, code, name, city, lat, lon, setting,
-- type, active } (active: no end date), in no particular order
function M.parseStations(json)
    local out = {}
    local data = type(json) == "table" and json.data
    if type(data) ~= "table" then return out end
    for _, s in pairs(data) do
        if type(s) == "table" and s[2] then
            out[#out + 1] = {
                id = tostring(s[1]), code = s[2], name = s[3], city = s[4],
                lon = tonumber(s[8]), lat = tonumber(s[9]),
                setting = s[15], type = s[17],
                active = s[7] == nil or s[7] == "",
            }
        end
    end
    table.sort(out, function(a, b) return a.code < b.code end)
    return out
end

-- The station with code (DEBY089) or ID (1234) `query`, case-insensitive, or nil
function M.findStation(stations, query)
    local q = tostring(query or ""):upper():match("^%s*(.-)%s*$")
    for _, s in ipairs(stations) do
        if s.code:upper() == q or s.id == q then return s end
    end
    return nil
end

-- Distance in km between two points (equirectangular, fine at city scale)
local function km(lat1, lon1, lat2, lon2)
    local x = math.rad(lon2 - lon1) * math.cos(math.rad((lat1 + lat2) / 2))
    local y = math.rad(lat2 - lat1)
    return 6371 * math.sqrt(x * x + y * y)
end
M.km = km

-- The active station nearest to (lat, lon), preferring urban and suburban
-- background stations (not next to a road or a factory, nor out in the
-- countryside); any active one if there's no such station. Also returns
-- the distance in km.
function M.nearest(stations, lat, lon)
    local function best(accept)
        local found, dist
        for _, s in ipairs(stations) do
            if s.active and s.lat and s.lon and accept(s) then
                local d = km(lat, lon, s.lat, s.lon)
                if not dist or d < dist then found, dist = s, d end
            end
        end
        return found, dist
    end
    local s, d = best(function(st)
        return st.type == "background" and (st.setting == "urban area" or st.setting == "suburban area")
    end)
    if s then return s, d end
    return best(function() return true end)
end

-- "2026-12-11 10:00:00" (local time, as UBA sends it) → seconds
function M.parseTime(s)
    local y, mo, d, h, mi = tostring(s or ""):match("^(%d+)-(%d+)-(%d+) (%d+):(%d+)")
    if not y then return nil end
    return os.time({ year = tonumber(y), month = tonumber(mo), day = tonumber(d),
                     hour = tonumber(h), min = tonumber(mi), sec = 0 })
end

-- Query parameters for /airquality/json covering yesterday and today, so the
-- latest hour is in it just after midnight too
function M.queryParams(now)
    return string.format("date_from=%s&time_from=1&date_to=%s&time_to=24",
        os.date("%Y-%m-%d", now - 24 * 3600), os.date("%Y-%m-%d", now))
end

-- The latest hour in an /airquality/json answer: { time (end of the hour,
-- seconds), index (0-4, or nil), incomplete, values = { [componentId] =
-- { value, index } } }, or nil when there is none
function M.latest(json)
    local data = type(json) == "table" and json.data
    if type(data) ~= "table" then return nil end
    local _, hours = next(data)
    if type(hours) ~= "table" then return nil end
    local lastKey
    for k in pairs(hours) do
        if not lastKey or k > lastKey then lastKey = k end
    end
    local row = lastKey and hours[lastKey]
    if type(row) ~= "table" then return nil end
    local out = {
        time = M.parseTime(row[1]) or M.parseTime(lastKey),
        index = tonumber(row[2]), incomplete = tonumber(row[3]) == 1, values = {},
    }
    if out.index and not M.levels[out.index] then out.index = nil end
    for i = 4, #row do
        local c = row[i]
        if type(c) == "table" and tonumber(c[1]) then
            out.values[tonumber(c[1])] = { value = tonumber(c[2]), index = tonumber(c[3]) }
        end
    end
    return out
end

-- The pollutants measured, in display order: { label, value, index, unit? }
function M.readings(latest)
    local out = {}
    if not latest then return out end
    for _, c in ipairs(M.components) do
        local v = latest.values[c.id]
        if v and v.value then
            out[#out + 1] = { label = c.label, value = v.value, index = v.index, unit = c.unit }
        end
    end
    return out
end

-- "Leipzig Mitte" → "Mitte" when the city is "Leipzig", so the widget
-- isn't cluttered with the city name twice
function M.shortName(station)
    if not station then return "" end
    local name, city = station.name or station.code, station.city
    if city and name:sub(1, #city + 1) == city .. " " then return name:sub(#city + 2) end
    return name
end

return M
