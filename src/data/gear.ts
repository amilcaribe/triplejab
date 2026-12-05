// src/data/gear.ts
// Featured shop items for the "Shop TripleJab Gear" strip and gear-guide CTAs.
// Source: Rival Boxing Gear USA via Shopify Collective (invitation sent Dec 3, 2026; approval pending).
//
// Links use Shopify's storefront search, which works whatever the final product handle is,
// so nothing 404s while Collective products are still being imported.
// After import, set `handle` on an item to link straight to /products/<handle>
// (Admin > Products > [product] > Search engine listing > URL handle).

export type GearItem = {
  name: string;
  brand: string;
  category: 'Sparring Gloves' | 'Bag Gloves' | 'Headgear' | 'Protection' | 'Wraps & Essentials' | 'Kits';
  price: number; // retail USD, excl. tax
  blurb: string;
  handle?: string; // real Shopify product handle, once known
  image?: string; // product photo URL (add after importing into Shopify)
  url: string;
};

const SHOP = 'https://shop.triplejab.com';

const items: Omit<GearItem, 'url'>[] = [
  // Essentials (small, light, easy to ship)
  { name: 'Camo Handwraps', brand: 'Rival', category: 'Wraps & Essentials', price: 16.95, blurb: 'Classic cotton wraps for every session.' },
  { name: 'Comfort Grip Speed Rope', brand: 'Rival', category: 'Wraps & Essentials', price: 19.95, blurb: 'Fast, light jump rope for footwork and conditioning.' },
  { name: 'Gel Wraps', brand: 'Rival', category: 'Wraps & Essentials', price: 19.95, blurb: 'Quick-on gel wraps under your gloves.' },
  { name: 'Brain Pad LoPro+ Double Mouthguard', brand: 'Rival', category: 'Wraps & Essentials', price: 19.95, blurb: 'Boil-and-bite double mouthguard for sparring.' },
  { name: 'Intelli-Shock Knuckle Guards', brand: 'Rival', category: 'Protection', price: 29.95, blurb: 'Extra knuckle padding for pad and bag work.' },
  // Gloves, headgear, protection
  { name: 'RB5 Bag Mitts', brand: 'Rival', category: 'Bag Gloves', price: 44.95, blurb: 'Lightweight mitts for bag work and conditioning.' },
  { name: 'RB7 Fitness Plus Bag Gloves', brand: 'Rival', category: 'Bag Gloves', price: 64.95, blurb: 'A beginner-friendly glove for home and gym workouts.' },
  { name: 'RS4 Aero Sparring Gloves 2.0', brand: 'Rival', category: 'Sparring Gloves', price: 94.95, blurb: 'Entry-level sparring glove from a pro-grade brand.' },
  { name: 'RS80V Impulse Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 109.95, blurb: 'Value sparring glove with Velcro closure.' },
  { name: 'RHGFS3 Face-Saver Headgear', brand: 'Rival', category: 'Headgear', price: 119.95, blurb: 'Full-face protection for hard sparring.' },
  { name: 'RNFL-Guerrero 180 Protector', brand: 'Rival', category: 'Protection', price: 139.95, blurb: 'Groin and abdominal protection to complete a sparring setup.' },
  { name: 'RS11V Evolution Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 199.95, blurb: 'Mid-premium sparring glove with an angled-wrist design.' },
  { name: 'RS100 Professional Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 224.95, blurb: 'Rival’s top-end professional sparring glove.' },
];

// Bundles to be created in Shopify once the underlying products are imported.
// Shown only when `KITS_LIVE` is true so we never advertise a kit that can't be bought yet.
export const KITS_LIVE = false;
export const kits = [
  { name: 'Home Boxing Starter Kit', price: 54.99, includes: ['Camo Handwraps', 'Comfort Grip Speed Rope', 'Brain Pad LoPro+ Double Mouthguard'] },
  { name: 'Coach’s Corner Pack', price: 82.99, includes: ['Camo Handwraps', 'Comfort Grip Speed Rope', 'Brain Pad LoPro+ Double Mouthguard', 'Intelli-Shock Knuckle Guards'] },
];

export const gear: GearItem[] = items.map((i) => ({
  ...i,
  url: i.handle ? `${SHOP}/products/${i.handle}` : `${SHOP}/search?q=${encodeURIComponent(i.name)}`,
}));
