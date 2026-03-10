import * as fs from "fs";
import * as path from "path";
import Table from "cli-table3";
import chalk from "chalk";
import { CarListing } from "./types";
import { formatPrice, formatMileage } from "./utils";

export function printTable(listings: CarListing[]): void {
  if (!listings.length) {
    console.log(chalk.red("\nNo listings found matching your criteria.\n"));
    console.log(
      "The sites may be using bot protection, or there are no current matches.\n" +
        "Try visiting the sites directly using the search URLs printed above."
    );
    return;
  }

  const table = new Table({
    head: [
      chalk.cyan("#"),
      chalk.cyan("Vehicle"),
      chalk.cyan("Price"),
      chalk.cyan("Mileage"),
      chalk.cyan("Year"),
      chalk.cyan("Fuel"),
      chalk.cyan("Transmission"),
      chalk.cyan("Location"),
      chalk.cyan("Source"),
    ],
    colWidths: [4, 36, 12, 13, 6, 10, 14, 16, 14],
    wordWrap: true,
    style: { head: [], border: [] },
  });

  listings.forEach((car, i) => {
    table.push([
      String(i + 1),
      car.title,
      chalk.green(formatPrice(car.priceInt) || car.priceText),
      formatMileage(car.mileageInt) || car.mileageText,
      car.year,
      car.fuelType,
      car.transmission,
      car.location,
      car.source,
    ]);
  });

  console.log("\n" + table.toString());
  console.log(chalk.bold(`\nTotal: ${listings.length} listing(s) found.\n`));
}

export function saveCsv(listings: CarListing[], filename: string): void {
  const fields: (keyof CarListing)[] = [
    "title",
    "priceText",
    "mileageText",
    "year",
    "fuelType",
    "transmission",
    "engine",
    "location",
    "source",
    "url",
  ];

  const header = fields.join(",");
  const rows = listings.map((car) =>
    fields
      .map((f) => {
        const val = String(car[f] ?? "").replace(/"/g, '""');
        return `"${val}"`;
      })
      .join(",")
  );

  fs.writeFileSync(filename, [header, ...rows].join("\n"), "utf-8");
  console.log(chalk.green(`CSV saved → ${path.resolve(filename)}`));
}

export function saveHtml(listings: CarListing[], filename: string): void {
  const now = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const rows = listings
    .map(
      (car, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><a href="${escHtml(car.url)}" target="_blank">${escHtml(car.title)}</a></td>
      <td class="price">${escHtml(formatPrice(car.priceInt) || car.priceText)}</td>
      <td>${escHtml(formatMileage(car.mileageInt) || car.mileageText)}</td>
      <td>${escHtml(car.year)}</td>
      <td>${escHtml(car.fuelType)}</td>
      <td>${escHtml(car.transmission)}</td>
      <td>${escHtml(car.location)}</td>
      <td><span class="badge">${escHtml(car.source)}</span></td>
    </tr>`
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>UK Cars with Towbar — Results</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
           background: #f0f2f5; color: #333; padding: 24px; }
    h1 { font-size: 1.6rem; color: #1a202c; margin-bottom: 6px; }
    .meta { font-size: 0.85rem; color: #666; margin-bottom: 20px; }
    .meta strong { color: #333; }
    .pill { display: inline-block; background: #e2e8f0; border-radius: 999px;
            padding: 2px 10px; font-size: 0.78rem; margin: 0 4px; }
    .card { background: white; border-radius: 10px; overflow: hidden;
            box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
    table { border-collapse: collapse; width: 100%; font-size: 0.83rem; }
    th { background: #2d3748; color: white; padding: 11px 10px; text-align: left;
         font-weight: 600; white-space: nowrap; }
    td { padding: 9px 10px; border-bottom: 1px solid #edf2f7; vertical-align: top; }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: #f7fafc; }
    a { color: #3182ce; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .price { color: #276749; font-weight: 700; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 12px;
             font-size: 0.75rem; background: #ebf8ff; color: #2b6cb0;
             white-space: nowrap; }
    @media (max-width: 800px) {
      table, thead, tbody, th, td, tr { display: block; }
      thead { display: none; }
      td { padding: 4px 10px; }
      td::before { content: attr(data-label) ": "; font-weight: 600; }
    }
  </style>
</head>
<body>
  <h1>UK Second-Hand Cars with Towbar</h1>
  <p class="meta">
    <span class="pill">Max price: <strong>£15,000</strong></span>
    <span class="pill">Max mileage: <strong>50,000 mi</strong></span>
    <span class="pill">Keyword: <strong>towbar</strong></span>
    <span class="pill">Generated: <strong>${now}</strong></span>
    <span class="pill"><strong>${listings.length}</strong> results</span>
  </p>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>#</th><th>Vehicle</th><th>Price</th><th>Mileage</th><th>Year</th>
          <th>Fuel</th><th>Transmission</th><th>Location</th><th>Source</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  fs.writeFileSync(filename, html, "utf-8");
  console.log(chalk.green(`HTML report saved → ${path.resolve(filename)}`));
}

function escHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
