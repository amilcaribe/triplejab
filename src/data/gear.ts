// src/data/gear.ts
// Featured shop items for the "Shop TripleJab Gear" strip and gear-guide CTAs.
// Source: Rival Boxing Gear USA via Shopify Collective.
// TODO: after importing each product into Shopify, confirm its handle and update `slug` to match
//       (Admin > Products > [product] > Search engine listing > URL handle).

export type GearItem = {
  slug: string;
  name: string;
  brand: string;
  category: 'Sparring Gloves' | 'Bag Gloves' | 'Headgear' | 'Protection';
  price: number; // retail USD, excl. tax
  blurb: string;
  image?: string; // product photo URL (add after importing into Shopify)
  url: string;
};

const SHOP = 'https://shop.triplejab.com/products/';

const items: Omit<GearItem, 'url'>[] = [
  { slug: 'rb5-bag-mitts', name: 'RB5 Bag Mitts', brand: 'Rival', category: 'Bag Gloves', price: 44.95, blurb: 'Lightweight mitts for bag work and conditioning.' },
  { slug: 'rb7-fitness-plus-bag-gloves', name: 'RB7 Fitness Plus Bag Gloves', brand: 'Rival', category: 'Bag Gloves', price: 64.95, blurb: 'A beginner-friendly glove for home and gym workouts.' },
  { slug: 'rs4-aero-sparring-gloves-2-0', name: 'RS4 Aero Sparring Gloves 2.0', brand: 'Rival', category: 'Sparring Gloves', price: 94.95, blurb: 'Entry-level sparring glove from a pro-grade brand.' },
  { slug: 'rs80v-impulse-sparring-gloves', name: 'RS80V Impulse Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 109.95, blurb: 'Value sparring glove with Velcro closure.' },
  { slug: 'rhgfs3-face-saver-headgear', name: 'RHGFS3 Face-Saver Headgear', brand: 'Rival', category: 'Headgear', price: 119.95, blurb: 'Full-face protection for hard sparring.' },
  { slug: 'rnfl-guerrero-180-protector', name: 'RNFL-Guerrero 180 Protector', brand: 'Rival', category: 'Protection', price: 139.95, blurb: 'Groin and abdominal protection to complete a sparring setup.' },
  { slug: 'rs11v-evolution-sparring-gloves', name: 'RS11V Evolution Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 199.95, blurb: 'Mid-premium sparring glove with an angled-wrist design.' },
  { slug: 'rs100-professional-sparring-gloves', name: 'RS100 Professional Sparring Gloves', brand: 'Rival', category: 'Sparring Gloves', price: 224.95, blurb: 'Rival’s top-end professional sparring glove.' },
];

export const gear: GearItem[] = items.map((i) => ({ ...i, url: SHOP + i.slug }));
