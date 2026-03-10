import * as cheerio from "cheerio";
import { CarListing, ScraperConfig } from "../types";
import { parsePrice, parseMileage, extractYear, sleep } from "../utils";
import { fetchHtml } from "../browser";

const BASE = "https://www.motors.co.uk";
const SEARCH = `${BASE}/search/`;

function buildUrl(cfg: ScraperConfig, page: number): string {
  const params = new URLSearchParams({
    keywords: cfg.keyword,
    price_to: String(cfg.maxPrice),
    mileage_to: String(cfg.maxMileage),
    is_new: "false",
    page: String(page),
  });
  return `${SEARCH}?${params}`;
}

function parseHtml(html: string, cfg: ScraperConfig): CarListing[] {
  const $ = cheerio.load(html);
  const listings: CarListing[] = [];

  const cards = $(
    "article, [class*='listing'], [class*='result'], [class*='vehicle']"
  ).filter((_, el) => $(el).find("a[href]").length > 0);

  cards.each((_, card) => {
    const $card = $(card);
    const title = $card.find("h2, h3, h4").first().text().trim();
    if (!title) return;

    const priceText = $card.find("[class*='price']").first().text().trim();
    const priceInt = parsePrice(priceText);
    if (priceInt && priceInt > cfg.maxPrice) return;

    let mileageText = "";
    $card.find("*").addBack().each((_, el) => {
      const text = $(el).clone().children().remove().end().text().trim();
      if (/\d[\d,]* miles?/i.test(text) && !mileageText) {
        mileageText = text;
      }
    });
    const mileageInt = parseMileage(mileageText);
    if (mileageInt && mileageInt > cfg.maxMileage) return;

    const href = $card.find("a[href]").first().attr("href") ?? "";
    const url = href.startsWith("http") ? href : `${BASE}${href}`;

    listings.push({
      title,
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
      source: "Motors.co.uk",
    });
  });

  return listings;
}

export async function scrapeMotors(
  cfg: ScraperConfig,
  maxPages = 3
): Promise<CarListing[]> {
  const all: CarListing[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const url = buildUrl(cfg, page);
    process.stdout.write(`  Motors.co.uk page ${page}… `);

    let html: string;
    try {
      html = await fetchHtml(url, 3000);
    } catch (err) {
      console.log(`ERROR: ${(err as Error).message}`);
      break;
    }

    const listings = parseHtml(html, cfg);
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
