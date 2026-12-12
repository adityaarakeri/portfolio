const localWeather = (() => {
  // WMO weather codes, as Open-Meteo reports them.
  function wmo(c) {
    if (c <= 1) return [c ? 'mostly clear' : 'clear sky', 'clear'];
    if (c <= 3) return [c === 2 ? 'partly cloudy' : 'overcast', 'cloudy'];
    if (c === 45 || c === 48) return ['fog', 'fog'];
    if (c >= 51 && c <= 57) return [c >= 56 ? 'freezing drizzle' : 'drizzle', 'drizzle'];
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82))
      return [c >= 80 ? 'rain showers' : c === 61 ? 'light rain' : c === 65 ? 'heavy rain' : c >= 66 ? 'freezing rain' : 'rain', 'rain'];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return [c === 71 ? 'light snow' : c === 75 ? 'heavy snow' : 'snow', 'snow'];
    if (c >= 95) return [c > 95 ? 'thunderstorm, hail' : 'thunderstorm', 'storm'];
    return ['clear sky', 'clear'];
  }

  function cached() {
    let data;
    try { data = JSON.parse(sessionStorage.getItem('bay-wx')) } catch {}
    if (data && Date.now() - data.at < 20*60e3 && Number.isFinite(data.temp) && Number.isFinite(data.code)) return data;
  }

  async function load(refresh = false) {
    const saved = cached();
    if (saved && !refresh) return saved;
    const get = async url => {
      const r = await fetch(url, {signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined});
      if (!r.ok) throw new Error(r.status);
      return r.json();
    };
    const geo = await get('https://get.geojs.io/v1/ip/geo.json');
    const lat = parseFloat(geo.latitude), lon = parseFloat(geo.longitude);
    if (!isFinite(lat) || !isFinite(lon)) throw new Error('no location');
    const now = (await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m`)).current;
    const data = {at:Date.now(), lat, place:geo.city || geo.region || geo.country, code:now.weather_code,
      temp:now.temperature_2m, cloud:now.cloud_cover, wind:now.wind_speed_10m, windFrom:now.wind_direction_10m};
    if (!Number.isFinite(data.temp) || !Number.isFinite(data.code)) throw new Error("Weather unavailable");
    try { sessionStorage.setItem('bay-wx', JSON.stringify(data)) } catch {}
    return data;
  }

  const button = document.querySelector('#local-weather');
  const status = document.querySelector('#conditions');
  function show(data) {
    const fahrenheit = /-(US|LR|MM)$/i.test(navigator.language);
    const temp = fahrenheit ? Math.round(data.temp*9/5+32)+'°F' : Math.round(data.temp)+'°C';
    status.textContent = [data.place, temp, wmo(data.code)[0]].filter(Boolean).join(' · ');
    button.title = 'Refresh local weather';
    document.querySelector('#weather-source').hidden = false;
  }

  if (!document.documentElement.classList.contains('weather')) {
    const saved = cached();
    if (saved) show(saved);
    button.onclick = async () => {
      button.disabled = true;
      status.textContent = 'Checking weather…';
      try {
        show(await load(true));
      } catch {
        status.textContent = 'Weather unavailable · Retry';
      } finally {
        button.disabled = false;
      }
    };
  }
  return {load, wmo};
})();
