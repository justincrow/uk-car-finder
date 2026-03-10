export interface CarListing {
  title: string;
  priceText: string;
  priceInt: number;
  mileageText: string;
  mileageInt: number;
  year: string;
  url: string;
  location: string;
  fuelType: string;
  transmission: string;
  engine: string;
  source: string;
}

export interface ScraperConfig {
  maxPrice: number;
  maxMileage: number;
  keyword: string;
}
