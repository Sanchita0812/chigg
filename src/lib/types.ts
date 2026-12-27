import { z } from "zod";

export const DietSchema = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export type Diet = z.infer<typeof DietSchema>;

export const OrderStatusSchema = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const ORDER_LIFECYCLE: OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

export type City = (typeof CITIES)[number];

export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

export const ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
] as const;

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface UserProfile {
  diet: Diet;
  allergens: string[];
  city: string;
  address: string;
  budget: number;
  lat: number;
  lng: number;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  profile: UserProfile;
  is_eval: boolean;
  created_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  profile: UserProfile;
  is_eval: boolean;
  created_at: string;
}

export interface SessionRecord {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

export interface CartItem {
  dish_id: string;
  restaurant_id: string;
  restaurant_name: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  prep_minutes: number;
}

export interface CartRecord {
  user_id: string;
  items: CartItem[];
  updated_at: string;
}

export interface ConfirmationRecord {
  id: string;
  user_id: string;
  cart_hash: string;
  subtotal: number;
  delivery_fee: number;
  tax: number;
  total: number;
  requires_high_value_confirm: boolean;
  delivery_address: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note: string;
}

export interface OrderRecord {
  id: string;
  user_id: string;
  items: CartItem[];
  restaurant_id: string;
  restaurant_name: string;
  city: string;
  delivery_address: string;
  subtotal: number;
  delivery_fee: number;
  tax: number;
  total: number;
  status: OrderStatus;
  eta_minutes: number;
  confirmation_id: string;
  high_value_confirmed: boolean;
  created_at: string;
  updated_at: string;
  status_history: OrderStatusEvent[];
  manual_stage_offset: number;
  notes?: string;
}

export interface GroupOrderItem {
  id: string;
  added_by: string;
  dish_id: string;
  restaurant_id: string;
  restaurant_name: string;
  name: string;
  quantity: number;
  unit_price: number;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
  added_at: string;
}

export interface GroupOrderRecord {
  code: string;
  host_user_id: string;
  host_name: string;
  title: string;
  city: string;
  diet_lock: Diet | null;
  allergen_locks: string[];
  items: GroupOrderItem[];
  created_at: string;
}

export interface DatabaseState {
  users: UserRecord[];
  sessions: SessionRecord[];
  carts: CartRecord[];
  confirmations: ConfirmationRecord[];
  orders: OrderRecord[];
  groups: GroupOrderRecord[];
}
