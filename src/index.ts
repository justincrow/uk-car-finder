import chalk from "chalk";
import { ScraperConfig, CarListing } from "./types";
import { scrapeAutoTrader } from "./scrapers/autotrader";
import { scrapeMotors } from "./scrapers/motors";
import { scrapeGumtree } from "./scrapers/gumtree";
import { printTable, saveCsv, saveHtml } from "./output";
import { closeBrowser } from "./browser";

const CONFIG: ScraperConfig = {
  maxPrice: 15000,
  maxMileage: 50000,
  keyword: "towbar",
};

// Sample data used by --demo mode
const DEMO_LISTINGS: CarListing[] = [
  {
    title: "2019 Ford Kuga 2.0 TDCi ST-Line",
    priceText: "£12,495",
    priceInt: 12495,
    mileageText: "38,210 mi",
    mileageInt: 38210,
    year: "2019",
    url: "https://www.autotrader.co.uk/car-details/example1",
    location: "Birmingham",
    fuelType: "Diesel",
    transmission: "Manual",
    engine: "2.0L",
    source: "AutoTrader",
  },
  {
    title: "2020 Volkswagen Tiguan 1.5 TSI Life",
    priceText: "£14,850",
    priceInt: 14850,
    mileageText: "29,500 mi",
    mileageInt: 29500,
    year: "2020",
    url: "https://www.autotrader.co.uk/car-details/example2",
    location: "Manchester",
    fuelType: "Petrol",
    transmission: "DSG",
    engine: "1.5L",
    source: "AutoTrader",
  },
  {
    title: "2018 Toyota RAV4 2.5 VVT-i Hybrid Excel",
    priceText: "£13,200",
    priceInt: 13200,
    mileageText: "44,900 mi",
    mileageInt: 44900,
    year: "2018",
    url: "https://www.motors.co.uk/car-details/example3",
    location: "Leeds",
    fuelType: "Hybrid",
    transmission: "Automatic",
    engine: "2.5L",
    source: "Motors.co.uk",
  },
  {
    title: "2017 Land Rover Discovery Sport 2.0 TD4 HSE",
    priceText: "£14,999",
    priceInt: 14999,
    mileageText: "49,100 mi",
    mileageInt: 49100,
    year: "2017",
    url: "https://www.gumtree.com/car-details/example4",
    location: "Bristol",
    fuelType: "Diesel",
    transmission: "Automatic",
    engine: "2.0L",
    source: "Gumtree",
  },
  {
    title: "2021 Skoda Kodiaq 2.0 TDI SE L",
    priceText: "£14,300",
    priceInt: 14300,
    mileageText: "21,750 mi",
    mileageInt: 21750,
    year: "2021",
    url: "https://www.autotrader.co.uk/car-details/example5",
    location: "London",
    fuelType: "Diesel",
    transmission: "DSG",
    engine: "2.0L",
    source: "AutoTrader",
  },
];

function deduplicate(listings: CarListing[]): CarListing[] {
  const seen = new Set<string>();
  return listings.filter((car) => {
    const key = car.url.replace(/\/$/, "");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function applyFilters(listings: CarListing[]): CarListing[] {
  return listings.filter(
    (car) =>
      (car.priceInt === 0 || car.priceInt <= CONFIG.maxPrice) &&
      (car.mileageInt === 0 || car.mileageInt <= CONFIG.maxMileage)
  );
}

function printSearchUrls(): void {
  const atParams = new URLSearchParams({
    "advertising-location": "at_cars",
    "include-delivery-option": "on",
    "maximum-mileage": String(CONFIG.maxMileage),
    "price-to": String(CONFIG.maxPrice),
    keywords: CONFIG.keyword,
    sort: "price-asc",
  });
  const motorParams = new URLSearchParams({
    keywords: CONFIG.keyword,
    price_to: String(CONFIG.maxPrice),
    mileage_to: String(CONFIG.maxMileage),
    is_new: "false",
  });
  const gumtreeParams = new URLSearchParams({
    search_category: "cars-vans-motorbikes",
    q: `${CONFIG.keyword} car`,
    max_price: String(CONFIG.maxPrice),
    search_location: "uk",
  });

  console.log(chalk.bold("\n── Manual search links ──────────────────────────────────"));
  console.log(
    chalk.cyan("AutoTrader:  ") +
      `https://www.autotrader.co.uk/car-search?${atParams}`
  );
  console.log(
    chalk.cyan("Motors:      ") +
      `https://www.motors.co.uk/search/?${motorParams}`
  );
  console.log(
    chalk.cyan("Gumtree:     ") +
      `https://www.gumtree.com/search?${gumtreeParams}`
  );
  console.log("─────────────────────────────────────────────────────────\n");
}

async function main(): Promise<void> {
  const isDemo = process.argv.includes("--demo");

  console.log(
    chalk.cyanBright(`
╔══════════════════════════════════════════╗
║      UK Second-Hand Car Finder           ║
╚══════════════════════════════════════════╝`) +
      `
  Keyword  : ${chalk.yellow(CONFIG.keyword)}
  Max price: ${chalk.green(`£${CONFIG.maxPrice.toLocaleString("en-GB")}`)}
  Max miles: ${chalk.green(CONFIG.maxMileage.toLocaleString("en-GB"))}
  Sources  : AutoTrader · Motors.co.uk · Gumtree
  ${isDemo ? chalk.yellow("Mode: DEMO (sample data)") : ""}
`
  );

  if (isDemo) {
    console.log(chalk.bold("Showing demo results (sample data)…\n"));
    printTable(DEMO_LISTINGS);
    const ts = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .slice(0, 16);
    saveCsv(DEMO_LISTINGS, `towbar_cars_demo_${ts}.csv`);
    saveHtml(DEMO_LISTINGS, `towbar_cars_demo_${ts}.html`);
    printSearchUrls();
    return;
  }

  const all: CarListing[] = [];

  // ── AutoTrader ───────────────────────────────────────────────────────────
  console.log(chalk.bold("\nScraping AutoTrader…"));
  try {
    const results = await scrapeAutoTrader(CONFIG, 5);
    console.log(chalk.cyan(`  AutoTrader total: ${results.length}`));
    all.push(...results);
  } catch (err) {
    console.log(chalk.red(`  AutoTrader error: ${(err as Error).message}`));
  }

  // ── Motors.co.uk ─────────────────────────────────────────────────────────
  console.log(chalk.bold("\nScraping Motors.co.uk…"));
  try {
    const results = await scrapeMotors(CONFIG, 3);
    console.log(chalk.cyan(`  Motors total: ${results.length}`));
    all.push(...results);
  } catch (err) {
    console.log(chalk.red(`  Motors error: ${(err as Error).message}`));
  }

  // ── Gumtree ───────────────────────────────────────────────────────────────
  console.log(chalk.bold("\nScraping Gumtree…"));
  try {
    const results = await scrapeGumtree(CONFIG, 2);
    console.log(chalk.cyan(`  Gumtree total: ${results.length}`));
    all.push(...results);
  } catch (err) {
    console.log(chalk.red(`  Gumtree error: ${(err as Error).message}`));
  }

  // ── Post-process ──────────────────────────────────────────────────────────
  const unique = deduplicate(all);
  const filtered = applyFilters(unique);
  filtered.sort((a, b) => {
    const pa = a.priceInt || 999999;
    const pb = b.priceInt || 999999;
    return pa - pb;
  });

  console.log(
    chalk.bold(
      `\nTotal after deduplication & filtering: ${filtered.length} listing(s).`
    )
  );

  printTable(filtered);

  if (filtered.length) {
    const ts = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .slice(0, 16);

    saveCsv(filtered, `towbar_cars_${ts}.csv`);
    saveHtml(filtered, `towbar_cars_${ts}.html`);

    console.log(
      chalk.bold(
        `\nOpen the HTML file in your browser for a formatted, clickable report.`
      )
    );
  }

  printSearchUrls();
  console.log(chalk.cyanBright("Done!\n"));
}

main()
  .catch((err) => {
    console.error(chalk.red("Fatal error:"), err);
  })
  .finally(() => closeBrowser());
