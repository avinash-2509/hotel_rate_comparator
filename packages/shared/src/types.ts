export type Supplier = 'A' | 'B';

export interface HotelSearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface HotelRate {
  hotelId: string;
  name: string;
  price: number;
  currency: string;
  supplier: Supplier;
}

export interface HotelSearchResult {
  hotel: HotelRate | null;
  message?: string;
}

export interface SupplierActivityInput {
  search: HotelSearchInput;
  supplier: Supplier;
}

export interface SupplierActivities {
  fetchSupplierRates(input: SupplierActivityInput): Promise<HotelRate[]>;
}
