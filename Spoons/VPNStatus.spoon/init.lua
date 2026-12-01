--- === VPNStatus ===
---
--- Desktop widget showing which vpn-switch tunnels are up and whether the
--- service behind each one answers (a TCP connect to host:port), e.g.
--- "dev  Bitbucket ✓". A tunnel counts as up while its openvpn process runs;
--- the management sockets aren't used because the VPN Switch app holds them.
--- showOverview() shows the same rows, larger, in a pane in the middle of the
--- screen, which stays open until Escape.

local canvas = require("hs.canvas")
local task   = require("hs.task")
local status = dofile(hs.spoons.resourcePath("status.lua"))

local obj = {
    name    = "VPNStatus",
    version = "0.1",
    license = "MIT - https://opensource.org/licenses/MIT",
}
obj.__index = obj

--- VPNStatus.tunnels
--- Variable
--- Tunnels to show, in order: { id = vpn-switch tunnel id, label = ...,
--- target = name of what's behind it, probe = "host:port" to connect to,
--- onDemand = true for a tunnel normally off (shown grey rather than red
--- when down), optional = true to show the row only while the tunnel is up }.
obj.tunnels = {}

--- VPNStatus.runDir
--- Variable
--- vpn-switch's run directory (pid files appear and vanish as tunnels start
--- and stop, which triggers a refresh).
obj.runDir = "/usr/local/var/vpn-switch"

--- VPNStatus.refreshInterval
--- Variable
--- Seconds between checks.
obj.refreshInterval = 30

--- VPNStatus.probeTimeout
--- Variable
--- Seconds to wait for a probe's TCP connect.
obj.probeTimeout = 3

--- VPNStatus.minWidth
--- Variable
--- Minimum width of the widget.
obj.minWidth = 200

--- VPNStatus.font / backgroundColor / borderColor / textColor / stateColors
--- Variable
--- Styling, matching the other desktop widgets.
obj.font = { name = "Menlo", boldName = "Menlo-Bold", size = 11 }
obj.backgroundColor = { hex = "#000000", alpha = 0.25 }
obj.borderColor = { hex = "#FFFFFF", alpha = 0.1 }
obj.textColor = { hex = "#FFFFFF", alpha = 0.7 }
obj.stateColors = {
    ok   = { hex = "#5FD068", alpha = 0.9 },
    warn = { hex = "#FFB347", alpha = 0.9 },
    down = { hex = "#FF7878", alpha = 0.9 },
    off  = { hex = "#FFFFFF", alpha = 0.3 },
}

--- VPNStatus.onClick
--- Variable
--- Function called when the widget is clicked, or nil.
obj.onClick = nil

--- VPNStatus.onLayout
--- Variable
--- Function called with the widget's frame each time it is drawn (its height
--- changes as optional tunnels come and go), e.g. to place a widget below
--- it; or nil.
obj.onLayout = nil

--- VPNStatus.helper / appPath
--- Variable
--- vpn-switch's privileged helper (run through `sudo -n`, allowed by the
--- sudoers rule its install.sh adds) and the VPN Switch app, used by
--- toggleTunnel.
obj.helper = "/usr/local/libexec/vpn-switch/helper"
obj.appPath = "/Applications/VPN Switch.app"

local padding = 10

local function styled(text, color, bold, scale)
    return hs.styledtext.new(text, {
        font = { name = bold and obj.font.boldName or obj.font.name, size = obj.font.size * (scale or 1) },
        color = color,
    })
end

-- The widget's text (heading and one row per tunnel), font sizes times `scale`
function obj:_text(scale)
    local labelWidth = 0
    for _, t in ipairs(self.tunnels) do labelWidth = math.max(labelWidth, utf8.len(t.label)) end

    local text = styled("VPN", { hex = "#FFFFFF", alpha = 0.45 }, true, scale)
    for _, t in ipairs(self.tunnels) do
        local row = status.row(t, self._running and self._running[t.id], self._reachable[t.id])
        if row then
            local label = row.label .. string.rep(" ", labelWidth - utf8.len(row.label))
            local dim = (row.state == "down" or row.state == "off") and 0.45 or self.textColor.alpha
            text = text .. styled("\n● ", self.stateColors[row.state], false, scale)
                        .. styled(label .. "  " .. row.detail, { hex = self.textColor.hex, alpha = dim }, false, scale)
        end
    end
    if not self._running then
        text = text .. styled("\nchecking…", { hex = "#FFFFFF", alpha = 0.35 }, false, scale)
    end
    return text
end

-- Puts `text` into canvas `c` (background element 1, text element 2) and
-- returns the width and height it needs, with padding times `scale`
function obj:_fit(c, text, scale)
    local pad = padding * scale
    local size = c:minimumTextSize(text)
    local w = math.max(self.minWidth * scale, math.ceil(size.w) + 4 + 2 * pad)
    local h = math.ceil(size.h) + 2 * pad
    c[2].frame = { x = pad, y = pad, w = w - 2 * pad, h = h - 2 * pad }
    c[2].text = text
    return w, h
end

function obj:_render()
    if self._overview then self:_drawOverview() end
    if not self.canvas then return end
    local c = self.canvas
    local w, h = self:_fit(c, self:_text(1), 1)
    local anchor = self._topLeft or { x = 20, y = hs.screen.mainScreen():frame().y + 20 }
    c:frame({ x = anchor.x, y = anchor.y, w = w, h = h })
    if self.onLayout then self.onLayout(c:frame()) end
end

function obj:_probe(t)
    local host, port = status.splitProbe(t.probe)
    if not host then return end
    local key = t.id
    if self._probes[key] and self._probes[key]:isRunning() then return end
    -- nc -z: connect only; -G: connect timeout in seconds (macOS nc)
    self._probes[key] = task.new("/usr/bin/nc", function(code)
        self._probes[key] = nil
        local reachable = code == 0
        if self._reachable[key] ~= reachable then
            self._reachable[key] = reachable
            self:_render()
        end
    end, { "-z", "-G", tostring(self.probeTimeout), host, tostring(port) })
    self._probes[key]:start()
end

--- VPNStatus:refresh()
--- Method
--- Checks which tunnels run and probes their targets, then redraws.
function obj:refresh()
    if self._ps and self._ps:isRunning() then return self end
    -- pgrep rather than ps: hs.task stalls on ps's large output. pgrep exits
    -- 1 when nothing matches, which just means no tunnel is running.
    self._ps = task.new("/usr/bin/pgrep", function(code, stdout)
        if code == 0 or code == 1 then
            self._running = status.runningTunnels(stdout)
            self:_render()
        end
    end, { "-fl", "vpn-switch/openvpn" })
    self._ps:start()
    for _, t in ipairs(self.tunnels) do
        if t.probe then self:_probe(t) end
    end
    return self
end

--- VPNStatus:toggleTunnel(id)
--- Method
--- Stops the tunnel if it runs, otherwise starts it (opening VPN Switch first
--- if it isn't running). Only the openvpn process is started here: VPN Switch
--- attaches to it within a few seconds and does the sign-in (browser, or
--- password and code), as it does for a tunnel started from its menu.
function obj:toggleTunnel(id)
    local label = id
    for _, t in ipairs(self.tunnels) do
        if t.id == id then label = t.label end
    end

    local function helper(action)
        task.new("/usr/bin/sudo", function(code, stdout, stderr)
            if code ~= 0 then
                local out = ((stdout or "") .. (stderr or "")):gsub("%s+$", "")
                hs.alert.show("VPN " .. label .. ": " .. action .. " failed\n"
                    .. (out:match("[^\n]*$") or ""), 5)
            end
            self:refresh()
        end, { "-n", self.helper, action, id }):start()
    end

    -- check afresh rather than trust the last refresh, which may be 30 s old
    task.new("/usr/bin/pgrep", function(code, stdout)
        if code ~= 0 and code ~= 1 then return end
        if status.runningTunnels(stdout)[id] then
            hs.alert.show("VPN " .. label .. ": disconnecting")
            helper("stop")
            return
        end
        if not status.appRunning(stdout) then
            task.new("/usr/bin/open", nil, { "-g", self.appPath }):start()
        end
        hs.alert.show("VPN " .. label .. ": connecting (VPN Switch does the sign-in)")
        helper("start")
    end, { "-fl", "vpn-switch/openvpn|vpnswitch" }):start()
    return self
end

--- VPNStatus:setTopLeft(point)
--- Method
--- Puts the widget's top-left corner at `point` ({x=, y=}).
function obj:setTopLeft(point)
    self._topLeft = point
    self:_render()
    return self
end

--- VPNStatus:start()
--- Method
--- Shows the widget and starts checking.
function obj:start()
    if self.canvas then return self end
    self._reachable, self._probes = {}, {}
    local c = canvas.new({ x = 0, y = 0, w = self.minWidth, h = 50 })
    c:behaviorAsLabels({ "canJoinAllSpaces" })
    c:level(canvas.windowLevels.desktopIcon + 1)
    c[1] = { type = "rectangle", action = "strokeAndFill", fillColor = self.backgroundColor,
             strokeColor = self.borderColor, strokeWidth = 1,
             roundedRectRadii = { xRadius = 10, yRadius = 10 }, trackMouseUp = true }
    c[2] = { type = "text", text = "", trackMouseUp = true }
    c:mouseCallback(function()
        if self.onClick then self.onClick() end
        self:refresh()
    end)
    self.canvas = c
    self:_render()
    c:show()

    self:refresh()
    self._timer = hs.timer.doEvery(self.refreshInterval, function() self:refresh() end)
    -- a tunnel starting or stopping writes or removes its pid file
    self._delayed = hs.timer.delayed.new(1, function() self:refresh() end)
    self._watcher = hs.pathwatcher.new(self.runDir, function() self._delayed:start() end):start()
    -- network changes (Wi-Fi, office LAN) change what's reachable
    self._net = hs.network.configuration.open()
    self._net:setCallback(function() self._delayed:start() end)
    self._net:monitorKeys("State:/Network/Global/IPv4")
    self._net:start()
    self._wake = hs.caffeinate.watcher.new(function(event)
        if event == hs.caffeinate.watcher.systemDidWake then self._delayed:start() end
    end):start()
    return self
end

--- VPNStatus:stop()
--- Method
--- Hides the widget and stops checking.
function obj:stop()
    for _, k in ipairs({ "_timer", "_delayed", "_watcher", "_net", "_wake" }) do
        if self[k] then self[k]:stop(); self[k] = nil end
    end
    if self.canvas then self.canvas:delete(); self.canvas = nil end
    return self
end

--- VPNStatus.overviewScale / overviewBackgroundColor
--- Variable
--- The overview pane: size relative to the widget, and its background
--- (darker than the widget's, as it sits over windows).
obj.overviewScale = 1.8
obj.overviewBackgroundColor = { hex = "#1C1C1E", alpha = 0.92 }

-- Draws the overview pane, centred on the main screen, creating it if needed
function obj:_drawOverview()
    local c = self._overview
    if not c then
        c = canvas.new({ x = 0, y = 0, w = 100, h = 100 })
        c:behaviorAsLabels({ "canJoinAllSpaces", "fullScreenAuxiliary" })
        c:level(canvas.windowLevels.overlay)
        c[1] = { type = "rectangle", action = "strokeAndFill", fillColor = self.overviewBackgroundColor,
                 strokeColor = { hex = "#FFFFFF", alpha = 0.2 }, strokeWidth = 1,
                 roundedRectRadii = { xRadius = 14, yRadius = 14 } }
        c[2] = { type = "text", text = "" }
        self._overview = c
    end
    local w, h = self:_fit(c, self:_text(self.overviewScale), self.overviewScale)
    local screen = hs.screen.mainScreen():frame()
    c:frame({ x = screen.x + (screen.w - w) / 2, y = screen.y + (screen.h - h) / 2, w = w, h = h })
    c:show()
end

--- VPNStatus:showOverview()
--- Method
--- Shows what the widget shows (each tunnel and whether the service behind it
--- answers) in a larger pane in the middle of the screen, for a look from any
--- window. Shows the last check at once and checks again, redrawing as the
--- results come in, so it also shows a tunnel connecting or disconnecting.
--- Stays open until Escape is pressed (which still reaches whatever it was
--- meant for, e.g. the Hyper+O menu); calling it again while open just
--- checks again.
function obj:showOverview()
    self._reachable, self._probes = self._reachable or {}, self._probes or {}
    self:_drawOverview()
    if not self._overviewKeys then
        local escape = hs.keycodes.map.escape
        self._overviewKeys = hs.eventtap.new({ hs.eventtap.event.types.keyDown }, function(event)
            if event:getKeyCode() == escape then self:hideOverview() end
            return false
        end):start()
    end
    self:refresh()
    return self
end

--- VPNStatus:hideOverview()
--- Method
--- Closes the overview pane.
function obj:hideOverview()
    if self._overview then self._overview:delete(); self._overview = nil end
    if self._overviewKeys then self._overviewKeys:stop(); self._overviewKeys = nil end
    return self
end

--- VPNStatus:toggle()
--- Method
--- Shows the widget, or hides it if shown.
function obj:toggle()
    if self.canvas then return self:stop() end
    return self:start()
end

return obj
