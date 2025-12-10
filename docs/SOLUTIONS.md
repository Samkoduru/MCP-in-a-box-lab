# Challenge Solutions

These are solutions to the challenges in the main README. Try to complete them yourself first!

---

## Challenge 1: Add a Forecast Tool

Add this after the `list_cities` tool registration:

```javascript
// ----------------------------------------
// TOOL: get_forecast
// Returns a 3-day weather forecast
// ----------------------------------------

const forecastDatabase = {
  "new york": [
    { day: "Today", high: 72, low: 58, condition: "Partly Cloudy" },
    { day: "Tomorrow", high: 75, low: 60, condition: "Sunny" },
    { day: "Day After", high: 70, low: 55, condition: "Rainy" },
  ],
  "seattle": [
    { day: "Today", high: 62, low: 50, condition: "Rainy" },
    { day: "Tomorrow", high: 65, low: 52, condition: "Cloudy" },
    { day: "Day After", high: 68, low: 54, condition: "Partly Cloudy" },
  ],
  // Add more cities...
};

server.registerTool(
  "get_forecast",
  {
    title: "Get Weather Forecast",
    description: "Get a 3-day weather forecast for a city.",
    inputSchema: {
      city: z.string().min(1).describe("The city name"),
    },
    _meta: {
      "openai/toolInvocation/invoking": "Fetching forecast...",
      "openai/toolInvocation/invoked": "Forecast ready!",
    },
  },
  async ({ city }) => {
    const normalizedCity = city.toLowerCase().trim();
    const forecast = forecastDatabase[normalizedCity];
    
    if (!forecast) {
      return {
        structuredContent: { found: false, city },
        content: [{ type: "text", text: `Forecast not available for ${city}` }],
      };
    }
    
    return {
      structuredContent: {
        found: true,
        city,
        forecast,
        unit: "°F",
      },
      content: [
        {
          type: "text",
          text: `3-day forecast for ${city}: ${forecast.map(d => `${d.day}: ${d.high}°F`).join(", ")}`,
        },
      ],
    };
  }
);
```

---

## Challenge 2: Connect to a Real Weather API

Here's how to integrate with OpenWeatherMap:

```javascript
// Add at the top of your file
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;

async function fetchRealWeather(city) {
  if (!OPENWEATHER_API_KEY) {
    throw new Error("OpenWeatherMap API key not configured");
  }
  
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${OPENWEATHER_API_KEY}&units=imperial`;
  
  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 404) {
      return null; // City not found
    }
    throw new Error(`API error: ${response.status}`);
  }
  
  const data = await response.json();
  
  return {
    found: true,
    city: data.name,
    country: data.sys.country,
    temperature: Math.round(data.main.temp),
    temperatureUnit: "°F",
    feelsLike: Math.round(data.main.feels_like),
    condition: data.weather[0].main,
    description: data.weather[0].description,
    humidity: data.main.humidity,
    humidityUnit: "%",
    windSpeed: Math.round(data.wind.speed),
    windUnit: "mph",
    timestamp: new Date().toISOString(),
  };
}

// Then update your get_weather handler:
async ({ city }) => {
  console.log(`[get_weather] Request for city: ${city}`);
  
  try {
    const weatherData = await fetchRealWeather(city);
    
    if (!weatherData) {
      return {
        structuredContent: { found: false, city },
        content: [{ type: "text", text: `City "${city}" not found.` }],
      };
    }
    
    return {
      structuredContent: weatherData,
      content: [
        {
          type: "text",
          text: `Weather in ${weatherData.city}, ${weatherData.country}: ${weatherData.temperature}${weatherData.temperatureUnit}, ${weatherData.description}`,
        },
      ],
    };
  } catch (error) {
    console.error("[get_weather] Error:", error);
    return {
      structuredContent: { error: true, message: error.message },
      content: [{ type: "text", text: `Error fetching weather: ${error.message}` }],
    };
  }
}
```

To use it:
1. Sign up at https://openweathermap.org/api
2. Get your free API key
3. Run: `OPENWEATHER_API_KEY="your-key" npm start`

---

## Challenge 3: Temperature Unit Conversion

Update the input schema and handler:

```javascript
server.registerTool(
  "get_weather",
  {
    title: "Get Weather",
    description: "Get current weather for a city. Supports Fahrenheit or Celsius.",
    inputSchema: {
      city: z.string().min(1).describe("The city name"),
      unit: z.enum(["fahrenheit", "celsius"]).optional().default("fahrenheit")
        .describe("Temperature unit: fahrenheit or celsius"),
    },
    _meta: {
      "openai/toolInvocation/invoking": "Checking weather...",
      "openai/toolInvocation/invoked": "Weather retrieved!",
    },
  },
  async ({ city, unit }) => {
    console.log(`[get_weather] Request for ${city} in ${unit}`);
    
    const weatherData = getWeatherData(city);
    
    if (!weatherData.found) {
      return {
        structuredContent: weatherData,
        content: [{ type: "text", text: weatherData.message }],
      };
    }
    
    // Convert temperature if needed
    let temp = weatherData.temperature;
    let tempUnit = "°F";
    
    if (unit === "celsius") {
      temp = Math.round((weatherData.temperature - 32) * 5 / 9);
      tempUnit = "°C";
    }
    
    const result = {
      ...weatherData,
      temperature: temp,
      temperatureUnit: tempUnit,
      requestedUnit: unit,
    };
    
    return {
      structuredContent: result,
      content: [
        {
          type: "text",
          text: `Weather in ${city}: ${temp}${tempUnit}, ${weatherData.condition}`,
        },
      ],
    };
  }
);
```

Now you can ask: "What's the weather in Miami in Celsius?"

---

## Bonus: Complete Enhanced Server

Here's a complete server with all three challenges implemented:

See `server-enhanced.js` in the solutions folder.
