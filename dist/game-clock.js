const gameClockKey = 'yubao-office:clock-origin';
const gameTimeZone = 'Asia/Shanghai';
const gameDayStart = Date.UTC(2026, 11, 1, 2);
const gameDayLength = 8 * 60 * 60 * 1000;

function loadGameClockOrigin() {
  const now = Date.now();
  try {
    const saved = JSON.parse(localStorage.getItem(gameClockKey));
    if (Number.isSafeInteger(saved) && saved > 0 && saved <= now) return saved;
    localStorage.setItem(gameClockKey, JSON.stringify(now));
  } catch {
    // Keep the clock usable when browser storage is unavailable.
  }
  return now;
}

const gameClockOrigin = loadGameClockOrigin();
const gameHourFormat = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: gameTimeZone,
});

function gameCycleIndex(stamp = Date.now()) {
  return Math.floor((stamp - gameClockOrigin) / gameDayLength);
}

function gameDate(stamp = Date.now()) {
  const withinDay = stamp - gameClockOrigin - gameCycleIndex(stamp) * gameDayLength;
  return new Date(gameDayStart + withinDay);
}

function gameHour(stamp) {
  return gameHourFormat.format(gameDate(stamp));
}

function gameEventTime(stamp) {
  return gameCycleIndex(stamp) < gameCycleIndex() ? '之前' : '今天 ' + gameHour(stamp);
}
