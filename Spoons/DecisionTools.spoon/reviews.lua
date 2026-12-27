-- Which decisions in the decision journal are due for review, and what the
-- reminder says. Plain Lua, tested by spec/decision_tools_reviews_spec.lua.
-- A review is { day = "YYYY-MM-DD", decision = "…" }; days compare as text.

local reviews = {}

-- What the panel sent, without anything that isn't a review
function reviews.clean(list)
    local result = {}
    for _, review in ipairs(type(list) == "table" and list or {}) do
        if type(review) == "table" and type(review.decision) == "string"
            and type(review.day) == "string" and review.day:find("^%d%d%d%d%-%d%d%-%d%d$") then
            result[#result + 1] = { day = review.day, decision = review.decision }
        end
    end
    return result
end

-- Those due by `today`, the longest overdue first
function reviews.due(list, today)
    local due = {}
    for _, review in ipairs(list or {}) do
        if review.day <= today then due[#due + 1] = review end
    end
    table.sort(due, function(a, b)
        if a.day ~= b.day then return a.day < b.day end
        return a.decision < b.decision
    end)
    return due
end

-- Whether to remind now: once a day, from `at` ("HH:MM") on. `last` is the day
-- of the last reminder, or nil.
function reviews.shouldRemind(due, today, clock, at, last)
    return #due > 0 and clock >= at and last ~= today
end

-- Title and text of the reminder
function reviews.notice(due)
    if #due == 1 then return "Decision to review", due[1].decision end
    local names = {}
    for i = 1, math.min(#due, 2) do names[i] = due[i].decision end
    local more = #due > 2 and (" and %d more"):format(#due - 2) or ""
    return ("%d decisions to review"):format(#due), table.concat(names, more ~= "" and ", " or " and ") .. more
end

return reviews
