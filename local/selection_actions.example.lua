-- Copy to selection_actions.lua (which is git-ignored) and point the rules at
-- your own servers. Hyper+E finds these in the selected text (or the
-- clipboard) and opens the URL; see modules/selectionActions.lua for the
-- format. Links (http…) are built in.
local sa = require("modules.selectionActions")

local rules = {}

-- a ticket key per project, so "SHA-256" or "ISO-27001" don't count
for _, project in ipairs({ "PROJ", "OPS" }) do
  rules[#rules + 1] = {
    name = "Ticket " .. project,
    pattern = "%f[%w](" .. project .. "%-%d+)%f[^%w]",
    url = "https://jira.example.com/browse/{1}",
  }
end

-- "repo#123": a pull request
rules[#rules + 1] = {
  name = "Pull request",
  pattern = "%f[%w]([%w_.%-]+)#(%d+)%f[^%w]",
  url = "https://git.example.com/projects/PROJ/repos/{1}/pull-requests/{2}",
}

-- a number on its own: a wiki page id or a transaction id, pick one
rules[#rules + 1] = {
  name = "Wiki page",
  pattern = "^(%d+)$",
  url = "https://wiki.example.com/pages/viewpage.action?pageId={1}",
}

-- Kibana before 7.10 has Discover at /app/kibana#/discover (newer ones at
-- /app/discover#/); index is the index pattern's id, from a Discover link
local kibana = "https://logs.example.com/app/kibana#/discover?_g=(time:(from:now-7d,to:now))&_a=(index:'your-index-pattern-id',query:(language:kuery,query:"
rules[#rules + 1] = {
  name = "Logs: txid",
  pattern = "^(%d+)$",
  url = function(c) return kibana .. sa.encode(sa.rison("txid:" .. c[1])) .. "))" end,
}

-- anything else short, on one line: search the logs for it as a phrase
rules[#rules + 1] = {
  name = "Logs: search",
  pattern = "^([^\n]+)$",
  fallback = true,
  url = function(c)
    if #c[1] > 100 then return nil end
    return kibana .. sa.encode(sa.rison('"' .. c[1]:gsub('"', '\\"') .. '"')) .. "))"
  end,
}

return rules
