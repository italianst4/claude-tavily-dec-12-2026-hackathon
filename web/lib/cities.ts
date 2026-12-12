// The 10 Claude Community x Tavily Build Day cities. Shared by the browser (picker, background map) and the server
// (search bounds, prompts, official-rule domains). Detroit is the default and the only city with hand-picked sources.
export type City = {
  id: string;
  name: string;
  state: string;
  center: [number, number]; // lng, lat
  zoom: number; // background static map zoom
  bbox: [number, number, number, number]; // w, s, e, n: searches and locations outside it are refused
  official: string[]; // city/state domains Tavily searches for licensing and permit rules
  tz: string;
};

export const CITIES: City[] = [
  { id: "detroit", name: "Detroit", state: "Michigan", center: [-83.08, 42.365], zoom: 10.6,
    bbox: [-83.2878, 42.2554, -82.9105, 42.4502], official: ["detroitmi.gov", "michigan.gov", "waynecounty.com"], tz: "America/Detroit" },
  { id: "chicago", name: "Chicago", state: "Illinois", center: [-87.69, 41.84], zoom: 10.2,
    bbox: [-87.9401, 41.6445, -87.5241, 42.023], official: ["chicago.gov", "illinois.gov", "cookcountyil.gov"], tz: "America/Chicago" },
  { id: "atlanta", name: "Atlanta", state: "Georgia", center: [-84.42, 33.76], zoom: 10.8,
    bbox: [-84.5511, 33.6479, -84.2896, 33.8868], official: ["atlantaga.gov", "georgia.gov", "fultoncountyga.gov"], tz: "America/New_York" },
  { id: "miami", name: "Miami", state: "Florida", center: [-80.23, 25.78], zoom: 11.3,
    bbox: [-80.32, 25.709, -80.144, 25.856], official: ["miami.gov", "miamidade.gov", "myflorida.com"], tz: "America/New_York" },
  { id: "durham", name: "Durham", state: "North Carolina", center: [-78.9, 35.99], zoom: 10.8,
    bbox: [-79.008, 35.866, -78.756, 36.137], official: ["durhamnc.gov", "dconc.gov", "nc.gov"], tz: "America/New_York" },
  { id: "new-york", name: "New York", state: "New York", center: [-73.95, 40.7], zoom: 10.0,
    bbox: [-74.2591, 40.4774, -73.7004, 40.9176], official: ["nyc.gov", "ny.gov"], tz: "America/New_York" },
  { id: "austin", name: "Austin", state: "Texas", center: [-97.74, 30.3], zoom: 10.4,
    bbox: [-97.9384, 30.0986, -97.5614, 30.5168], official: ["austintexas.gov", "texas.gov", "traviscountytx.gov"], tz: "America/Chicago" },
  { id: "orange-county", name: "Orange County", state: "California", center: [-117.83, 33.7], zoom: 9.6,
    bbox: [-118.126, 33.387, -117.413, 33.947], official: ["ocgov.com", "ochealthinfo.com", "ca.gov"], tz: "America/Los_Angeles" },
  { id: "seattle", name: "Seattle", state: "Washington", center: [-122.33, 47.61], zoom: 10.6,
    bbox: [-122.4596, 47.481, -122.2244, 47.7341], official: ["seattle.gov", "kingcounty.gov", "wa.gov"], tz: "America/Los_Angeles" },
  { id: "san-francisco", name: "San Francisco", state: "California", center: [-122.44, 37.76], zoom: 11.6,
    bbox: [-122.515, 37.708, -122.357, 37.812], official: ["sf.gov", "sfgov.org", "ca.gov"], tz: "America/Los_Angeles" },
];

export const CITY_IDS = CITIES.map((c) => c.id) as [string, ...string[]];
export const DEFAULT_CITY = "detroit";
export const cityById = (id?: string): City => CITIES.find((c) => c.id === id) ?? CITIES[0];
export const inCity = (city: City, lng: number, lat: number) =>
  lng >= city.bbox[0] && lng <= city.bbox[2] && lat >= city.bbox[1] && lat <= city.bbox[3];
