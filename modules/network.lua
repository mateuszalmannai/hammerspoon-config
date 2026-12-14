---@diagnostic disable: undefined-global
local M = {}


local function pingResult(object, message)
  if message == "didFinish" then
    local avg = tonumber(string.match(object:summary(), '/(%d+%.%d+)/'))
    if not avg then
      hs.alert.show("Ping summary parsing error")
      return
    end

    if avg == 0.0 then
      hs.alert.show("No network")
    elseif avg < 200.0 then
      hs.alert.show("Network good (" .. avg .. "ms)")
    elseif avg < 500.0 then
      hs.alert.show("Network poor (" .. avg .. "ms)")
    else
      hs.alert.show("Network bad (" .. avg .. "ms)")
    end
  end
end

-- Pings 8.8.8.8 once and shows how good the network is (leader menu s p)
function M.checkSpeed()
  local success, err = pcall(function()
    hs.network.ping.ping("8.8.8.8", 1, 0.01, 1.0, "any", pingResult)
  end)
  if not success then
    hs.alert.show("Ping failed: " .. tostring(err))
  end
end

return M
