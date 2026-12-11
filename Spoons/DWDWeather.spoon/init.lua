--- === DWDWeather ===
---
--- Desktop widget with the weather from the Deutscher Wetterdienst (DWD), read
--- from the DWD app API (https://dwd.api.bund.dev/): the weather now, today's
--- min/max and rain, the next hours as a temperature line over rain bars, the
--- next days, and any active DWD warnings for the station. Also the air
--- quality measured at an Umweltbundesamt (UBA) station nearby.
---
--- The place is `DWDWeather.location`: a DWD station ID ("10865") or a town
--- name ("Leipzig"), looked up in DWD's MOSMIX station catalogue.

local canvas = require("hs.canvas")
local forecast = dofile(hs.spoons.resourcePath("forecast.lua"))
local airquality = dofile(hs.spoons.resourcePath("airquality.lua"))

local obj = {
    name    = "DWDWeather",
    version = "0.1",
    license = "MIT - https://opensource.org/licenses/MIT",
}
obj.__index = obj

--- DWDWeather.location
--- Variable
--- A DWD station ID (e.g. "10865", München Stadt) or a town name, matched
--- against the station names in DWD's MOSMIX catalogue (umlauts and case
--- don't matter; with several matches the first is used and the others are
--- printed to the console, so you can pick one by ID).
obj.location = nil

--- DWDWeather.airStation
--- Variable
--- The UBA station for the air quality, by code (e.g. "DEBY039") or ID; nil
--- for the urban or suburban background station nearest to the weather
--- station; false for no air quality.
obj.airStation = nil

--- DWDWeather.airURL / airStaleAfter
--- Variable
--- Base URL of the UBA air data API (v4), and after how many seconds without
--- a newer measurement the time of the last one is shown in red.
obj.airURL = "https://luftdaten.umweltbundesamt.de/api/air-data/v4/"
obj.airStaleAfter = 3 * 3600

--- DWDWeather.refreshInterval
--- Variable
--- Seconds between reading the forecast. DWD updates it about hourly.
obj.refreshInterval = 900

--- DWDWeather.hourCount / dayCount
--- Variable
--- How many hours the hourly strip covers, and how many days after today are listed.
obj.hourCount = 12
obj.dayCount = 4

--- DWDWeather.apiURL / catalogueURL / cachePath / catalogueMaxAge
--- Variable
--- Where the forecast and the station catalogue come from; the catalogue is
--- cached at cachePath and downloaded again after catalogueMaxAge seconds.
obj.apiURL = "https://app-prod-ws.warnwetter.de/v30/stationOverviewExtended?stationIds="
obj.catalogueURL = "https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication&nn=16102"
obj.cachePath = os.getenv("HOME") .. "/Library/Caches/org.hammerspoon.Hammerspoon/dwd_mosmix_stations.cfg"
obj.catalogueMaxAge = 30 * 24 * 3600

--- DWDWeather.width / stripHeight
--- Variable
--- Minimum width of the widget, and height of the hourly strip.
obj.width = 250
obj.stripHeight = 64

--- DWDWeather.font / backgroundColor / borderColor / textColor / dimColor / lineColor / rainColor / levelColors / errorColor
--- Variable
--- Styling, matching the other desktop widgets. levelColors are DWD's warning
--- level colours (1 yellow, 2 orange, 3 red, 4 violet).
obj.font = { name = "Menlo", boldName = "Menlo-Bold", size = 11 }
obj.backgroundColor = { hex = "#000000", alpha = 0.25 }
obj.borderColor = { hex = "#FFFFFF", alpha = 0.1 }
obj.textColor = { hex = "#FFFFFF", alpha = 0.7 }
obj.dimColor = { hex = "#FFFFFF", alpha = 0.45 }
obj.lineColor = { hex = "#FFFFFF", alpha = 0.75 }
obj.rainColor = { hex = "#4FA3FF", alpha = 0.6 }
obj.errorColor = { hex = "#FF7878", alpha = 0.9 }
obj.levelColors = {
    [1] = { hex = "#FFEB3B", alpha = 0.95 },
    [2] = { hex = "#FB8C00", alpha = 0.95 },
    [3] = { hex = "#FF4B4B", alpha = 0.95 },
    [4] = { hex = "#D35CFF", alpha = 0.95 },
}

--- DWDWeather.onClick
--- Variable
--- Function called when the widget is clicked. Defaults to reading the
--- forecast again and showing the active warnings in full; nil to do nothing.
obj.onClick = function() obj:showDetails() end

--- DWDWeather.onLayout
--- Variable
--- Function called with the widget's frame each time it is drawn, or nil.
obj.onLayout = nil

local padding = 10
local gap = 8

local function styled(text, color, opts)
    opts = opts or {}
    return hs.styledtext.new(text, {
        font = { name = opts.bold and obj.font.boldName or obj.font.name, size = obj.font.size * (opts.scale or 1) },
        color = color,
        paragraphStyle = opts.alignment and { alignment = opts.alignment } or nil,
    })
end

-- `s` padded with spaces to `n` characters (counting UTF-8 characters, not bytes)
local function lpad(s, n)
    return string.rep(" ", n - (utf8.len(s) or #s)) .. s
end

-- The text blocks and the strip to draw, top to bottom
function obj:_blocks()
    local now = os.time()
    local data = self._data
    local blocks = {}
    local name = self._stationName and forecast.titleCase(self._stationName)
        or (self._stationId and "Station " .. self._stationId) or tostring(self.location)

    local head = styled(name, self.dimColor, { bold = true })
    local cur = forecast.current(data, now)
    if cur then
        local c = forecast.condition(cur.icon, cur.isDay)
        head = head .. styled("\n" .. c.glyph .. " ", self.textColor, { scale = 2 })
            .. styled(forecast.tempExact(cur.temp), self.textColor, { scale = 2, bold = true })
            .. styled("\n" .. (c.text ~= "" and c.text or " "), self.textColor)
        local today = forecast.today(data, now)
        if today then
            head = head .. styled(string.format("\ntoday %s / %s · %s",
                forecast.temp(today.min), forecast.temp(today.max), forecast.mm(today.precip)), self.dimColor)
        end
    elseif not self._error then
        head = head .. styled("\nloading…", self.dimColor)
    end
    blocks[#blocks + 1] = { text = head }

    local air = self:_airText(now)
    if air then blocks[#blocks + 1] = { text = air } end

    if data then
        local hours = forecast.hours(data, now, self.hourCount)
        if #hours > 1 then blocks[#blocks + 1] = { strip = hours } end

        local days = forecast.days(data, now, self.dayCount)
        if #days > 0 then
            local t = hs.styledtext.new("")
            for i, d in ipairs(days) do
                local c = forecast.condition(d.icon, true)
                t = t .. styled((i > 1 and "\n" or "") .. forecast.dayLabel(d) .. "  ", self.dimColor)
                    .. styled(c.glyph, self.textColor)
                    .. styled(string.format(" %s / %s %s", lpad(forecast.temp(d.min), 3),
                        lpad(forecast.temp(d.max), 3), lpad(forecast.mm(d.precip), 7)), self.textColor)
            end
            blocks[#blocks + 1] = { text = t }
        end

        local warnings = forecast.warnings(data, now)
        if #warnings > 0 then
            local t = hs.styledtext.new("")
            for i, w in ipairs(warnings) do
                local color = self.levelColors[w.level] or self.levelColors[1]
                t = t .. styled((i > 1 and "\n" or "") .. "⚠ ", color)
                    .. styled(w.event, color, { bold = true })
                    .. styled("\n  " .. forecast.warningTime(w, now), self.dimColor)
            end
            blocks[#blocks + 1] = { text = t }
        end
    end

    local foot
    if self._error then
        foot = styled(self._error, self.errorColor)
        if self._fetchedAt then foot = foot .. styled("\nas of " .. os.date("%H:%M", self._fetchedAt), self.dimColor) end
    elseif self._fetchedAt then
        foot = styled("DWD · " .. os.date("%H:%M", self._fetchedAt), self.dimColor, { scale = 0.85 })
    end
    if foot then blocks[#blocks + 1] = { text = foot } end
    return blocks
end

-- Appends the hourly strip's elements in the box at (x, y) of size w × h
function obj:_drawStrip(c, hours, x, y, w, h)
    local labelH = 12
    local s = forecast.strip(hours, w, h, { labelH = labelH, labelEvery = 3 })
    for _, b in ipairs(s.bars) do
        c:appendElements({ type = "rectangle", action = "fill", fillColor = self.rainColor, trackMouseUp = true,
                           frame = { x = x + b.x, y = y + b.y, w = b.w, h = b.h } })
    end
    -- the temperature line, broken where an hour has no data
    local run = {}
    local function flush()
        if #run >= 2 then
            c:appendElements({ type = "segments", action = "stroke", strokeColor = self.lineColor,
                               strokeWidth = 1.5, coordinates = run, trackMouseUp = true })
        end
        run = {}
    end
    for k = 1, s.n or 0 do
        local p = s.points[k]
        if p then run[#run + 1] = { x = x + p.x, y = y + p.y } else flush() end
    end
    flush()
    local small = 0.8
    for _, l in ipairs(s.labels) do
        c:appendElements(
            { type = "text", text = styled(l.temp, self.textColor, { scale = small, alignment = "center" }),
              frame = { x = x + l.x - 20, y = y, w = 40, h = labelH }, trackMouseUp = true },
            { type = "text", text = styled(l.hour, self.dimColor, { scale = small, alignment = "center" }),
              frame = { x = x + l.x - 20, y = y + h - labelH, w = 40, h = labelH }, trackMouseUp = true })
    end
end

function obj:_render()
    local c = self.canvas
    local blocks = self:_blocks()
    local textW = 0
    for _, b in ipairs(blocks) do
        if b.text then
            b.size = c:minimumTextSize(b.text)
            textW = math.max(textW, b.size.w)
        end
    end
    local w = math.ceil(math.max(self.width, textW + 4 + 2 * padding))
    local inner = w - 2 * padding

    while #c > 1 do c:removeElement(#c) end
    local y = padding
    for i, b in ipairs(blocks) do
        if i > 1 then y = y + gap end
        if b.text then
            local h = math.ceil(b.size.h)
            c:appendElements({ type = "text", text = b.text, trackMouseUp = true,
                               frame = { x = padding, y = y, w = inner, h = h } })
            y = y + h
        else
            self:_drawStrip(c, b.strip, padding, y, inner, self.stripHeight)
            y = y + self.stripHeight
        end
    end
    local h = math.ceil(y + padding)

    local f
    if self._topRight then
        f = { x = self._topRight.x - w, y = self._topRight.y, w = w, h = h }
    else
        local anchor = self._topLeft or { x = 20, y = hs.screen.primaryScreen():frame().y + 20 }
        f = { x = anchor.x, y = anchor.y, w = w, h = h }
    end
    c:frame(f)
    if self.onLayout then self.onLayout(c:frame()) end
end

local function redraw(self)
    if self.canvas then self:_render() end
end

-- ---------------------------------------------------------------- stations

local function readFile(path)
    local f = io.open(path, "r")
    if not f then return nil end
    local s = f:read("a")
    f:close()
    return s
end

-- Calls back with the station catalogue (a list from forecast.parseCatalogue),
-- from the cache when it's fresh, else downloaded; an empty list on failure.
function obj:_catalogue(callback)
    local attrs = hs.fs.attributes(self.cachePath)
    if attrs and os.time() - attrs.modification < self.catalogueMaxAge then
        local stations = forecast.parseCatalogue(readFile(self.cachePath))
        if #stations > 0 then return callback(stations) end
    end
    -- curl rather than hs.http, which hands this file's body over as nil
    hs.fs.mkdir(self.cachePath:match("^(.*)/"))
    local tmp = self.cachePath .. ".download"
    self._catalogueTask = hs.task.new("/usr/bin/curl", function(code, _, err)
        self._catalogueTask = nil
        local stations = code == 0 and forecast.parseCatalogue(readFile(tmp)) or {}
        if #stations > 0 then
            os.rename(tmp, self.cachePath)
        else
            os.remove(tmp)
            print("DWDWeather: station catalogue download failed (curl exit " .. tostring(code) .. "): " .. (err or ""))
            -- an old cache is better than none
            stations = forecast.parseCatalogue(readFile(self.cachePath))
        end
        callback(stations)
    end, { "-sSfL", "--compressed", "-m", "30", "-o", tmp, self.catalogueURL })
    self._catalogueTask:start()
end

-- Works out the station ID (and name) for `location`, then calls back
function obj:_resolve(callback)
    if self._stationId then return callback(true) end
    local loc = self.location
    if not loc or loc == "" then
        self._error = "no location set"
        return callback(false)
    end
    self:_catalogue(function(stations)
        if forecast.isStationId(loc) then
            local id = loc:match("%w+"):upper()
            self._stationId = id
            for _, st in ipairs(stations) do
                if st.id == id then self._station, self._stationName = st, st.name; break end
            end
            return callback(true)
        end
        local matches = forecast.findStations(stations, loc)
        if #matches == 0 then
            self._error = #stations == 0 and "station list unavailable" or ("no DWD station named " .. tostring(loc))
            return callback(false)
        end
        self._station, self._stationId, self._stationName = matches[1], matches[1].id, matches[1].name
        if #matches > 1 then
            local list = {}
            for i = 1, math.min(#matches, 15) do list[i] = matches[i].id .. " " .. matches[i].name end
            print("DWDWeather: \"" .. tostring(loc) .. "\" matches several stations, using the first ("
                .. "set location to an ID to pick another): " .. table.concat(list, ", "))
        end
        callback(true)
    end)
end

-- ---------------------------------------------------------------- air quality

-- "38", "0.3"
local function airValue(v)
    if v == math.floor(v) then return string.format("%d", v) end
    return string.format("%.1f", v)
end

-- The air quality section's text, or nil when it's switched off
function obj:_airText(now)
    if self.airStation == false then return nil end
    local name = self._airStationInfo and airquality.shortName(self._airStationInfo) or self._airCode
    local latest = self._airLatest
    if not latest then
        if self._airError then return styled("air: " .. self._airError, self.dimColor) end
        return nil
    end
    local level = latest.index and airquality.levels[latest.index]
    local t = styled("● ", level and { hex = level.color, alpha = 0.95 } or self.dimColor)
        .. styled("air " .. (level and level.text or "no index"), self.textColor)
    local stale = latest.time and now - latest.time > self.airStaleAfter
    t = t .. styled(" · " .. (name or "?") .. " ", self.dimColor)
        .. styled(latest.time and os.date("%H:%M", latest.time) or "", stale and self.errorColor or self.dimColor)

    local readings = airquality.readings(latest)
    for i, r in ipairs(readings) do
        local lv = r.index and airquality.levels[r.index]
        t = t .. styled((i == 1 and "\n" or "  ") .. r.label .. " ", self.dimColor)
            .. styled(airValue(r.value), lv and { hex = lv.color, alpha = 0.95 } or self.textColor)
        if r.unit then t = t .. styled(" " .. r.unit, self.dimColor) end
    end
    if #readings > 0 then t = t .. styled(" µg/m³", self.dimColor) end
    return t
end

-- Fetches the UBA station list once (for names and the nearest station)
function obj:_airStations(callback)
    if self._airStationList then return callback(self._airStationList) end
    hs.http.asyncGet(self.airURL .. "stations/json?use=airquality&lang=en", nil, function(code, body)
        local list = code == 200 and airquality.parseStations(hs.json.decode(airquality.fillNulls(body))) or {}
        if #list > 0 then
            self._airStationList = list
        else
            print("DWDWeather: UBA station list failed (HTTP " .. tostring(code) .. ")")
        end
        callback(list)
    end)
end

-- Reads the latest air quality measurement and redraws the widget
function obj:_refreshAir()
    if self.airStation == false or self._airBusy then return end
    self._airBusy = true
    local function fail(message)
        self._airBusy = false
        self._airError = message
        redraw(self)
    end
    self:_airStations(function(stations)
        local st
        if self.airStation then
            st = airquality.findStation(stations, self.airStation)
            if not st and #stations > 0 then return fail("no UBA station " .. tostring(self.airStation)) end
            -- without the station list, ask by code anyway
            self._airCode = st and st.code or tostring(self.airStation)
        else
            local pos = self._station
            if not (pos and pos.lat) then return fail("no position for the nearest station") end
            st = airquality.nearest(stations, pos.lat, pos.lon)
            if not st then return fail("station list unavailable") end
            self._airCode = st.code
        end
        self._airStationInfo = st
        local url = self.airURL .. "airquality/json?" .. airquality.queryParams(os.time())
            .. "&station=" .. hs.http.encodeForQuery(self._airCode)
        hs.http.asyncGet(url, nil, function(code, body)
            self._airBusy = false
            local latest = code == 200 and airquality.latest(hs.json.decode(airquality.fillNulls(body))) or nil
            if latest then
                self._airLatest, self._airError = latest, nil
            else
                print("DWDWeather: UBA air quality for " .. self._airCode .. " failed (HTTP " .. tostring(code) .. ")")
                self._airError = code == 200 and "no data" or "UBA not reachable"
            end
            redraw(self)
        end)
    end)
end

-- ---------------------------------------------------------------- refresh

--- DWDWeather:refresh()
--- Method
--- Reads the forecast again and redraws the widget.
function obj:refresh()
    if self._busy then return self end
    self._busy = true
    self:_resolve(function(ok)
        if not ok then
            self._busy = false
            return redraw(self)
        end
        self:_refreshAir()
        local id = self._stationId
        hs.http.asyncGet(self.apiURL .. id, { Accept = "application/json" }, function(code, body)
            self._busy = false
            local decoded = code == 200 and hs.json.decode(body) or nil
            local station = type(decoded) == "table" and decoded[id] or nil
            if type(station) == "table" then
                self._data, self._fetchedAt, self._error = station, os.time(), nil
            else
                print("DWDWeather: forecast for station " .. id .. " failed (HTTP " .. tostring(code) .. ")")
                self._error = code == 200 and "no forecast for station " .. id or "DWD not reachable"
            end
            redraw(self)
        end)
    end)
    return self
end

--- DWDWeather:showDetails()
--- Method
--- Reads the forecast again and shows the active warnings in full (headline,
--- time and DWD's description) in an alert.
function obj:showDetails()
    self:refresh()
    local now = os.time()
    local warnings = forecast.warnings(self._data, now)
    local name = self._stationName and forecast.titleCase(self._stationName) or tostring(self.location)
    if #warnings == 0 then
        hs.alert.show("No DWD warnings for " .. name, { textFont = "Menlo", textSize = 13 }, 3)
        return self
    end
    local parts = {}
    for _, w in ipairs(warnings) do
        parts[#parts + 1] = (w.headline or w.event) .. " (" .. forecast.warningTime(w, now) .. ")\n"
            .. (w.description or "")
    end
    hs.alert.show(table.concat(parts, "\n\n"), { textFont = "Menlo", textSize = 13 }, 10)
    return self
end

-- ---------------------------------------------------------------- placement

--- DWDWeather:setTopLeft(point) / setTopRight(point)
--- Method
--- Puts the widget's top-left or top-right corner at `point` ({x=, y=}).
--- With setTopRight the widget grows to the left as it gets wider.
function obj:setTopLeft(point)
    self._topLeft, self._topRight = point, nil
    redraw(self)
    return self
end

function obj:setTopRight(point)
    self._topRight, self._topLeft = point, nil
    redraw(self)
    return self
end

--- DWDWeather:start()
--- Method
--- Shows the widget and starts refreshing it.
function obj:start()
    if self.canvas then return self end
    local c = canvas.new({ x = 0, y = 0, w = self.width, h = 50 })
    c:behaviorAsLabels({ "canJoinAllSpaces" })
    c:level(canvas.windowLevels.desktopIcon + 1)
    c[1] = { type = "rectangle", action = "strokeAndFill", fillColor = self.backgroundColor,
             strokeColor = self.borderColor, strokeWidth = 1,
             roundedRectRadii = { xRadius = 10, yRadius = 10 }, trackMouseUp = true }
    c:mouseCallback(function()
        if self.onClick then self.onClick() end
    end)
    self.canvas = c
    self:_render()
    c:show()

    self:refresh()
    self._timer = hs.timer.doEvery(self.refreshInterval, function() self:refresh() end)
    -- the current hour moves on between reads
    self._tick = hs.timer.doEvery(300, function() redraw(self) end)
    self._wake = hs.caffeinate.watcher.new(function(event)
        if event == hs.caffeinate.watcher.systemDidWake then
            -- the network is often not up yet right after wake
            hs.timer.doAfter(10, function() self:refresh() end)
        end
    end):start()
    return self
end

--- DWDWeather:stop()
--- Method
--- Hides the widget and stops refreshing it.
function obj:stop()
    for _, k in ipairs({ "_timer", "_tick", "_wake" }) do
        if self[k] then self[k]:stop(); self[k] = nil end
    end
    if self.canvas then self.canvas:delete(); self.canvas = nil end
    return self
end

--- DWDWeather:toggle()
--- Method
--- Shows the widget, or hides it if shown.
function obj:toggle()
    if self.canvas then return self:stop() end
    return self:start()
end

return obj
