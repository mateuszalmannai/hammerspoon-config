-- Run with: make test (from ~/.hammerspoon)

describe("DecisionTools reviews", function()
  local reviews = dofile("Spoons/DecisionTools.spoon/reviews.lua")
  local function review(day, decision) return { day = day, decision = decision } end

  it("keeps only what is a review", function()
    local good = review("2027-03-27", "Move")
    assert.are.same({ good }, reviews.clean({ good, "x", {}, review("soon", "a"), { day = "2027-03-27" } }))
    assert.are.same({}, reviews.clean(nil))
    assert.are.same({}, reviews.clean("x"))
  end)

  it("finds those due today or earlier, longest overdue first", function()
    local due = reviews.due({ review("2027-03-28", "later"), review("2027-03-27", "today"), review("2026-12-31", "old") }, "2027-03-27")
    assert.are.same({ review("2026-12-31", "old"), review("2027-03-27", "today") }, due)
    assert.are.same({}, reviews.due(nil, "2027-03-27"))
  end)

  it("reminds once a day, from the set time on", function()
    local due, today = { review("2027-03-27", "a") }, "2027-03-27"
    assert.is_false(reviews.shouldRemind({}, today, "10:00", "09:00", nil))
    assert.is_false(reviews.shouldRemind(due, today, "08:59", "09:00", nil))
    assert.is_true(reviews.shouldRemind(due, today, "09:00", "09:00", nil))
    assert.is_false(reviews.shouldRemind(due, today, "10:00", "09:00", today))
    assert.is_true(reviews.shouldRemind(due, today, "10:00", "09:00", "2027-03-26"))
  end)

  it("names the decisions", function()
    local list = { review("2027-01-01", "A"), review("2027-01-02", "B"), review("2027-01-03", "C"), review("2027-01-04", "D") }
    local function notice(n) return { reviews.notice({ table.unpack(list, 1, n) }) } end
    assert.are.same({ "Decision to review", "A" }, notice(1))
    assert.are.same({ "2 decisions to review", "A and B" }, notice(2))
    assert.are.same({ "4 decisions to review", "A, B and 2 more" }, notice(4))
  end)
end)
