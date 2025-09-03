CardIQ - Option 1: Card Detail + Per-Card Insights

Files included:
- components/PriceChart.js (uses your Sparkline + range toggles + Δ% badge)
- features/card/CardDetailModal.js (modal sheet with Current/Entry/P&L, chart, finish & qty, actions)
- features/home/HomeScreen.js (integrated modal + open handlers)
- features/home/widgets/TopMovers.js (tap to open detail; persists 7/30d selection)
- features/home/widgets/RecentAdds.js (tap to open detail)
- features/home/widgets/MostValuable.js (tap to open detail)

How to install
1) Unzip to your project root:
   C:\Users\Wyatt\cardflip-webtest\
2) Overwrite files when prompted.
3) Ensure `Sparkline`, `Tile`, `TopBarTitle`, `HeroHeader`, `colors` exist as before.
4) Restart Expo with a clean cache:
   npx expo start -c

Notes
- Long-press a finish chip in Card Detail to set it as the card's chosen finish (and persist).
- The “Add Alert” button is wired to a placeholder Alert until your alerts service is ready. I can hook it up once you confirm the API.
