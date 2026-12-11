-- Copy to weather.lua (which is git-ignored) and set your place. Without it
-- the weather widget isn't loaded. Any other DWDWeather setting can go here
-- too (refreshInterval, hourCount, dayCount, ...).
--   location  a DWD station ID (e.g. "10865") or a town name (e.g. "Leipzig"),
--             looked up in DWD's MOSMIX station catalogue; with several
--             matches the first is used and the others are listed in the
--             Hammerspoon console, so you can pick one by ID
--   airStation  the Umweltbundesamt station for the air quality, by code
--             (e.g. "DESN059"; codes are on the UBA's air data map); leave it
--             out for the urban or suburban background station nearest to
--             the weather station, or set it to false for no air quality
return {
  location = "Leipzig",
}
