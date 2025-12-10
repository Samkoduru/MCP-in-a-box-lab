// server-enhanced.js - MCP Weather Server (Enhanced Version)
// This version includes solutions to all challenges

import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

// ============================================
// CONFIGURATION
// ============================================

const USE_REAL_API = process.env.OPENWEATHER_API_KEY ? true : false;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;

// ============================================
// MOCK WEATHER DATA
// ============================================

const weatherDatabase = {
  "new york": { temp: 72, condition: "Partly Cloudy", humidity: 65, wind: 8 },
  "los angeles": { temp: 78, condition: "Sunny", humidity: 45, wind: 5 },
  "chicago": { temp: 68, condition: "Windy", humidity: 55, wind: 15 },
  "miami": { temp: 85, condition: "Humid", humidity: 80, wind: 10 },
  "seattle": { temp: 62, condition: "Rainy", humidity: 75, wind: 7 },
  "denver": { temp: 70, condition: "Clear", humidity: 30, wind: 6 },
  "boston": { temp: 65, condition: "Cloudy", humidity: 60, wind: 12 },
  "san francisco": { temp: 64, condition: "Foggy", humidity: 70, wind: 9 },
  "london": { temp: 55, condition: "Overcast", humidity: 80, wind: 10 },
  "tokyo": { temp: 70, condition: "Clear", humidity: 60, wind: 5 },
  "paris": { temp: 60, condition: "Cloudy", humidity: 70, wind: 8 },
};

const forecastDatabase = {
  "new york": [
    { day: "Today", high: 72, low: 58, condition: "Partly Cloudy", precipitation: 20 },
    { day: "Tomorrow", high: 75, low: 60, condition: "Sunny", precipitation: 0 },
    { day: "Day After", high: 70, low: 55, condition: "Rainy", precipitation: 80 },
  ],
  "seattle": [
    { day: "Today", high: 62, low: 50, condition: "Rainy", precipitation: 90 },
    { day: "Tomorrow", high: 65, low: 52, condition: "Cloudy", precipitation: 40 },
    { day: "Day After", high: 68, low: 54, condition: "Partly Cloudy", precipitation: 20 },
  ],
  "miami": [
    { day: "Today", high: 85, low: 75, condition: "Humid", precipitation: 30 },
    { day: "Tomorrow", high: 87, low: 77, condition: "Sunny", precipitation: 10 },
    { day: "Day After", high: 84, low: 74, condition: "Thunderstorms", precipitation: 70 },
  ],
  "los angeles": [
    { day: "Today", high: 78, low: 62, condition: "Sunny", precipitation: 0 },
    { day: "Tomorrow", high: 80, low: 64, condition: "Sunny", precipitation: 0 },
    { day: "Day After", high: 76, low: 60, condition: "Partly Cloudy", precipitation: 5 },
  ],
};

// ============================================
// HELPER FUNCTIONS
// ============================================

function fahrenheitToCelsius(f) {
  return Math.round((f - 32) * 5 / 9);
}

function celsiusToFahrenheit(c) {
  return Math.round(c * 9 / 5 + 32);
}

function convertTemperature(temp, fromUnit, toUnit) {
  if (fromUnit === toUnit) return temp;
  if (toUnit === "celsius") return fahrenheitToCelsius(temp);
  return celsiusToFahrenheit(temp);
}

// Get mock weather data
function getMockWeatherData(city) {
  const normalizedCity = city.toLowerCase().trim();
  const weather = weatherDatabase[normalizedCity];
  
  if (!weather) {
    return null;
  }
  
  return {
    city: city,
    temperature: weather.temp,
    condition: weather.condition,
    humidity: weather.humidity,
    windSpeed: weather.wind,
  };
}

// Fetch real weather from OpenWeatherMap
async function fetchRealWeather(city) {
  if (!OPENWEATHER_API_KEY) {
    return null;
  }
  
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${OPENWEATHER_API_KEY}&units=imperial`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return {
      city: data.name,
      country: data.sys.country,
      temperature: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      condition: data.weather[0].main,
      description: data.weather[0].description,
      humidity: data.main.humidity,
      windSpeed: Math.round(data.wind.speed),
    };
  } catch (error) {
    console.error("[fetchRealWeather] Error:", error);
    return null;
  }
}

// ============================================
// MCP SERVER SETUP
// ============================================

function createWeatherServer() {
  const server = new McpServer({
    name: "weather-server-enhanced",
    version: "2.0.0",
  });

  // ----------------------------------------
  // TOOL: get_weather (with unit conversion)
  // ----------------------------------------
  server.registerTool(
    "get_weather",
    {
      title: "Get Weather",
      description: "Get current weather for a city. Supports Fahrenheit or Celsius.",
      inputSchema: {
        city: z.string().min(1).describe("The city name to get weather for"),
        unit: z.enum(["fahrenheit", "celsius"]).optional().default("fahrenheit")
          .describe("Temperature unit preference"),
      },
      _meta: {
        "openai/toolInvocation/invoking": "Checking weather...",
        "openai/toolInvocation/invoked": "Weather retrieved!",
      },
    },
    async ({ city, unit }) => {
      console.log(`[get_weather] Request for ${city} in ${unit}`);
      
      // Try real API first, fall back to mock data
      let weatherData = USE_REAL_API ? await fetchRealWeather(city) : null;
      weatherData = weatherData || getMockWeatherData(city);
      
      if (!weatherData) {
        const availableCities = Object.keys(weatherDatabase).join(", ");
        return {
          structuredContent: { found: false, city, availableCities },
          content: [{ 
            type: "text", 
            text: `Weather not available for "${city}". Try: ${availableCities}` 
          }],
        };
      }
      
      // Convert temperature if needed
      const temp = unit === "celsius" 
        ? fahrenheitToCelsius(weatherData.temperature)
        : weatherData.temperature;
      const tempUnit = unit === "celsius" ? "°C" : "°F";
      
      const result = {
        found: true,
        city: weatherData.city,
        country: weatherData.country || null,
        temperature: temp,
        temperatureUnit: tempUnit,
        feelsLike: weatherData.feelsLike 
          ? (unit === "celsius" ? fahrenheitToCelsius(weatherData.feelsLike) : weatherData.feelsLike)
          : null,
        condition: weatherData.condition,
        description: weatherData.description || null,
        humidity: weatherData.humidity,
        humidityUnit: "%",
        windSpeed: weatherData.windSpeed,
        windUnit: "mph",
        dataSource: USE_REAL_API && weatherData.country ? "OpenWeatherMap" : "Mock Data",
        timestamp: new Date().toISOString(),
      };
      
      return {
        structuredContent: result,
        content: [{
          type: "text",
          text: `Weather in ${result.city}${result.country ? `, ${result.country}` : ""}: ${temp}${tempUnit}, ${result.condition}`,
        }],
      };
    }
  );

  // ----------------------------------------
  // TOOL: get_forecast
  // ----------------------------------------
  server.registerTool(
    "get_forecast",
    {
      title: "Get Weather Forecast",
      description: "Get a 3-day weather forecast for a city.",
      inputSchema: {
        city: z.string().min(1).describe("The city name"),
        unit: z.enum(["fahrenheit", "celsius"]).optional().default("fahrenheit")
          .describe("Temperature unit preference"),
      },
      _meta: {
        "openai/toolInvocation/invoking": "Fetching forecast...",
        "openai/toolInvocation/invoked": "Forecast ready!",
      },
    },
    async ({ city, unit }) => {
      console.log(`[get_forecast] Request for ${city} in ${unit}`);
      
      const normalizedCity = city.toLowerCase().trim();
      const forecast = forecastDatabase[normalizedCity];
      
      if (!forecast) {
        const availableCities = Object.keys(forecastDatabase).join(", ");
        return {
          structuredContent: { found: false, city, availableCities },
          content: [{ 
            type: "text", 
            text: `Forecast not available for "${city}". Try: ${availableCities}` 
          }],
        };
      }
      
      // Convert temperatures if needed
      const convertedForecast = forecast.map(day => ({
        ...day,
        high: unit === "celsius" ? fahrenheitToCelsius(day.high) : day.high,
        low: unit === "celsius" ? fahrenheitToCelsius(day.low) : day.low,
      }));
      
      const tempUnit = unit === "celsius" ? "°C" : "°F";
      
      return {
        structuredContent: {
          found: true,
          city,
          temperatureUnit: tempUnit,
          forecast: convertedForecast,
          timestamp: new Date().toISOString(),
        },
        content: [{
          type: "text",
          text: `3-day forecast for ${city}: ${convertedForecast.map(d => 
            `${d.day}: ${d.high}${tempUnit}/${d.low}${tempUnit} ${d.condition}`
          ).join(" | ")}`,
        }],
      };
    }
  );

  // ----------------------------------------
  // TOOL: compare_weather
  // ----------------------------------------
  server.registerTool(
    "compare_weather",
    {
      title: "Compare Weather",
      description: "Compare weather between two cities.",
      inputSchema: {
        city1: z.string().min(1).describe("First city to compare"),
        city2: z.string().min(1).describe("Second city to compare"),
        unit: z.enum(["fahrenheit", "celsius"]).optional().default("fahrenheit"),
      },
    },
    async ({ city1, city2, unit }) => {
      console.log(`[compare_weather] Comparing ${city1} vs ${city2}`);
      
      const weather1 = getMockWeatherData(city1);
      const weather2 = getMockWeatherData(city2);
      
      if (!weather1 || !weather2) {
        const missing = !weather1 ? city1 : city2;
        return {
          structuredContent: { error: true, missingCity: missing },
          content: [{ type: "text", text: `Cannot compare: weather not available for ${missing}` }],
        };
      }
      
      const temp1 = unit === "celsius" ? fahrenheitToCelsius(weather1.temperature) : weather1.temperature;
      const temp2 = unit === "celsius" ? fahrenheitToCelsius(weather2.temperature) : weather2.temperature;
      const tempUnit = unit === "celsius" ? "°C" : "°F";
      const tempDiff = Math.abs(temp1 - temp2);
      const warmer = temp1 > temp2 ? city1 : city2;
      
      return {
        structuredContent: {
          city1: { name: city1, temperature: temp1, condition: weather1.condition },
          city2: { name: city2, temperature: temp2, condition: weather2.condition },
          temperatureUnit: tempUnit,
          temperatureDifference: tempDiff,
          warmerCity: warmer,
        },
        content: [{
          type: "text",
          text: `${city1} (${temp1}${tempUnit}) vs ${city2} (${temp2}${tempUnit}): ${warmer} is ${tempDiff}° warmer`,
        }],
      };
    }
  );

  // ----------------------------------------
  // TOOL: list_cities
  // ----------------------------------------
  server.registerTool(
    "list_cities",
    {
      title: "List Available Cities",
      description: "Get a list of all cities with weather data available.",
      inputSchema: {},
    },
    async () => {
      const cities = Object.keys(weatherDatabase);
      const citiesWithForecast = Object.keys(forecastDatabase);
      
      return {
        structuredContent: { 
          cities, 
          count: cities.length,
          citiesWithForecast,
          forecastCount: citiesWithForecast.length,
          usingRealApi: USE_REAL_API,
        },
        content: [{
          type: "text",
          text: `${cities.length} cities available: ${cities.join(", ")}. ${USE_REAL_API ? "Real API enabled for any city!" : ""}`,
        }],
      };
    }
  );

  return server;
}

// ============================================
// HTTP SERVER
// ============================================

const PORT = process.env.PORT || 3000;
const MCP_PATH = "/mcp";

const httpServer = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  
  console.log(`[${new Date().toISOString()}] ${req.method} ${url.pathname}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, mcp-session-id",
      "Access-Control-Expose-Headers": "Mcp-Session-Id",
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: "ok",
      server: "MCP Weather Server (Enhanced)",
      version: "2.0.0",
      mcpEndpoint: MCP_PATH,
      features: ["weather", "forecast", "compare", "unit conversion"],
      realApiEnabled: USE_REAL_API,
    }));
    return;
  }

  const MCP_METHODS = new Set(["POST", "GET", "DELETE"]);
  if (url.pathname === MCP_PATH && MCP_METHODS.has(req.method || "")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");

    const server = createWeatherServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on("close", () => {
      transport.close();
      server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      console.error("[MCP Error]", error);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Internal server error" }));
      }
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

httpServer.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════╗
║   MCP Weather Server (Enhanced) is Running! 🌤️⚡      ║
╠═══════════════════════════════════════════════════════╣
║  Local:     http://localhost:${PORT}                    ║
║  MCP:       http://localhost:${PORT}${MCP_PATH}                  ║
╠═══════════════════════════════════════════════════════╣
║  Tools available:                                     ║
║    • get_weather   - Current weather + unit convert   ║
║    • get_forecast  - 3-day forecast                   ║
║    • compare_weather - Compare two cities             ║
║    • list_cities   - Show available cities            ║
╠═══════════════════════════════════════════════════════╣
║  Real API: ${USE_REAL_API ? "✅ Enabled (OpenWeatherMap)" : "❌ Disabled (using mock data)"}          ║
╚═══════════════════════════════════════════════════════╝
  `);
});
