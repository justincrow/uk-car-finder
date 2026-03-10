import * as cheerio from "cheerio";
import { CarListing, ScraperConfig } from "../types";
import { parsePrice, parseMileage, extractYear, sleep } from "../utils";
import { fetchHtml } from "../browser";

const BASE = "https://www.autotrader.co.uk";
const SEARCH = `${BASE}/car-search`;

function buildUrl(cfg: ScraperConfig, page: number): string {
  const params = new URLSearchParams({
    "advertising-location": "at_cars",
    "include-delivery-option": "on",
    "maximum-mileage": String(cfg.maxMileage),
    "price-to": String(cfg.maxPrice),
    keywords: cfg.keyword,
    sort: "price-asc",
    page: String(page),
  });
  return `${SEARCH}?${params}`;
}

// Attempt to parse listings from Next.js __NEXT_DATA__
function fromNextData(html: string, cfg: ScraperConfig): CarListing[] {
  const match = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!match) return [];

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return [];
  }

  const props = (
    (data?.props as Record<string, unknown>) ?? {}
  )?.pageProps as Record<string, unknown> | undefined;
  if (!props) return [];

  let rawList: unknown[] = [];
  const searchResults = props.searchResults as
    | Record<string, unknown>
    | undefined;
  if (Array.isArray(props.listings)) rawList = props.listings as unknown[];
  else if (Array.isArray(props.vehicles))
    rawList = props.vehicles as unknown[];
  else if (searchResults) {
    if (Array.isArray(searchResults.listings))
      rawList = searchResults.listings as unknown[];
    else if (Array.isArray(searchResults.results))
      rawList = searchResults.results as unknown[];
  }

  return rawList
    .map((item) => mapNextItem(item as Record<string, unknown>, cfg))
    .filter((c): c is CarListing => c !== null);
}

function mapNextItem(
  item: Record<string, unknown>,
  cfg: ScraperConfig
): CarListing | null {
  try {
    const vehicle = (item.vehicle as Record<string, unknown>) ?? item;
    const priceRaw = String(
      item.price ?? (vehicle.price as string | number) ?? ""
    );
    const priceInt = parsePrice(priceRaw);
    if (priceInt && priceInt > cfg.maxPrice) return null;

    const mileageRaw = String(vehicle.mileage ?? item.mileage ?? "");
    const mileageInt = parseMileage(mileageRaw);
    if (mileageInt && mileageInt > cfg.maxMileage) return null;

    const make = String(vehicle.make ?? "");
    const model = String(vehicle.model ?? "");
    const year = String(vehicle.year ?? vehicle.modelYear ?? "");
    const title =
      `${year} ${make} ${model}`.trim() || String(item.title ?? "Unknown");

    const slug = String(item.stockItemUrl ?? item.url ?? "");
    const url = slug.startsWith("http") ? slug : `${BASE}${slug}`;

    const locationRaw = item.location;
    const location =
      typeof locationRaw === "object" && locationRaw !== null
        ? String((locationRaw as Record<string, unknown>).town ?? "")
        : String(locationRaw ?? "");

    return {
      title,
      priceText: priceInt
        ? `£${priceInt.toLocaleString("en-GB")}`
        : priceRaw,
      priceInt,
      mileageText: mileageInt
        ? `${mileageInt.toLocaleString("en-GB")} mi`
        : mileageRaw,
      mileageInt,
      year,
      url,
      location,
      fuelType: String(vehicle.fuelType ?? ""),
      transmission: String(vehicle.transmission ?? ""),
      engine: String(vehicle.engineSize ?? ""),
      source: "AutoTrader",
    };
  } catch {
    return null;
  }
}

// Fallback: parse rendered HTML cards with Cheerio
function fromHtml(html: string, cfg: ScraperConfig): CarListing[] {
  const $ = cheerio.load(html);
  const listings: CarListing[] = [];

  const cards = $("[data-testid]").filter((_, el) =>
    /listing|result/i.test($(el).attr("data-testid") ?? "")
  );

  cards.each((_, card) => {
    const $card = $(card);
    const title =
      $card.find("[data-testid*='title']").first().text().trim() ||
      $card.find("h2, h3").first().text().trim();

    const priceText = $card
      .find("[data-testid*='price']")
      .first()
      .text()
      .trim();
    const priceInt = parsePrice(priceText);
    if (priceInt && priceInt > cfg.maxPrice) return;

    const mileageText = $card
      .find("[data-testid*='mileage']")
      .first()
      .text()
      .trim();
    const mileageInt = parseMileage(mileageText);
    if (mileageInt && mileageInt > cfg.maxMileage) return;

    const href = $card.find("a[href]").first().attr("href") ?? "";
    const url = href.startsWith("http") ? href : `${BASE}${href}`;

    listings.push({
      title: title || "Unknown",
      priceText,
      priceInt,
      mileageText,
      mileageInt,
      year: extractYear(title),
      url,
      location: "",
      fuelType: "",
      transmission: "",
      engine: "",
      source: "AutoTrader",
    });
  });

  return listings;
}

export async function scrapeAutoTrader(
  cfg: ScraperConfig,
  maxPages = 5
): Promise<CarListing[]> {
  const all: CarListing[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const url = buildUrl(cfg, page);
    process.stdout.write(`  AutoTrader page ${page}… `);

    let html: string;
    try {
      html = await fetchHtml(url, 3000);
    } catch (err) {
      console.log(`ERROR: ${(err as Error).message}`);
      break;
    }

    let listings = fromNextData(html, cfg);
    if (!listings.length) listings = fromHtml(html, cfg);

    if (!listings.length) {
      console.log("no more listings.");
      break;
    }

    console.log(`found ${listings.length}`);
    all.push(...listings);

    if (page < maxPages) await sleep(2000);
  }

  return all;
}
