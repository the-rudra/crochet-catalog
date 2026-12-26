import React, { useState, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  Heart,
  Sparkles,
  MessageCircle,
  Copy,
  Check,
  X,
  Clock,
  Truck,
  MapPin,
  Palette,
  Scissors,
  Send,
  ChevronLeft,
  ChevronRight,
  Images,
  ArrowUp,
  Lock,
  Phone,
  Loader2,
  LayoutGrid,
  Square,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';

// Inline Instagram SVG icon (compatible with all lucide-react versions)
const Instagram = ({ className = 'w-4 h-4', ...props }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

// ============================================================================
// 1. EASY-TO-EDIT SHOP CONFIGURATION
//    Update these values with your mom's brand name and contact info before
//    deploying to Vercel or Netlify.
// ============================================================================
export const SHOP_CONFIG = {
  brandName: "Little Yarn Tales",
  tagline: 'Handmade with love, stitched to order',
  instagramHandle: 'littleyarn_tales',
};

// ============================================================================
// 2. PASTEL BOUTIQUE DESIGN TOKENS (Locked Theme)
// ============================================================================
export const PALETTE = {
  bgMain: '#FFF5F7',        // Blush Cream
  bgSurface: '#FAF0EB',     // Soft Warm Linen
  bgCard: '#FFFFFF',
  lavender: '#F3E8F5',      // Soft Lavender highlight
  lavenderDeep: '#B392C4',  // Deeper Lavender accent
  roseClay: '#D98A9C',      // Primary accent
  berryRose: '#B86377',     // Deeper Berry Rose for buttons/active states
  buttercream: '#F4D58D',   // Warm pastel accent for yarn balls
  textPrimary: '#5C4742',   // Warm Cocoa
  textMuted: '#8C746E',     // Muted Cocoa
  border: '#F2DFE4',        // Soft pastel border
  headingFont: "'Quicksand', system-ui, sans-serif",
  bodyFont: "'Nunito', system-ui, sans-serif",
};

export const CATEGORIES = [
  'Featured',
  'All',
  'Bags & Pouches',
  'Gifts & Plushies',
  'Home Decor',
  'Wearables',
];

// ============================================================================
// 3. CATALOG ITEMS (Matches catalog.json Structure)
//    To add a new item:
//    1. Drop the edited .webp/.jpg image into /public/images/
//    2. Paste a new object into this array.
//       Use `image: '/images/...'` for a single photo, or
//       `images: ['/images/angle1.webp', '/images/angle2.webp']` for multiple.
// ============================================================================
function getItemImages(item) {
  if (Array.isArray(item?.images) && item.images.length > 0) {
    return item.images;
  }
  return item?.image ? [item.image] : [];
}

function formatPrice(price) {
  if (price === null || price === undefined || price === '') return null;
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `₹${num.toLocaleString('en-IN')}`;
}

function normalizeCatalogItem(row) {
  return {
    ...row,
    images: getItemImages(row),
    leadTime: row.leadTime ?? row.lead_time ?? '3–5 days',
    colors: Array.isArray(row.colors) ? row.colors : [],
    price: row.price ?? null,
    customizable: row.customizable ?? true,
    featured: row.featured ?? false,
  };
}

const CAROUSEL_SLIDE_VARIANTS = {
  enter: (direction) => ({
    x: direction >= 0 ? '100%' : '-100%',
    opacity: 0.4,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction) => ({
    x: direction >= 0 ? '-100%' : '100%',
    opacity: 0.4,
  }),
};

const CATALOG_ITEMS = [
  {
    id: 'earphone-holder-bag-buddy',
    title: 'Earphone Holder Bag Buddy',
    category: 'Bags & Pouches',
    image: '/images/earphone-holder-bag-buddy.webp',
    description:
      'An adorable hand-crocheted cat pouch designed to hug your purse or backpack strap while keeping your earphones or AirPods snug and easy to reach. Made to order with soft cotton-blend yarn and charming embroidered details.',
    colors: [
      { name: 'Cream', hex: '#F5EFE0' },
      { name: 'Cocoa Brown', hex: '#6B4226' },
      { name: 'Berry Red', hex: '#C94C4C' },
    ],
    customizable: true,
    leadTime: '3–5 days',
    featured: true,
  },
  {
    id: 'cute-sun-keychain',
    title: 'Cute Sun Keychain',
    category: 'Gifts & Plushies',
    images: [
      '/images/cute-sun-keychain.webp',
      '/images/cute-sun-keychain-2.webp',
    ],
    description:
      'A cheerful little pocket-sized sun with scalloped tangerine rays and a hand-stitched smile. Lightweight and sturdy on a silver keyring—perfect for brightening up keys, totes, or backpacks.',
    colors: [
      { name: 'Sunshine Yellow', hex: '#F5D033' },
      { name: 'Tangerine Orange', hex: '#FF7A1A' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: true,
  },
  {
    id: 'lavender',
    title: 'Handcrafted Lavender Bouquet',
    category: 'Home Decor',
    image: '/images/lavender.jpg',
    description:
      'A charming bundle of hand-crocheted lavender stems wrapped with rustic twine. Brings everlasting pastel beauty and a soothing handmade touch to any room without needing water or sunlight.',
    colors: [
      { name: 'Lavender Purple', hex: '#CDB8DF' },
      { name: 'Sage Green', hex: '#8FB093' },
      { name: 'Natural Twine', hex: '#D8B99C' },
    ],
    customizable: true,
    leadTime: '3–5 days',
    featured: true,
  },
  {
    id: 'sunflower',
    title: 'Sunny Crochet Sunflower',
    category: 'Home Decor',
    image: '/images/sunflower.jpg',
    description:
      'A vibrant and cheerful potted crochet sunflower with rich golden petals, textured dark brown center, and sturdy leaves. A lovely everlasting bloom to brighten up your desk, kitchen, or windowsill.',
    colors: [
      { name: 'Sunshine Yellow', hex: '#F5D033' },
      { name: 'Chocolate Brown', hex: '#5C3A21' },
      { name: 'Leaf Green', hex: '#719476' },
    ],
    customizable: true,
    leadTime: '3–5 days',
    featured: true,
  },
  {
    id: 'citrus-slice-keychain',
    title: 'Citrus Slice Keychain',
    category: 'Gifts & Plushies',
    image: '/images/citrus-slice-keychain.webp',
    description:
      'A cheerful hand-crocheted citrus slice keychain featuring juicy segment detailing and crisp white border stitching. Available in zesty orange or sunny lemon on a sturdy silver keyring to brighten up your keys, tote, or backpack.',
    colors: [
      { name: 'Tangerine Orange', hex: '#FF8C1A' },
      { name: 'Lemon Yellow', hex: '#F2D63D' },
      { name: 'Crisp White', hex: '#FAF8F5' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'puff-berry-keychain',
    title: 'Puff Berry Keychain',
    category: 'Gifts & Plushies',
    image: '/images/puff-berry-keychain.webp',
    description:
      'A pair of textured puff-stitch berry keychains framed with ruffled forest-green leaf edges and sweet curly stems. Lightweight and charming on a silver keyring, available in soft blush pink or rich berry red.',
    colors: [
      { name: 'Blush Pink', hex: '#FAD2D8' },
      { name: 'Crimson Red', hex: '#A61420' },
      { name: 'Forest Green', hex: '#355326' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'puffy-heart-bag-charm',
    title: 'Puffy Heart Bag Charm',
    category: 'Gifts & Plushies',
    image: '/images/puffy-heart-bag-charm.webp',
    description:
      'A plump, softly stuffed amigurumi crochet heart finished with a sturdy matching yarn loop for hanging. Sweet as a bag charm, gift topper, or cozy keepsake in your choice of pastel pink or classic crimson red.',
    colors: [
      { name: 'Pastel Pink', hex: '#FAD2D8' },
      { name: 'Crimson Red', hex: '#A61420' },
    ],
    customizable: true,
    leadTime: '1–2 days',
    featured: false,
  },
  {
    id: 'hanging-bellflower-planter',
    title: 'Hanging Bellflower Planter',
    category: 'Home Decor',
    image: '/images/hanging-bellflower-planter.webp',
    description:
      'A charming miniature crochet hanging planter overflowing with cascading golden-yellow bellflowers and leafy green vines. Crafted with a crisp white basket and sturdy hanging loops—ideal for brightening a windowsill, desk corner, or car mirror.',
    colors: [
      { name: 'Marigold Yellow', hex: '#F7B128' },
      { name: 'Leaf Green', hex: '#228B22' },
      { name: 'Crisp White', hex: '#FAF8F5' },
    ],
    customizable: true,
    leadTime: '4–6 days',
    featured: false,
  },
  {
    id: 'cobalt-bear-bag-buddy',
    title: 'Cobalt Bear Bag Buddy',
    category: 'Gifts & Plushies',
    image: '/images/cobalt-bear-bag-buddy.webp',
    description:
      'A playful cobalt-blue crochet bear plushie designed to hug your purse or backpack strap with its snug arms. Detailed with fluffy cream ears and paws, a stitched smile, and expressive googly eyes for an instant dose of charm.',
    colors: [
      { name: 'Cobalt Blue', hex: '#154BB5' },
      { name: 'Cream White', hex: '#F5EFE0' },
      { name: 'Charcoal Black', hex: '#1F1F1F' },
    ],
    customizable: true,
    leadTime: '3–5 days',
    featured: false,
  },
  {
    id: 'curly-blue-monster-bag-buddy',
    title: 'Curly Blue Monster Bag Buddy',
    category: 'Gifts & Plushies',
    image: '/images/curly-blue-monster-bag-buddy.webp',
    description:
      'A quirky denim-blue crochet monster with a coiled neck that wraps securely around any handbag or backpack strap. Finished with popped white eyes, a chestnut-brown nose, and tiny white claws for a fun conversation starter.',
    colors: [
      { name: 'Denim Blue', hex: '#32588E' },
      { name: 'Chestnut Brown', hex: '#6E4516' },
      { name: 'Cloud White', hex: '#F5F5F5' },
    ],
    customizable: true,
    leadTime: '3–5 days',
    featured: false,
  },
  {
    id: 'teal-ruffle-lip-balm-holder',
    title: 'Teal Ruffle Lip Balm Holder',
    category: 'Bags & Pouches',
    image: '/images/teal-ruffle-lip-balm-holder.webp',
    description:
      'A snug deep-teal crochet lip balm pouch topped with a whimsical ruffled cap and frosty white trim. Clips right onto your handbag or keyring so your favorite lip balm is always within easy reach.',
    colors: [
      { name: 'Deep Teal', hex: '#0B4F5C' },
      { name: 'Frost White', hex: '#F5F7F8' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'classic-red-crochet-rose',
    title: 'Classic Red Crochet Rose',
    category: 'Home Decor',
    image: '/images/classic-red-crochet-rose.webp',
    description:
      'An everlasting hand-crocheted crimson rose sculpted with layered petals, delicate sepals, and a finely veined green leaf. A romantic zero-maintenance bloom perfect for gifting, bedside vases, or study desks.',
    colors: [
      { name: 'Crimson Red', hex: '#B80F1E' },
      { name: 'Leaf Green', hex: '#2B8A2E' },
    ],
    customizable: true,
    leadTime: '3–4 days',
    featured: false,
  },
  {
    id: 'blush-pink-crochet-tulip',
    title: 'Blush Pink Crochet Tulip',
    category: 'Home Decor',
    image: '/images/blush-pink-crochet-tulip.webp',
    description:
      'A delicate pastel blush-pink crochet tulip paired with a tall, slender leaf along a neatly wrapped green stem. Brings soft springtime warmth to any vase or makes a sweet handmade keepsake gift.',
    colors: [
      { name: 'Blush Pink', hex: '#F7C5C8' },
      { name: 'Leaf Green', hex: '#228B22' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'bumblebee-blooms-bouquet',
    title: 'Bumblebee & Blooms Bouquet',
    category: 'Home Decor',
    image: '/images/bumblebee-blooms-bouquet.webp',
    description:
      'A joyful hand-crocheted bouquet bringing together a blush tulip, lavender sprig, sunny sunflower, and crimson rose topped with a smiling bumblebee. Carefully stitched to last forever as a vibrant centerpiece or celebratory gift.',
    colors: [
      { name: 'Sunshine Yellow', hex: '#F7B818' },
      { name: 'Blush Pink', hex: '#F3BFC2' },
      { name: 'Lavender Purple', hex: '#BA8EC4' },
      { name: 'Crimson Red', hex: '#B80F1E' },
      { name: 'Leaf Green', hex: '#228B22' },
    ],
    customizable: true,
    leadTime: '5–7 days',
    featured: false,
  },
  {
    id: 'starry-crescent-moon-keychain',
    title: 'Starry Crescent Moon Keychain',
    category: 'Gifts & Plushies',
    image: '/images/starry-crescent-moon-keychain.webp',
    description:
      'A dreamy midnight-navy crochet crescent moon keychain dotted with hand-embroidered white star stitches. Lightweight and durable on a silver keyring—a sweet celestial touch for keys, pouches, or backpacks.',
    colors: [
      { name: 'Midnight Navy', hex: '#2B3E63' },
      { name: 'Star White', hex: '#F5F7FA' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'blossom-strawberry-keychain',
    title: 'Blossom Strawberry Keychain',
    category: 'Gifts & Plushies',
    image: '/images/blossom-strawberry-keychain.webp',
    description:
      'A juicy berry-red crochet strawberry keychain topped with leafy green sepals and a dainty white-and-yellow blossom. Attached to a sturdy silver keyring for adding cottagecore sweetness to keys or everyday bags.',
    colors: [
      { name: 'Berry Red', hex: '#B80F1E' },
      { name: 'Leaf Green', hex: '#2B8A2E' },
      { name: 'Blossom White', hex: '#FAF8F5' },
      { name: 'Butter Yellow', hex: '#F5D033' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
  {
    id: 'blossom-puff-crochet-bracelet',
    title: 'Blossom Puff Crochet Bracelet',
    category: 'Wearables',
    image: '/images/blossom-puff-crochet-bracelet.webp',
    description:
      'A whimsical floral crochet bracelet woven with clusters of fluffy peach-blush puff blossoms along a vibrant green vine. Tied gently around the wrist or styled as a dainty hair wrap for an effortless handmade accent.',
    colors: [
      { name: 'Peach Blush', hex: '#F7C5BA' },
      { name: 'Emerald Green', hex: '#1D7D1E' },
    ],
    customizable: true,
    leadTime: '2–3 days',
    featured: false,
  },
];

// ============================================================================
// 4. BESPOKE PASTEL BOUTIQUE SVG FALLBACK ARTWORK
//    Gracefully renders when /public/images/... is not yet present so the
//    catalog looks boutique-ready immediately.
// ============================================================================
function CrochetFallbackArt({ id }) {
  switch (id) {
    case 'lavender':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#F6EEF8" />
          <path d="M120 250 L120 100" stroke="#8FB093" strokeWidth="6" strokeLinecap="round" />
          {[110, 130, 150, 170, 190].map((y, i) => (
            <g key={i} transform={`translate(120, ${y})`}>
              <ellipse cx="-12" cy="0" rx="8" ry="12" transform="rotate(-30)" fill="#CDB8DF" />
              <ellipse cx="12" cy="0" rx="8" ry="12" transform="rotate(30)" fill="#CDB8DF" />
              <ellipse cx="0" cy="-10" rx="8" ry="12" fill="#B392C4" />
            </g>
          ))}
          <path d="M100 210 Q120 230 140 210 Q120 240 100 210 Z" fill="#D8B99C" />
        </svg>
      );

    case 'sunflower':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#FFFBF0" />
          {/* Pot */}
          <path d="M84 180 L156 180 L146 250 L94 250 Z" fill="#D8B99C" stroke="#B8906B" strokeWidth="3" />
          <rect x="76" y="170" width="88" height="14" rx="7" fill="#E6C5A0" stroke="#B8906B" strokeWidth="2.5" />
          {/* Flower Center & Petals */}
          <g transform="translate(120, 115)">
            {Array.from({ length: 12 }).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-42"
                rx="11"
                ry="22"
                transform={`rotate(${(i * 360) / 12})`}
                fill="#F5D033"
                stroke="#E2BA1E"
                strokeWidth="2"
              />
            ))}
            <circle cx="0" cy="0" r="32" fill="#5C3A21" stroke="#3D2412" strokeWidth="2.5" />
          </g>
        </svg>
      );
    case 'earphone-holder-bag-buddy':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          {/* Soft pastel studio backdrop */}
          <defs>
            <linearGradient id="bgBuddy" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF5F7" />
              <stop offset="100%" stopColor="#F6E9EE" />
            </linearGradient>
          </defs>
          <rect width="240" height="300" fill="url(#bgBuddy)" />

          {/* Lavender purse strap & bag corner */}
          <path d="M148 0 L176 185 L196 185 L168 0 Z" fill="#A68BA8" />
          <path d="M153 0 L180 185" stroke="#C5AFC7" strokeWidth="2" strokeDasharray="4 4" />
          <path d="M0 195 Q115 182 220 192 L205 300 L0 300 Z" fill="#9E82A0" />
          <path d="M0 205 Q115 192 215 202" stroke="#BDA6BF" strokeWidth="2" fill="none" />

          {/* Cream Crochet Cat Body */}
          <rect x="64" y="128" width="96" height="86" rx="28" fill="#F8F2E4" stroke="#E2D5BE" strokeWidth="2.5" />
          {/* Little crochet legs */}
          <ellipse cx="92" cy="212" rx="16" ry="12" fill="#F8F2E4" stroke="#E2D5BE" strokeWidth="2.2" />
          <ellipse cx="140" cy="204" rx="16" ry="11" fill="#F8F2E4" stroke="#E2D5BE" strokeWidth="2.2" />

          {/* Cat Head */}
          <ellipse cx="106" cy="108" rx="46" ry="38" fill="#FAF5E8" stroke="#E2D5BE" strokeWidth="2.5" />
          {/* Left Cream Ear */}
          <ellipse cx="70" cy="80" rx="14" ry="15" transform="rotate(-18 70 80)" fill="#FAF5E8" stroke="#E2D5BE" strokeWidth="2.2" />
          {/* Right Cocoa Brown Ear */}
          <ellipse cx="136" cy="74" rx="16" ry="13" transform="rotate(14 136 74)" fill="#6B4226" stroke="#53311A" strokeWidth="2" />

          {/* Forehead Stripes */}
          <path d="M98 76 L101 86 M112 75 L113 85" stroke="#7A4F30" strokeWidth="2.4" strokeLinecap="round" />

          {/* Cute Googly Eyes */}
          <circle cx="92" cy="104" r="7" fill="#FFFFFF" stroke="#D1C7B7" strokeWidth="1.4" />
          <circle cx="93" cy="105" r="3.5" fill="#2A2321" />
          <circle cx="123" cy="101" r="7" fill="#FFFFFF" stroke="#D1C7B7" strokeWidth="1.4" />
          <circle cx="124" cy="102" r="3.5" fill="#2A2321" />

          {/* Red Nose & Whiskers */}
          <path d="M104 111 Q109 108 114 111 Q109 116 104 111 Z" fill="#C94C4C" />
          <path d="M109 114 L109 120" stroke="#7A4F30" strokeWidth="2" strokeLinecap="round" />
          <path d="M84 115 L97 116 M84 122 L97 120" stroke="#7A4F30" strokeWidth="2" strokeLinecap="round" />
          <path d="M121 114 L134 112 M122 119 L135 119" stroke="#7A4F30" strokeWidth="2" strokeLinecap="round" />

          {/* Wrapping Arms hugging the strap */}
          <rect x="78" y="132" width="112" height="22" rx="11" fill="#FAF5E8" stroke="#E2D5BE" strokeWidth="2.2" />
          {/* Cocoa Brown Paw */}
          <circle cx="150" cy="143" r="14" fill="#6B4226" stroke="#53311A" strokeWidth="2" />
          {/* Subtle crochet stitch lines */}
          <path d="M80 168 H148 M82 182 H148 M86 196 H144" stroke="#E6DAC4" strokeWidth="1.6" strokeDasharray="4 4" />
        </svg>
      );

    case 'cute-sun-keychain':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <defs>
            <linearGradient id="bgSun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF5F7" />
              <stop offset="100%" stopColor="#FAF0EB" />
            </linearGradient>
          </defs>
          <rect width="240" height="300" fill="url(#bgSun)" />

          {/* Silver Keyring & Chain */}
          <circle cx="120" cy="70" r="24" fill="none" stroke="#B7B2B5" strokeWidth="5" />
          <circle cx="120" cy="70" r="24" fill="none" stroke="#E2DEE0" strokeWidth="2" />
          <rect x="116" y="94" width="8" height="14" rx="4" fill="none" stroke="#9F9A9D" strokeWidth="3" />
          <rect x="116" y="106" width="8" height="14" rx="4" fill="none" stroke="#9F9A9D" strokeWidth="3" />

          {/* Scalloped Tangerine Orange Sun Rays */}
          <g transform="translate(120, 182)">
            {Array.from({ length: 14 }).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-58"
                rx="10"
                ry="16"
                transform={`rotate(${(i * 360) / 14})`}
                fill="#FF7A1A"
                stroke="#E8650A"
                strokeWidth="1.8"
              />
            ))}
            {/* Outer Orange Ring */}
            <circle cx="0" cy="0" r="54" fill="#FF852B" />
            {/* Sunshine Yellow Center */}
            <circle cx="0" cy="0" r="44" fill="#F5D033" stroke="#E2BA1E" strokeWidth="2" />
            {/* Crochet spiral texture */}
            <circle cx="0" cy="0" r="32" fill="none" stroke="#E5BE20" strokeWidth="1.6" strokeDasharray="4 4" />
            <circle cx="0" cy="0" r="20" fill="none" stroke="#E5BE20" strokeWidth="1.6" strokeDasharray="3 4" />
            {/* Embroidered Eyes & Smile */}
            <circle cx="-15" cy="-4" r="4.5" fill="#2A221F" />
            <circle cx="15" cy="-4" r="4.5" fill="#2A221F" />
            <path d="M-11 12 Q0 22 12 11" fill="none" stroke="#2A221F" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'daisy-granny-square-tote':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#FAF0EB" />
          <path d="M84 115 C84 62, 156 62, 156 115" fill="none" stroke="#D98A9C" strokeWidth="9" strokeLinecap="round" />
          <rect x="52" y="112" width="136" height="128" rx="16" fill="#F7EFE4" stroke="#E0D2C1" strokeWidth="3" />
          {/* 4 Granny Squares */}
          {[
            { x: 86, y: 144 },
            { x: 154, y: 144 },
            { x: 86, y: 206 },
            { x: 154, y: 206 },
          ].map((sq, idx) => (
            <g key={idx} transform={`translate(${sq.x}, ${sq.y})`}>
              <rect x="-28" y="-26" width="56" height="52" rx="8" fill="#F9E5EC" stroke="#E5C0CE" strokeWidth="1.8" />
              <circle cx="0" cy="-10" r="6" fill="#FFFFFF" />
              <circle cx="0" cy="10" r="6" fill="#FFFFFF" />
              <circle cx="-10" cy="0" r="6" fill="#FFFFFF" />
              <circle cx="10" cy="0" r="6" fill="#FFFFFF" />
              <circle cx="0" cy="0" r="6" fill="#F3D27A" />
            </g>
          ))}
        </svg>
      );

    case 'cloud-coaster-set':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#F6EEF7" />
          {/* Back Lavender Coaster */}
          <g transform="translate(132, 132)">
            <circle cx="0" cy="0" r="56" fill="#E6D5EE" stroke="#CFAFD9" strokeWidth="3" strokeDasharray="8 5" />
            <circle cx="0" cy="0" r="42" fill="#EFE3F5" />
          </g>
          {/* Front Cloud White Coaster */}
          <g transform="translate(106, 178)">
            <circle cx="0" cy="0" r="58" fill="#FFFFFF" stroke="#E8C6D0" strokeWidth="3.5" strokeDasharray="9 5" />
            <circle cx="0" cy="0" r="42" fill="#FFF7F9" stroke="#F1D8E0" strokeWidth="2" />
            <circle cx="0" cy="0" r="24" fill="#FCEBF0" />
          </g>
        </svg>
      );

    case 'pastel-bow-hair-scrunchie':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#FFF2F5" />
          {/* Ruffled Scrunchie Ring */}
          <g transform="translate(120, 146)">
            {Array.from({ length: 12 }).map((_, i) => (
              <circle
                key={i}
                cx="0"
                cy="-44"
                r="20"
                transform={`rotate(${(i * 360) / 12})`}
                fill="#E8A4B4"
                stroke="#D48498"
                strokeWidth="2"
              />
            ))}
            <circle cx="0" cy="0" r="26" fill="#FFF2F5" />
            {/* Ribbon Bow */}
            <path d="M-4 46 L-36 32 L-30 62 Z" fill="#D98A9C" stroke="#B86377" strokeWidth="2" strokeLinejoin="round" />
            <path d="M4 46 L36 32 L30 62 Z" fill="#D98A9C" stroke="#B86377" strokeWidth="2" strokeLinejoin="round" />
            <path d="M-4 50 L-18 82 M4 50 L18 82" stroke="#D98A9C" strokeWidth="6" strokeLinecap="round" />
            <circle cx="0" cy="48" r="8" fill="#B86377" />
          </g>
        </svg>
      );

    case 'mini-strawberry-pouch':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#FAF0EB" />
          {/* Drawstring Ties */}
          <path d="M98 92 Q86 68 74 78 M142 92 Q154 68 166 78" fill="none" stroke="#8FB093" strokeWidth="4" strokeLinecap="round" />
          {/* Strawberry Body */}
          <path
            d="M72 110 C68 188, 98 228, 120 232 C142 228, 172 188, 168 110 Z"
            fill="#E57A93"
            stroke="#CC6079"
            strokeWidth="3"
          />
          {/* Leafy Crown */}
          <path d="M68 112 L90 128 L108 110 L120 130 L132 110 L150 128 L172 112 L156 96 L84 96 Z" fill="#8FB093" stroke="#719476" strokeWidth="2" strokeLinejoin="round" />
          {/* Stitched Cream Seeds */}
          {[
            [98, 148], [120, 152], [142, 148],
            [106, 178], [134, 178], [120, 204],
          ].map(([cx, cy], idx) => (
            <ellipse key={idx} cx={cx} cy={cy} rx="3" ry="5" fill="#FAF3E3" />
          ))}
        </svg>
      );

    case 'cozy-ribbed-cup-sleeve':
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#FFF5F7" />
          {/* Minimalist Cup Silhouette */}
          <path d="M76 74 L164 74 L150 238 L90 238 Z" fill="#FFFFFF" stroke="#E8D8DC" strokeWidth="2.5" />
          <rect x="70" y="64" width="100" height="14" rx="7" fill="#F4E8EC" stroke="#E2CDD4" strokeWidth="2" />
          {/* Ribbed Crochet Sleeve */}
          <path d="M80 124 L160 124 L154 196 L86 196 Z" fill="#D8B99C" stroke="#C29F80" strokeWidth="2.5" />
          {[96, 112, 128, 144].map((x) => (
            <line key={x} x1={x} y1="128" x2={x - (x > 120 ? 2 : -2)} y2="192" stroke="#C29F80" strokeWidth="2" strokeDasharray="5 4" />
          ))}
          {/* Wooden Button */}
          <circle cx="120" cy="160" r="10" fill="#9A7254" stroke="#7C583E" strokeWidth="2" />
          <circle cx="117" cy="158" r="1.5" fill="#F5EFE0" />
          <circle cx="123" cy="162" r="1.5" fill="#F5EFE0" />
        </svg>
      );

    case 'lavender-pocket-bunny':
    default:
      return (
        <svg viewBox="0 0 240 300" className="w-full h-full">
          <rect width="240" height="300" fill="#F6EEF8" />
          {/* Floppy Ears */}
          <ellipse cx="94" cy="96" rx="16" ry="38" transform="rotate(-14 94 96)" fill="#D6C2E6" stroke="#BEA4D4" strokeWidth="2.5" />
          <ellipse cx="146" cy="96" rx="16" ry="38" transform="rotate(14 146 96)" fill="#D6C2E6" stroke="#BEA4D4" strokeWidth="2.5" />
          {/* Body */}
          <ellipse cx="120" cy="204" rx="40" ry="36" fill="#D6C2E6" stroke="#BEA4D4" strokeWidth="2.5" />
          <circle cx="120" cy="206" r="20" fill="#F5EFE0" fillOpacity="0.7" />
          {/* Head */}
          <circle cx="120" cy="146" r="42" fill="#DFCEF0" stroke="#BEA4D4" strokeWidth="2.5" />
          {/* Sleepy Eyes & Rosy Cheeks */}
          <path d="M98 144 Q105 151 112 144" fill="none" stroke="#5C4742" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M128 144 Q135 151 142 144" fill="none" stroke="#5C4742" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="94" cy="154" rx="7" ry="4" fill="#F2A4B7" fillOpacity="0.65" />
          <ellipse cx="146" cy="154" rx="7" ry="4" fill="#F2A4B7" fillOpacity="0.65" />
          <path d="M117 154 L123 154 L120 158 Z" fill="#D98A9C" />
        </svg>
      );
  }
}

// ============================================================================
// 5. ITEM IMAGE WITH GRACEFUL FALLBACK COMPONENT
// ============================================================================
function CatalogImage({ item, src, alt, className = '', uncropped = false, draggable }) {
  const resolvedSrc = src ?? getItemImages(item)[0];
  const [failedSrc, setFailedSrc] = useState(null);
  const imgFailed = failedSrc === resolvedSrc;

  if (imgFailed || !resolvedSrc) {
    return (
      <div className={`${uncropped ? 'w-full aspect-[4/5]' : 'w-full h-full'} ${className}`}>
        <CrochetFallbackArt id={item.id} />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt ?? `${item.title} — handmade crochet ${item.category} by ${SHOP_CONFIG.brandName}`}
      loading="lazy"
      draggable={draggable}
      onError={() => setFailedSrc(resolvedSrc)}
      className={uncropped ? `w-full h-auto block ${className}` : `w-full h-full object-cover ${className}`}
    />
  );
}

// ============================================================================
// 6. CUTE ILLUSTRATED PASTEL YARN BALL SVG
// ============================================================================
function CuteYarnBallSVG({ color, highlight = '#FFFFFF', size = 84, showFace = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className="drop-shadow-sm select-none"
    >
      <circle cx="50" cy="50" r="42" fill={color} />
      <circle cx="38" cy="34" r="22" fill={highlight} fillOpacity="0.18" />
      <path d="M16 32 C34 22, 66 24, 84 40" stroke={highlight} strokeOpacity="0.48" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M11 50 C30 38, 68 42, 89 58" stroke={highlight} strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 70 C38 58, 68 62, 82 74" stroke={highlight} strokeOpacity="0.34" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M30 14 C24 38, 32 68, 46 89" stroke="#5C4742" strokeOpacity="0.12" strokeWidth="3" strokeLinecap="round" />
      <path d="M52 10 C42 36, 48 68, 64 88" stroke="#5C4742" strokeOpacity="0.1" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M72 16 C64 38, 68 62, 78 80" stroke={highlight} strokeOpacity="0.32" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="50" cy="50" r="42" stroke="#5C4742" strokeOpacity="0.08" strokeWidth="2" />

      {showFace && (
        <g>
          <circle cx="39" cy="50" r="2.6" fill="#5C4742" />
          <circle cx="61" cy="50" r="2.6" fill="#5C4742" />
          <circle cx="38.2" cy="49" r="0.9" fill="#FFFFFF" />
          <circle cx="60.2" cy="49" r="0.9" fill="#FFFFFF" />
          <ellipse cx="33" cy="54.5" rx="4" ry="2.2" fill="#FF9AA2" fillOpacity="0.6" />
          <ellipse cx="67" cy="54.5" rx="4" ry="2.2" fill="#FF9AA2" fillOpacity="0.6" />
          <path d="M46 53.5 Q50 57.5 54 53.5" stroke="#5C4742" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}
    </svg>
  );
}

// ============================================================================
// 6B. BOUNCING YARN TRIO SPLASH PRELOADER
// ============================================================================
const SPLASH_YARN_BALLS = [
  { id: 'rose', color: PALETTE.roseClay, delay: 0 },
  { id: 'lavender', color: PALETTE.lavenderDeep, delay: 0.16 },
  { id: 'buttercream', color: PALETTE.buttercream, delay: 0.32 },
];

function SplashLoader() {
  return (
    <motion.div
      key="splash-loader"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: PALETTE.bgMain, fontFamily: PALETTE.bodyFont }}
      aria-label="Loading storefront"
    >
      {/* Subtle dashed pastel rounded frame */}
      <div
        className="pointer-events-none absolute inset-4 sm:inset-7 rounded-[2rem] border-2 border-dashed"
        style={{ borderColor: PALETTE.border }}
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        <span
          className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em]"
          style={{ color: PALETTE.roseClay }}
        >
          Handmade with Love
        </span>
        <p
          className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight"
          style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
        >
          {SHOP_CONFIG.brandName}
        </p>

        {/* Bouncing Yarn Trio + Rippling Pastel Thread */}
        <div className="relative flex items-center justify-center w-[200px] h-[72px] my-6">
          <svg
            viewBox="0 0 200 72"
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
            fill="none"
          >
            <motion.path
              d="M 22 36 Q 60 14, 100 36 T 178 36"
              animate={{
                d: [
                  'M 22 36 Q 60 14, 100 36 T 178 36',
                  'M 22 36 Q 60 54, 100 36 T 178 36',
                  'M 22 36 Q 60 14, 100 36 T 178 36',
                ],
              }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              stroke={PALETTE.roseClay}
              strokeOpacity="0.38"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>

          <div className="relative z-10 flex items-end gap-3.5">
            {SPLASH_YARN_BALLS.map((ball) => (
              <motion.div
                key={ball.id}
                animate={{
                  y: [0, -18, 0],
                  scaleX: [1, 0.92, 1.08, 1],
                  scaleY: [1, 1.08, 0.9, 1],
                }}
                transition={{
                  duration: 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: ball.delay,
                }}
                style={{ transformOrigin: 'bottom center' }}
              >
                <CuteYarnBallSVG color={ball.color} size={42} showFace={true} />
              </motion.div>
            ))}
          </div>
        </div>

        <p
          className="text-sm font-semibold tracking-wide"
          style={{ color: PALETTE.textMuted }}
        >
          Warming up the yarn basket...
        </p>
      </div>
    </motion.div>
  );
}

// ============================================================================
// 7. SCROLL-DRIVEN UNWINDING YARN BALLS BACKGROUND LAYER
// ============================================================================
function BackgroundUnwindingYarn({ scrollYProgress }) {
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 24,
    restDelta: 0.001,
  });

  // Main plied yarn strand unwinds smoothly from top-right to bottom
  const mainPathLength = useTransform(smoothProgress, [0, 1], [0.06, 1]);
  const primaryRotate = useTransform(smoothProgress, [0, 1], [0, 720]);
  const primaryScale = useTransform(smoothProgress, [0, 1], [1, 0.78]);

  // Secondary pastel yarn balls spin & unwind curly tails in their scroll zones
  const accent1Rotate = useTransform(smoothProgress, [0, 1], [0, -540]);
  const accent1Tail = useTransform(smoothProgress, [0.12, 0.52], [0.08, 1]);

  const accent2Rotate = useTransform(smoothProgress, [0, 1], [0, 540]);
  const accent2Tail = useTransform(smoothProgress, [0.4, 0.84], [0.08, 1]);

  const accent3Rotate = useTransform(smoothProgress, [0, 1], [0, -360]);
  const accent3Tail = useTransform(smoothProgress, [0.65, 1], [0.08, 1]);

  const mainYarnPath =
    'M 1085 100 C 1155 250, 925 335, 1020 465 C 1100 570, 960 635, 880 575 C 810 520, 920 425, 1010 515 C 1120 625, 1140 815, 940 935 C 700 1075, 220 975, 130 1175 C 60 1325, 240 1435, 180 1555 C 120 1675, 290 1755, 460 1725 C 720 1680, 1060 1735, 1040 1915 C 1025 2035, 820 2115, 620 2145';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
      {/* Full-page Unwinding Plied Yarn Trail */}
      <svg viewBox="0 0 1200 2200" preserveAspectRatio="none" className="w-full h-full opacity-40 sm:opacity-50">
        <motion.path
          d={mainYarnPath}
          fill="none"
          stroke={PALETTE.roseClay}
          strokeWidth="5"
          strokeLinecap="round"
          style={{ pathLength: mainPathLength }}
        />
        <motion.path
          d={mainYarnPath}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.7"
          strokeWidth="2.2"
          strokeDasharray="5 11"
          strokeLinecap="round"
          style={{ pathLength: mainPathLength }}
        />
      </svg>

      {/* Primary Unwinding Smiling Yarn Ball (Top-Right) */}
      <motion.div
        style={{ rotate: primaryRotate, scale: primaryScale }}
        className="absolute top-8 right-2 sm:top-10 sm:right-8 lg:right-12 opacity-90"
      >
        <CuteYarnBallSVG color={PALETTE.roseClay} size={86} showFace={true} />
      </motion.div>

      {/* Secondary Lavender Yarn Ball (Left Margin, Mid-Catalog) */}
      <div className="absolute top-[36%] -left-5 sm:left-3 lg:left-8 flex items-start opacity-80">
        <motion.div style={{ rotate: accent1Rotate }}>
          <CuteYarnBallSVG color={PALETTE.lavenderDeep} size={68} showFace={false} />
        </motion.div>
        <svg viewBox="0 0 120 180" className="w-24 h-36 -ml-4 mt-6 overflow-visible">
          <motion.path
            d="M 10 15 C 65 25, 95 65, 55 95 C 25 118, 70 145, 105 168"
            fill="none"
            stroke={PALETTE.lavenderDeep}
            strokeWidth="3.5"
            strokeLinecap="round"
            style={{ pathLength: accent1Tail }}
          />
          <motion.path
            d="M 10 15 C 65 25, 95 65, 55 95 C 25 118, 70 145, 105 168"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="1.5"
            strokeDasharray="4 8"
            strokeLinecap="round"
            style={{ pathLength: accent1Tail }}
          />
        </svg>
      </div>

      {/* Secondary Buttercream Yarn Ball (Right Margin, Lower-Mid) */}
      <div className="absolute top-[66%] -right-4 sm:right-4 lg:right-10 flex items-start flex-row-reverse opacity-85">
        <motion.div style={{ rotate: accent2Rotate }}>
          <CuteYarnBallSVG color={PALETTE.buttercream} size={74} showFace={true} />
        </motion.div>
        <svg viewBox="0 0 120 180" className="w-24 h-36 -mr-4 mt-6 overflow-visible">
          <motion.path
            d="M 110 15 C 55 30, 25 75, 65 105 C 95 128, 45 150, 15 170"
            fill="none"
            stroke="#E3BC62"
            strokeWidth="3.5"
            strokeLinecap="round"
            style={{ pathLength: accent2Tail }}
          />
          <motion.path
            d="M 110 15 C 55 30, 25 75, 65 105 C 95 128, 45 150, 15 170"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="1.5"
            strokeDasharray="4 8"
            strokeLinecap="round"
            style={{ pathLength: accent2Tail }}
          />
        </svg>
      </div>

      {/* Secondary Rose Clay Yarn Ball (Left Margin, Near Footer) */}
      <div className="hidden sm:flex absolute bottom-20 left-6 lg:left-14 items-center opacity-75">
        <motion.div style={{ rotate: accent3Rotate }}>
          <CuteYarnBallSVG color={PALETTE.roseClay} size={58} showFace={false} />
        </motion.div>
        <svg viewBox="0 0 140 80" className="w-28 h-16 -ml-3 overflow-visible">
          <motion.path
            d="M 8 40 C 42 12, 72 68, 108 36 C 122 24, 132 30, 136 42"
            fill="none"
            stroke={PALETTE.roseClay}
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: accent3Tail }}
          />
        </svg>
      </div>
    </div>
  );
}

// ============================================================================
// 8. FLOATING INTERACTIVE MINI YARN-BALL SCROLL COMPANION (Bottom-Right)
// ============================================================================
function FloatingYarnCompanion({ scrollYProgress }) {
  const [burstKey, setBurstKey] = useState(0);
  const [showTopHint, setShowTopHint] = useState(false);

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 22,
  });
  const ballRotate = useTransform(smoothProgress, [0, 1], [0, 720]);

  useEffect(() => {
    return scrollYProgress.on('change', (latest) => {
      setShowTopHint(latest > 0.2);
    });
  }, [scrollYProgress]);

  const handleClick = () => {
    setBurstKey((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const burstParticles = [
    { x: -22, y: -26, delay: 0 },
    { x: 20, y: -28, delay: 0.03 },
    { x: 0, y: -34, delay: 0.05 },
    { x: -28, y: -6, delay: 0.02 },
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <motion.button
        type="button"
        onClick={handleClick}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.85 }}
        transition={{ type: 'spring', stiffness: 450, damping: 18 }}
        title={showTopHint ? 'Wind back to top!' : 'Cute yarn companion'}
        aria-label="Scroll back to top"
        className="relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg backdrop-blur-md"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          border: `1.5px solid ${PALETTE.border}`,
        }}
      >
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 60 60">
          <circle cx="30" cy="30" r="26" fill="none" stroke={PALETTE.border} strokeWidth="2.5" />
          <motion.circle
            cx="30"
            cy="30"
            r="26"
            fill="none"
            stroke={PALETTE.roseClay}
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: smoothProgress }}
          />
        </svg>

        <motion.div style={{ rotate: ballRotate }} className="relative z-10">
          <CuteYarnBallSVG color={PALETTE.roseClay} size={36} showFace={true} />
        </motion.div>

        {showTopHint && (
          <span
            className="absolute -top-1.5 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-sm"
            style={{ backgroundColor: PALETTE.berryRose }}
          >
            <ArrowUp className="w-3 h-3" />
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {burstKey > 0 && (
          <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {burstParticles.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 1, scale: 0.4, x: 0, y: 0 }}
                animate={{ opacity: 0, scale: 1.1, x: p.x, y: p.y }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, delay: p.delay, ease: 'easeOut' }}
                className="absolute"
                style={{ color: PALETTE.roseClay }}
              >
                {idx % 2 === 0 ? (
                  <Heart className="w-3 h-3" fill={PALETTE.roseClay} />
                ) : (
                  <Sparkles className="w-3 h-3 text-amber-400" />
                )}
              </motion.span>
            ))}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// 9. BOUNCY FAVORITE HEART BUTTON WITH SPARKLE/HEART BURST
// ============================================================================
function FavoriteHeartButton({ isFav, onToggle }) {
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = (e) => {
    e.stopPropagation();
    if (!isFav) setBurstKey((prev) => prev + 1);
    onToggle();
  };

  const particles = [
    { x: -18, y: -20, rotate: -25, delay: 0 },
    { x: 18, y: -22, rotate: 25, delay: 0.03 },
    { x: 0, y: -28, rotate: 0, delay: 0.05 },
    { x: -24, y: -4, rotate: -40, delay: 0.02 },
    { x: 24, y: -4, rotate: 40, delay: 0.04 },
  ];

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={handleClick}
        whileHover={{ scale: 1.12 }}
        whileTap={{ scale: 0.8 }}
        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
        aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
        className="w-9 h-9 rounded-full flex items-center justify-center shadow-sm backdrop-blur-md transition-colors"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          color: isFav ? '#E25574' : PALETTE.textMuted,
        }}
      >
        <motion.div
          animate={isFav ? { scale: [1, 1.38, 0.92, 1.08, 1] } : { scale: 1 }}
          transition={{ duration: 0.45 }}
        >
          <Heart className="w-4 h-4" fill={isFav ? '#E25574' : 'none'} />
        </motion.div>
      </motion.button>

      <AnimatePresence>
        {burstKey > 0 && isFav && (
          <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {particles.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 1, scale: 0.3, x: 0, y: 0 }}
                animate={{ opacity: 0, scale: 1, x: p.x, y: p.y, rotate: p.rotate }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, delay: p.delay, ease: 'easeOut' }}
                className="absolute text-[#E25574]"
              >
                {idx % 2 === 0 ? (
                  <Heart className="w-2.5 h-2.5" fill="#E25574" />
                ) : (
                  <Sparkles className="w-2.5 h-2.5 text-amber-400" />
                )}
              </motion.span>
            ))}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// 10. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [catalogItems, setCatalogItems] = useState(CATALOG_ITEMS);
  const [categories, setCategories] = useState(CATEGORIES);
  const [activeCategory, setActiveCategory] = useState('Featured');
  const [mobileGridCols, setMobileGridCols] = useState(1);
  const [favorites, setFavorites] = useState({});
  const [selectedItem, setSelectedItem] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [customColorNote, setCustomColorNote] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedImages = selectedItem ? getItemImages(selectedItem) : [];
  const hasMultipleImages = selectedImages.length > 1;

  const goToNextImage = () => {
    if (selectedImages.length <= 1) return;
    setSlideDirection(1);
    setActiveImageIndex((prev) => (prev + 1) % selectedImages.length);
  };

  const goToPrevImage = () => {
    if (selectedImages.length <= 1) return;
    setSlideDirection(-1);
    setActiveImageIndex((prev) => (prev - 1 + selectedImages.length) % selectedImages.length);
  };

  const goToImage = (idx) => {
    if (idx === activeImageIndex || idx < 0 || idx >= selectedImages.length) return;
    setSlideDirection(idx > activeImageIndex ? 1 : -1);
    setActiveImageIndex(idx);
  };

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  // Load Pacifico, Quicksand & Nunito Google Fonts
  useEffect(() => {
    const link = document.createElement('link');
    link.href =
      'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&family=Pacifico&family=Quicksand:wght@500;600;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  // Sync browser tab title bar & Pastel Boutique yarn-ball favicon
  useEffect(() => {
    document.title = `Little Yarn Tales by Alka — ${SHOP_CONFIG.tagline}`;

    const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="28" fill="#FFF5F7"/><circle cx="50" cy="50" r="38" fill="#D98A9C"/><path d="M18 34 C36 24, 64 26, 82 40" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M14 50 C32 38, 66 42, 86 58" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M22 68 C40 58, 66 62, 80 72" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="40" cy="50" r="3.5" fill="#5C4742"/><circle cx="60" cy="50" r="3.5" fill="#5C4742"/><path d="M46 54 Q50 58 54 54" stroke="#5C4742" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>`;
    const faviconUrl = `data:image/svg+xml,${encodeURIComponent(faviconSvg)}`;

    let iconLink = document.querySelector("link[rel~='icon']");
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.type = 'image/svg+xml';
    iconLink.href = faviconUrl;
  }, []);

  const closeModal = () => {
    setSelectedItem(null);
    setActiveImageIndex(0);
    setSlideDirection(0);
  };

  // Close modal on Escape key and navigate carousel with Left/Right arrow keys
  useEffect(() => {
    if (!selectedItem) return;
    const itemImages = getItemImages(selectedItem);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedItem(null);
        setActiveImageIndex(0);
        setSlideDirection(0);
        return;
      }
      if (itemImages.length <= 1) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        setSlideDirection(1);
        setActiveImageIndex((prev) => (prev + 1) % itemImages.length);
      } else if (e.key === 'ArrowLeft') {
        setSlideDirection(-1);
        setActiveImageIndex((prev) => (prev - 1 + itemImages.length) % itemImages.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  // Dismiss initial splash preloader after ~1.3s
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1300);
    return () => clearTimeout(timer);
  }, []);

  // Lock background page scroll while splash loader or modal is open (prevents iOS scroll bleed)
  useEffect(() => {
    if (!selectedItem && !showSplash) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedItem, showSplash]);

  // Fetch visible catalog items & categories from Supabase (keeps local constants as fallback)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;

    async function loadCatalog() {
      try {
        const [{ data: itemData, error: itemError }, { data: catData, error: catError }] =
          await Promise.all([
            supabase
              .from('catalog_items')
              .select('*')
              .eq('is_visible', true)
              .order('sort_order', { ascending: true })
              .order('created_at', { ascending: false }),
            supabase
              .from('categories')
              .select('name')
              .eq('is_visible', true)
              .order('sort_order', { ascending: true })
              .order('created_at', { ascending: true }),
          ]);

        if (cancelled) return;
        if (itemError) {
          console.warn('Could not load catalog from Supabase, using fallback:', itemError.message);
        } else if (Array.isArray(itemData) && itemData.length > 0) {
          setCatalogItems(itemData.map(normalizeCatalogItem));
        }

        if (!catError && Array.isArray(catData) && catData.length > 0) {
          const dbCategories = catData
            .map((c) => c.name)
            .filter((name) => name && name !== 'All' && name !== 'Featured');
          setCategories(['Featured', 'All', ...dbCategories]);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Supabase fetch failed, using fallback catalog:', err.message);
        }
      }
    }

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  const favoriteItems = catalogItems.filter((item) => favorites[item.id]);

  const filteredItems = catalogItems.filter((item) => {
    if (activeCategory === 'Featured') return Boolean(item.featured);
    if (activeCategory !== 'All' && item.category !== activeCategory) return false;
    return true;
  });

  const toggleFavorite = (id) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openModal = (item) => {
    setSelectedItem(item);
    setActiveImageIndex(0);
    setSlideDirection(0);
    setSelectedColor(item.colors?.[0]?.name || 'Cream');
    setCustomColorNote('');
    setCopied(false);
  };

  // Build live-updating inquiry message
  const chosenColorText = customColorNote.trim()
    ? `${selectedColor} (Custom note: ${customColorNote.trim()})`
    : selectedColor;

  const inquiryMessage = selectedItem
    ? `Hi! I'd love to order the ${selectedItem.title} in ${chosenColorText}. Could you let me know how we can get started?`
    : '';

  const whatsappUrl = `/api/whatsapp?text=${encodeURIComponent(inquiryMessage)}`;

  const handleCopyMessage = () => {
    if (!inquiryMessage) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inquiryMessage).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      });
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = inquiryMessage;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        // Silent fallback
      }
      document.body.removeChild(textarea);
    }
  };

  return (
    <div
      className="relative min-h-screen overflow-x-clip selection:bg-[#F3E8F5] selection:text-[#5C4742]"
      style={{
        backgroundColor: PALETTE.bgMain,
        color: PALETTE.textPrimary,
        fontFamily: PALETTE.bodyFont,
      }}
    >
      {/* Bouncing Yarn Trio Splash Preloader */}
      <AnimatePresence>{showSplash && <SplashLoader />}</AnimatePresence>

      {/* Scroll-Driven Unwinding Yarn Background */}
      <BackgroundUnwindingYarn scrollYProgress={scrollYProgress} />

      {/* Top Scroll Progress Bar (Rose Clay to Soft Lavender Gradient) */}
      <motion.div
        style={{
          scaleX,
          background: `linear-gradient(90deg, ${PALETTE.berryRose}, ${PALETTE.roseClay}, ${PALETTE.lavenderDeep})`,
        }}
        className="hidden sm:block fixed top-0 left-0 right-0 h-1.5 origin-left z-50"
      />

      {/* ====================================================================
          COMPACT EDITORIAL HEADER (No Big Hero Photo — Catalog Right Below!)
          ==================================================================== */}
      <header className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6">
        {/* Brand Identity & Cozy Pills */}
        <div className="text-center max-w-2xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="relative inline-flex flex-col items-center px-7 sm:px-12 pt-5 pb-5 rounded-[2.25rem] backdrop-blur-md"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.92) 0%, rgba(252,236,243,0.9) 52%, rgba(243,232,245,0.92) 100%)',
              border: `1.5px solid ${PALETTE.border}`,
              boxShadow:
                '0 14px 34px -14px rgba(217, 138, 156, 0.3), 0 4px 12px -4px rgba(179, 146, 196, 0.16)',
            }}
          >
            {/* Inner dashed stitched border */}
            <div
              className="pointer-events-none absolute inset-2 rounded-[1.8rem] border border-dashed"
              style={{ borderColor: PALETTE.border }}
            />

            {/* Floating corner badges */}
            <motion.span
              animate={{ y: [0, -3, 0], rotate: [-6, 6, -6] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-2.5 -left-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-sm"
              style={{
                backgroundColor: PALETTE.bgCard,
                border: `1.5px solid ${PALETTE.border}`,
              }}
              aria-hidden="true"
            >
              <Sparkles className="w-4 h-4" style={{ color: PALETTE.roseClay }} />
            </motion.span>

            <motion.span
              animate={{ y: [0, -3, 0], rotate: [6, -6, 6] }}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-sm"
              style={{
                backgroundColor: PALETTE.lavender,
                border: `1.5px solid ${PALETTE.border}`,
              }}
              aria-hidden="true"
            >
              <Heart
                className="w-3.5 h-3.5"
                style={{ color: PALETTE.berryRose }}
                fill={PALETTE.roseClay}
              />
            </motion.span>

            <h1
              className="relative z-10 text-4xl sm:text-6xl tracking-wide leading-[1.85] pt-1 pb-4 sm:pb-5 px-4 select-none"
              style={{
                fontFamily: "'Pacifico', cursive",
                backgroundImage: `linear-gradient(135deg, ${PALETTE.textPrimary} 0%, ${PALETTE.berryRose} 55%, ${PALETTE.lavenderDeep} 100%)`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 3px 0 rgba(255,255,255,0.9))',
              }}
            >
              {SHOP_CONFIG.brandName}
            </h1>

            {/* Unwinding Yarn-Loop Plied Underline + Buttercream Yarn Ball */}
            <div className="relative z-10 -mt-2 w-[260px] sm:w-[320px] h-[40px] sm:h-[48px]">
              <svg
                viewBox="0 0 320 48"
                className="w-full h-full overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                <motion.path
                  d="M 16 20 C 75 32, 128 30, 152 20 C 158 17, 166 14, 163 24 C 160 34, 148 32, 154 22 C 160 12, 174 20, 198 24 C 230 30, 265 24, 286 22"
                  stroke={PALETTE.roseClay}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, delay: 0.25, ease: 'easeInOut' }}
                />
                <motion.path
                  d="M 16 20 C 75 32, 128 30, 152 20 C 158 17, 166 14, 163 24 C 160 34, 148 32, 154 22 C 160 12, 174 20, 198 24 C 230 30, 265 24, 286 22"
                  stroke="#FFFFFF"
                  strokeOpacity="0.72"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeDasharray="6 6"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, delay: 0.25, ease: 'easeInOut' }}
                />
              </svg>

              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                className="absolute right-0.5 sm:right-1 top-1/2 -translate-y-1/2"
              >
                <CuteYarnBallSVG color={PALETTE.buttercream} size={28} showFace={true} />
              </motion.div>
            </div>

            {/* Maker's Signature Footer */}
            <div className="relative z-10 mt-1 flex items-center justify-center gap-2.5 select-none">
              <span
                aria-hidden="true"
                className="h-px w-6 sm:w-8 rounded-full"
                style={{ backgroundColor: 'rgba(217, 138, 156, 0.5)' }}
              />
              <p className="inline-flex items-baseline gap-1.5 leading-none">
                <span
                  className="text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase"
                  style={{ color: PALETTE.textMuted }}
                >
                  by
                </span>
                <span
                  className="text-xs sm:text-sm font-bold italic tracking-wide"
                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.berryRose }}
                >
                  Alka
                </span>
              </p>
              <span
                aria-hidden="true"
                className="h-px w-6 sm:w-8 rounded-full"
                style={{ backgroundColor: 'rgba(217, 138, 156, 0.5)' }}
              />
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="mt-4 text-sm sm:text-base leading-relaxed"
            style={{ color: PALETTE.textMuted }}
          >
            {SHOP_CONFIG.tagline} — browse our handmade pieces, pick your favorite yarn colors, and send a quick message to order.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.14 }}
            className="mt-4 flex flex-wrap items-center justify-center gap-2"
          >
            {['100% Handmade', 'Made to Order', 'Custom Yarn Colors'].map((badge) => (
              <span
                key={badge}
                className="px-3.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: PALETTE.lavender,
                  color: PALETTE.textPrimary,
                }}
              >
                <Sparkles className="w-3 h-3" style={{ color: PALETTE.roseClay }} />
                {badge}
              </span>
            ))}
          </motion.div>
        </div>
      </header>

      {/* ====================================================================
          INTERACTIVE CATALOG SECTION
          ==================================================================== */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <h2 className="sr-only">Handmade Crochet Catalog</h2>
        {/* Category Filter Tabs with Sliding layoutId Pill */}
        <div className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-3 mb-3 sm:mb-7 no-scrollbar">
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <motion.button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                whileTap={{ scale: 0.94 }}
                className="relative px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap rounded-full transition-colors"
                style={{
                  color: isActive ? '#FFFFFF' : PALETTE.textMuted,
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeCategoryPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full shadow-sm"
                    style={{ backgroundColor: PALETTE.berryRose }}
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Mobile Grid Size Toggle (1x1 vs 2x2) */}
        <div className="flex sm:hidden items-center justify-between mb-4 px-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: PALETTE.textMuted }}>
            {filteredItems.length} {filteredItems.length === 1 ? 'piece' : 'pieces'}
          </span>
          <div
            className="inline-flex items-center gap-1 p-1 rounded-full backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.78)',
              border: `1.5px solid ${PALETTE.border}`,
            }}
            role="group"
            aria-label="Mobile card grid layout"
          >
            {[
              { cols: 1, label: '1×1', Icon: Square },
              { cols: 2, label: '2×2', Icon: LayoutGrid },
            ].map(({ cols, label, Icon }) => {
              const active = mobileGridCols === cols;
              return (
                <button
                  key={cols}
                  type="button"
                  onClick={() => setMobileGridCols(cols)}
                  aria-pressed={active}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors touch-manipulation"
                  style={{
                    backgroundColor: active ? PALETTE.berryRose : 'transparent',
                    color: active ? '#FFFFFF' : PALETTE.textMuted,
                  }}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4:5 Portrait Boutique Catalog Grid */}
        <motion.div
          layout
          className={`grid ${
            mobileGridCols === 2 ? 'grid-cols-2 gap-3' : 'grid-cols-1 gap-6'
          } sm:grid-cols-2 sm:gap-6 lg:grid-cols-4`}
        >
          <AnimatePresence mode="popLayout">
            {filteredItems.map((item, idx) => {
              const isFav = !!favorites[item.id];
              const itemImages = getItemImages(item);
              const isCompactMobile = mobileGridCols === 2;
              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 24,
                    delay: Math.min(idx * 0.04, 0.2),
                  }}
                  whileHover={{ y: -6 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => openModal(item)}
                  className={`cursor-pointer overflow-hidden flex flex-col group backdrop-blur-md ${
                    isCompactMobile ? 'rounded-2xl sm:rounded-3xl' : 'rounded-3xl'
                  }`}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.62)',
                    border: '1.5px solid rgba(255, 255, 255, 0.85)',
                    boxShadow: '0 12px 30px -10px rgba(217, 138, 156, 0.16)',
                  }}
                >
                  {/* 4:5 Portrait Image Frame */}
                  <div
                    className="relative aspect-[4/5] w-full overflow-hidden"
                    style={{ backgroundColor: 'rgba(250, 240, 235, 0.65)' }}
                  >
                    <CatalogImage
                      item={item}
                      className="group-hover:scale-105 transition-transform duration-500 ease-out"
                    />

                    {/* Top Overlay: Lead Time Pill & Favorite Heart */}
                    <div
                      className={`absolute flex items-center justify-between z-10 ${
                        isCompactMobile
                          ? 'top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3'
                          : 'top-3 left-3 right-3'
                      }`}
                    >
                      <span
                        className={`rounded-full font-bold shadow-sm backdrop-blur-md inline-flex items-center gap-1 ${
                          isCompactMobile
                            ? 'px-2 py-0.5 text-[10px] sm:px-3 sm:py-1 sm:text-[11px]'
                            : 'px-3 py-1 text-[11px]'
                        }`}
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.88)',
                          color: PALETTE.berryRose,
                        }}
                      >
                        <Clock className={isCompactMobile ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-3 h-3'} />
                        {item.leadTime}
                      </span>

                      <FavoriteHeartButton
                        isFav={isFav}
                        onToggle={() => toggleFavorite(item.id)}
                      />
                    </div>

                    {/* Subtle Multi-Photo Indicator (bottom-right, only when > 1 photo) */}
                    {itemImages.length > 1 && (
                      <span
                        className={`absolute z-10 rounded-full font-bold shadow-sm backdrop-blur-md inline-flex items-center gap-1 ${
                          isCompactMobile
                            ? 'bottom-2 right-2 px-2 py-0.5 text-[10px] sm:bottom-3 sm:right-3 sm:px-2.5 sm:py-1 sm:text-[11px]'
                            : 'bottom-3 right-3 px-2.5 py-1 text-[11px]'
                        }`}
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.88)',
                          color: PALETTE.textPrimary,
                        }}
                        aria-label={`${itemImages.length} photos`}
                      >
                        <Images className="w-3 h-3" style={{ color: PALETTE.berryRose }} />
                        {`1/${itemImages.length}`}
                      </span>
                    )}
                  </div>

                  {/* Card Details */}
                  <div
                    className={`flex-1 flex flex-col justify-between ${
                      isCompactMobile ? 'p-2.5 sm:p-4' : 'p-4'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`font-bold uppercase tracking-wider truncate ${
                            isCompactMobile ? 'text-[9px] sm:text-[11px]' : 'text-[11px]'
                          }`}
                          style={{ color: PALETTE.roseClay }}
                        >
                          {item.category}
                        </span>
                        {formatPrice(item.price) && (
                          <span
                            className={`shrink-0 font-bold ${
                              isCompactMobile ? 'text-xs sm:text-sm' : 'text-sm'
                            }`}
                            style={{ fontFamily: PALETTE.headingFont, color: PALETTE.berryRose }}
                          >
                            {formatPrice(item.price)}
                          </span>
                        )}
                      </div>
                      <h3
                        className={`mt-0.5 font-bold ${
                          isCompactMobile
                            ? 'text-sm leading-tight line-clamp-2 sm:text-lg sm:leading-snug sm:line-clamp-none'
                            : 'text-lg leading-snug'
                        }`}
                        style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                      >
                        {item.title}
                      </h3>
                      <p
                        className={`mt-1.5 text-xs line-clamp-2 leading-relaxed ${
                          isCompactMobile ? 'hidden sm:block' : ''
                        }`}
                        style={{ color: PALETTE.textMuted }}
                      >
                        {item.description}
                      </p>
                    </div>

                    {/* Bottom Row: Color Swatch Dots + Inquire Link */}
                    <div
                      className={`border-t flex items-center justify-between ${
                        isCompactMobile ? 'mt-2.5 pt-2 sm:mt-4 sm:pt-3' : 'mt-4 pt-3'
                      }`}
                      style={{ borderColor: PALETTE.border }}
                    >
                      <div className="flex items-center -space-x-1">
                        {item.colors.map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            className={`rounded-full border border-white shadow-sm ${
                              isCompactMobile ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>

                      <span
                        className="inline-flex items-center gap-0.5 text-xs font-bold group-hover:translate-x-0.5 transition-transform"
                        style={{ color: PALETTE.berryRose }}
                      >
                        <span className={isCompactMobile ? 'hidden sm:inline' : ''}>Inquire</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {filteredItems.length === 0 && (
          <div
            className="mt-4 py-12 px-6 rounded-3xl text-center backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.72)',
              border: '1.5px solid rgba(255, 255, 255, 0.85)',
            }}
          >
            <Sparkles className="w-7 h-7 mx-auto mb-2.5" style={{ color: PALETTE.roseClay }} />
            <p className="text-base font-bold" style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}>
              {activeCategory === 'Featured'
                ? 'No featured pieces yet'
                : 'No items in this category yet'}
            </p>
            <p className="mt-1 text-xs sm:text-sm" style={{ color: PALETTE.textMuted }}>
              {activeCategory === 'Featured'
                ? 'Check out all our handmade pieces while we pick our favorites!'
                : 'Try browsing another category to see more handmade pieces.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveCategory('All')}
              className="mt-4 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white shadow-sm transition-transform active:scale-95"
              style={{ backgroundColor: PALETTE.berryRose }}
            >
              Browse All Pieces
            </button>
          </div>
        )}
      </main>

      {/* ====================================================================
          COMPACT "HOW MADE-TO-ORDER WORKS" 3-STEP STRIP
          ==================================================================== */}
      <section
        className="relative z-10 py-14 border-y backdrop-blur-[2px]"
        style={{ backgroundColor: 'rgba(250, 240, 235, 0.72)', borderColor: PALETTE.border }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24 }}
            className="text-center mb-9"
          >
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: PALETTE.roseClay }}>
              Simple & Personal
            </span>
            <h2
              className="mt-1 text-2xl sm:text-3xl font-bold"
              style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
            >
              How Made-to-Order Works
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Scissors,
                title: '1. Pick a Design',
                desc: 'Browse the catalog and tap any handmade crochet piece you love.',
                bg: PALETTE.lavender,
              },
              {
                icon: Palette,
                title: '2. Choose Your Colors',
                desc: 'Select from our yarn swatches or type in a custom color request.',
                bg: '#FCE8EF',
              },
              {
                icon: Send,
                title: '3. Send a Quick Message',
                desc: 'Tap WhatsApp or copy the pre-filled message for Instagram DM!',
                bg: PALETTE.lavender,
              },
            ].map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 22, delay: i * 0.08 }}
                  whileHover={{ y: -4 }}
                  className="p-6 rounded-3xl text-center flex flex-col items-center backdrop-blur-md"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.72)',
                    border: '1.5px solid rgba(255, 255, 255, 0.85)',
                    boxShadow: '0 8px 24px -8px rgba(217, 138, 156, 0.14)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3.5"
                    style={{ backgroundColor: step.bg, color: PALETTE.berryRose }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold mb-1" style={{ fontFamily: PALETTE.headingFont }}>
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: PALETTE.textMuted }}>
                    {step.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SHIPPING & DELIVERY SECTION
          ==================================================================== */}
      <section
        aria-labelledby="shipping-delivery-heading"
        className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-2"
      >
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="text-center mb-9"
        >
          <span
            className="text-xs font-bold uppercase tracking-widest"
            style={{ color: PALETTE.roseClay }}
          >
            Packed with Care
          </span>
          <h2
            id="shipping-delivery-heading"
            className="mt-1 text-2xl sm:text-3xl font-bold"
            style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
          >
            Shipping &amp; Delivery
          </h2>
          <div className="mt-4 flex justify-center">
            <span
              className="px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${PALETTE.lavender} 0%, #FCE8EF 100%)`,
                color: PALETTE.berryRose,
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              <Truck className="w-4 h-4 shrink-0" style={{ color: PALETTE.berryRose }} />
              Free Shipping on Orders Above ₹800
            </span>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Truck,
              title: 'Shipping Charges',
              bg: '#FCE8EF',
              content: (
                <>
                  Shipping charges are additional on standard orders, and{' '}
                  <strong style={{ color: PALETTE.textPrimary }}>
                    completely FREE on orders above ₹800
                  </strong>
                  .
                </>
              ),
            },
            {
              icon: Clock,
              title: 'Preparation vs. Delivery Time',
              bg: PALETTE.lavender,
              content: (
                <>
                  Every piece is handmade to order with care. The days shown on each item card
                  represent the{' '}
                  <strong style={{ color: PALETTE.textPrimary }}>
                    preparation &amp; crafting time
                  </strong>
                  —delivery transit time is additional once your item is finished.
                </>
              ),
            },
            {
              icon: MapPin,
              title: 'Delivery Across Cities',
              bg: '#FCE8EF',
              content: (
                <>
                  Delivery duration varies depending on your{' '}
                  <strong style={{ color: PALETTE.textPrimary }}>city and location</strong>.
                  We&apos;ll share estimated transit timelines and tracking updates as soon as your
                  order ships.
                </>
              ),
            },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ type: 'spring', stiffness: 240, damping: 22, delay: i * 0.08 }}
                whileHover={{ y: -4 }}
                className="p-6 rounded-3xl text-center flex flex-col items-center backdrop-blur-md"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.72)',
                  border: '1.5px solid rgba(255, 255, 255, 0.85)',
                  boxShadow: '0 8px 24px -8px rgba(217, 138, 156, 0.14)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3.5"
                  style={{ backgroundColor: card.bg, color: PALETTE.berryRose }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3
                  className="text-base font-bold mb-1.5"
                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                >
                  {card.title}
                </h3>
                <p
                  className="text-xs sm:text-sm leading-relaxed"
                  style={{ color: PALETTE.textMuted }}
                >
                  {card.content}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
          WARM HANDMADE FOOTER
          ==================================================================== */}
      <footer className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
        <div
          className="p-7 sm:p-9 rounded-3xl flex flex-col items-center backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.72)',
            border: '1.5px solid rgba(255, 255, 255, 0.85)',
            boxShadow: '0 10px 28px -10px rgba(217, 138, 156, 0.14)',
          }}
        >
          <h2 className="text-xl sm:text-2xl font-bold" style={{ fontFamily: PALETTE.headingFont }}>
            Have a Custom Crochet Idea?
          </h2>
          <p className="mt-1.5 text-sm max-w-md" style={{ color: PALETTE.textMuted }}>
            Message us directly to chat about custom colors, gift wrapping, or something special stitched just for you.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <motion.a
              href={`/api/whatsapp?text=${encodeURIComponent(
                `Hi! I'd love to inquire about a custom crochet piece from ${SHOP_CONFIG.brandName}.`
              )}`}
              target="_blank"
              rel="noopener noreferrer nofollow"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2 shadow-sm"
              style={{ backgroundColor: PALETTE.berryRose }}
            >
              <MessageCircle className="w-4 h-4" />
              Chat on WhatsApp
            </motion.a>

            <motion.a
              href={`https://instagram.com/${SHOP_CONFIG.instagramHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              style={{
                backgroundColor: PALETTE.lavender,
                color: PALETTE.textPrimary,
              }}
            >
              <Instagram className="w-4 h-4" style={{ color: PALETTE.berryRose }} />
              @{SHOP_CONFIG.instagramHandle}
            </motion.a>

            <RevealPhoneButton />
          </div>

          <div className="mt-7 flex items-center justify-center gap-2 text-xs" style={{ color: PALETTE.textMuted }}>
            <span>© {new Date().getFullYear()} {SHOP_CONFIG.brandName} • Stitched by Hand with Love</span>
            <a
              href="/admin"
              aria-label="Shop admin"
              title="Shop Admin"
              className="inline-flex items-center justify-center p-1 rounded-full opacity-30 hover:opacity-80 transition-opacity"
              style={{ color: PALETTE.textMuted }}
            >
              <Lock className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          SPRING-ANIMATED ITEM DETAIL & INQUIRY MODAL
          ==================================================================== */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeModal}
            className="fixed inset-0 z-50 bg-[#3A2B28]/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 16 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md md:max-w-3xl max-h-[88dvh] rounded-3xl relative shadow-2xl overflow-hidden flex flex-col"
              style={{
                backgroundColor: PALETTE.bgCard,
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              {/* Close Button (pinned so it stays reachable while scrolling on mobile) */}
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                onClick={closeModal}
                aria-label="Close modal"
                className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-9 h-9 rounded-full flex items-center justify-center shadow-md"
                style={{ backgroundColor: 'rgba(255,255,255,0.94)', color: PALETTE.textPrimary }}
              >
                <X className="w-4 h-4" />
              </motion.button>

              <div className="boutique-scroll overflow-y-auto overscroll-contain flex-1 min-h-0">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Left: Full Uncropped Product Artwork / Multi-Image Carousel */}
                  <div
                    className="md:col-span-5 w-full relative shrink-0 md:flex md:items-center md:justify-center overflow-hidden"
                    style={{ backgroundColor: PALETTE.bgSurface }}
                  >
                    {hasMultipleImages ? (
                      <div className="relative w-full aspect-[4/5] md:max-h-[75dvh] overflow-hidden select-none">
                        <AnimatePresence initial={false} custom={slideDirection}>
                          <motion.div
                            key={`${selectedItem.id}-${activeImageIndex}`}
                            custom={slideDirection}
                            variants={CAROUSEL_SLIDE_VARIANTS}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                              x: { type: 'spring', stiffness: 320, damping: 32 },
                              opacity: { duration: 0.2 },
                            }}
                            drag="x"
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.22}
                            onDragEnd={(_, info) => {
                              if (info.offset.x < -50 || info.velocity.x < -500) {
                                goToNextImage();
                              } else if (info.offset.x > 50 || info.velocity.x > 500) {
                                goToPrevImage();
                              }
                            }}
                            style={{ touchAction: 'pan-y' }}
                            className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing flex items-center justify-center"
                          >
                            <CatalogImage
                              item={selectedItem}
                              src={selectedImages[activeImageIndex]}
                              alt={`${selectedItem.title} — handmade crochet ${selectedItem.category} by ${SHOP_CONFIG.brandName} (photo ${activeImageIndex + 1} of ${selectedImages.length})`}
                              draggable={false}
                              className="pointer-events-none select-none md:object-contain"
                            />
                          </motion.div>
                        </AnimatePresence>

                        {/* Previous / Next Carousel Buttons */}
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            goToPrevImage();
                          }}
                          aria-label="Previous photo"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 backdrop-blur-md shadow-sm flex items-center justify-center touch-manipulation transition-transform active:scale-90"
                          style={{ color: PALETTE.textPrimary }}
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>

                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            goToNextImage();
                          }}
                          aria-label="Next photo"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 backdrop-blur-md shadow-sm flex items-center justify-center touch-manipulation transition-transform active:scale-90"
                          style={{ color: PALETTE.textPrimary }}
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>

                        {/* Pagination Dots */}
                        <div
                          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/15 backdrop-blur-sm"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {selectedImages.map((_, idx) => {
                            const isActive = idx === activeImageIndex;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goToImage(idx);
                                }}
                                aria-label={`View photo ${idx + 1} of ${selectedImages.length}`}
                                aria-current={isActive ? 'true' : undefined}
                                className="h-2 rounded-full transition-all duration-200 touch-manipulation"
                                style={{
                                  width: isActive ? 20 : 8,
                                  backgroundColor: isActive
                                    ? PALETTE.berryRose
                                    : 'rgba(255,255,255,0.75)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <CatalogImage
                        item={selectedItem}
                        src={selectedImages[0]}
                        uncropped={true}
                        className="md:max-h-[75dvh] md:object-contain"
                      />
                    )}

                    <span
                      className="absolute top-3 left-3 z-10 max-w-[calc(100%-4.5rem)] px-3 py-1 rounded-full text-[11px] font-bold shadow-sm backdrop-blur-md inline-flex items-center gap-1"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.9)',
                        color: PALETTE.berryRose,
                      }}
                    >
                      <Clock className="w-3 h-3 shrink-0" />
                      <span className="truncate">Made to order in {selectedItem.leadTime}</span>
                    </span>
                  </div>

                  {/* Right: Details, Swatches, Custom Note & Inquiry Buttons */}
                  <div className="md:col-span-7 p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5">
                    <div>
                      <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: PALETTE.roseClay }}
                      >
                        {selectedItem.category}
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-3">
                        <h3
                          className="text-xl sm:text-2xl md:text-3xl font-bold leading-tight"
                          style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                        >
                          {selectedItem.title}
                        </h3>
                        {formatPrice(selectedItem.price) && (
                          <span
                            className="shrink-0 text-xl sm:text-2xl font-bold"
                            style={{ fontFamily: PALETTE.headingFont, color: PALETTE.berryRose }}
                          >
                            {formatPrice(selectedItem.price)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: PALETTE.textMuted }}>
                        {selectedItem.description}
                      </p>
                    </div>

                    {/* Interactive Yarn Color Swatches */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: PALETTE.textPrimary }}>
                          Choose Yarn Color
                        </span>
                        <span className="text-xs font-bold" style={{ color: PALETTE.berryRose }}>
                          {selectedColor}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {selectedItem.colors.map((swatch) => {
                          const isSelected = selectedColor === swatch.name;
                          return (
                            <motion.button
                              key={swatch.name}
                              type="button"
                              whileHover={{ scale: 1.12 }}
                              whileTap={{ scale: 0.86 }}
                              onClick={() => setSelectedColor(swatch.name)}
                              title={swatch.name}
                              className="relative w-8 h-8 rounded-full border border-black/15 shadow-sm"
                              style={{ backgroundColor: swatch.hex }}
                            >
                              {isSelected && (
                                <motion.span
                                  layoutId="selectedYarnSwatchRing"
                                  transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                                  className="absolute -inset-1.5 rounded-full border-2"
                                  style={{ borderColor: PALETTE.berryRose }}
                                />
                              )}
                            </motion.button>
                          );
                        })}
                      </div>

                      {/* Optional Custom Color Request Input */}
                      {selectedItem.customizable && (
                        <div className="mt-3">
                          <input
                            type="text"
                            value={customColorNote}
                            onChange={(e) => setCustomColorNote(e.target.value)}
                            placeholder="Optional: request a custom color combo..."
                            className="w-full px-3.5 py-2 rounded-2xl text-xs sm:text-sm outline-none transition-colors"
                            style={{
                              backgroundColor: PALETTE.bgMain,
                              border: `1.5px solid ${PALETTE.border}`,
                              color: PALETTE.textPrimary,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Live Pre-filled Inquiry Message Preview */}
                    <div
                      className="p-3 sm:p-3.5 rounded-2xl"
                      style={{
                        backgroundColor: PALETTE.bgSurface,
                        border: `1.5px solid ${PALETTE.border}`,
                      }}
                    >
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider block mb-1"
                        style={{ color: PALETTE.textMuted }}
                      >
                        Pre-filled Inquiry Message
                      </span>
                      <p className="text-xs sm:text-sm italic leading-relaxed" style={{ color: PALETTE.textPrimary }}>
                        "{inquiryMessage}"
                      </p>
                    </div>

                    {/* Compact Shipping & Delivery Note */}
                    <p
                      className="flex items-start gap-2 text-[11px] sm:text-xs leading-relaxed px-1"
                      style={{ color: PALETTE.textMuted }}
                    >
                      <Truck
                        className="w-3.5 h-3.5 mt-0.5 shrink-0"
                        style={{ color: PALETTE.berryRose }}
                      />
                      <span>
                        <strong style={{ color: PALETTE.textPrimary }}>
                          Free shipping above ₹800
                        </strong>{' '}
                        (standard charges apply below) • Delivery time is additional to crafting
                        time and varies by city.
                      </span>
                    </p>

                    {/* Direct Inquiry Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      <motion.a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        className="flex-1 py-3 px-4 rounded-full text-xs sm:text-sm font-bold text-white inline-flex items-center justify-center gap-2 shadow-sm"
                        style={{ backgroundColor: PALETTE.berryRose }}
                      >
                        <MessageCircle className="w-4 h-4" />
                        Inquire on WhatsApp
                      </motion.a>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={handleCopyMessage}
                        className="py-3 px-4 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                        style={{
                          backgroundColor: copied ? '#E6F4EA' : PALETTE.lavender,
                          color: copied ? '#1E7E34' : PALETTE.textPrimary,
                        }}
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Copied!' : 'Copy for Instagram DM'}
                      </motion.button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Expandable Favorites Bubble (Bottom-Left) */}
      <FloatingFavoritesBubble
        favoriteItems={favoriteItems}
        onRemoveFavorite={toggleFavorite}
        onSelectItem={openModal}
      />

      {/* Floating Mini Yarn-Ball Scroll Companion (Bottom-Right) */}
      <FloatingYarnCompanion scrollYProgress={scrollYProgress} />
    </div>
  );
}

// ============================================================================
// 8A. CRAWLER-SAFE "TAP TO SHOW PHONE" BUTTON (Footer)
// ============================================================================
function RevealPhoneButton() {
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReveal = async () => {
    if (loading || contact) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'x-requested-with': 'little-yarn-tales',
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.phone || !data?.tel) {
        throw new Error(data?.error || 'Could not load phone number');
      }
      setContact({ phone: data.phone, tel: data.tel });
    } catch {
      setError('Unavailable — tap to retry');
    } finally {
      setLoading(false);
    }
  };

  if (contact) {
    return (
      <motion.a
        href={`tel:${contact.tel}`}
        rel="nofollow"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.95 }}
        className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm"
        style={{
          backgroundColor: PALETTE.bgMain,
          color: PALETTE.textPrimary,
          border: `1.5px solid ${PALETTE.roseClay}`,
        }}
      >
        <Phone className="w-4 h-4" style={{ color: PALETTE.berryRose }} />
        <span>{contact.phone}</span>
      </motion.a>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={handleReveal}
      disabled={loading}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors disabled:opacity-70"
      style={{
        backgroundColor: PALETTE.bgMain,
        color: error ? '#A33349' : PALETTE.textPrimary,
        border: `1.5px solid ${error ? '#E7B4BE' : PALETTE.border}`,
      }}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" style={{ color: PALETTE.berryRose }} />
      ) : (
        <Phone className="w-4 h-4" style={{ color: error ? '#A33349' : PALETTE.berryRose }} />
      )}
      <span>{loading ? 'Showing...' : error || 'Tap to Show Phone'}</span>
    </motion.button>
  );
}

// ============================================================================
// 8B. FLOATING EXPANDABLE FAVORITES POPUP BUBBLE (Bottom-Left)
// ============================================================================
function FloatingFavoritesBubble({
  favoriteItems,
  onRemoveFavorite,
  onSelectItem,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const count = favoriteItems.length;

  const allFavoritesMessage =
    count > 0
      ? `Hi! I'd love to inquire about ordering these handmade crochet pieces from ${SHOP_CONFIG.brandName}:\n${favoriteItems
          .map((item, idx) => `${idx + 1}. ${item.title}`)
          .join('\n')}\n\nCould you let me know availability and custom color options?`
      : '';

  const whatsappAllUrl = `/api/whatsapp?text=${encodeURIComponent(allFavoritesMessage)}`;

  return (
    <div className="fixed bottom-5 left-5 z-40 flex flex-col items-start">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="origin-bottom-left mb-3 w-[calc(100vw-2.5rem)] max-w-xs sm:w-80 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-xl"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.84)',
              border: '1.5px solid rgba(255, 255, 255, 0.9)',
              boxShadow: '0 18px 40px -12px rgba(184, 99, 119, 0.28)',
            }}
          >
            {/* Popup Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between border-b"
              style={{ borderColor: PALETTE.border }}
            >
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#E25574]" fill="#E25574" />
                <h3
                  className="text-sm font-bold"
                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                >
                  Saved Favorites ({count})
                </h3>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                onClick={() => setIsOpen(false)}
                aria-label="Close favorites popup"
                className="w-7 h-7 rounded-full flex items-center justify-center transition-colors"
                style={{ backgroundColor: PALETTE.lavender, color: PALETTE.textPrimary }}
              >
                <X className="w-3.5 h-3.5" />
              </motion.button>
            </div>

            {/* Popup Body */}
            <div className="boutique-scroll p-3.5 max-h-72 overflow-y-auto">
              {count === 0 ? (
                <div className="py-6 px-3 text-center">
                  <div
                    className="w-11 h-11 rounded-2xl mx-auto mb-2.5 flex items-center justify-center"
                    style={{ backgroundColor: PALETTE.lavender }}
                  >
                    <Heart className="w-5 h-5" style={{ color: PALETTE.roseClay }} />
                  </div>
                  <p
                    className="text-sm font-bold"
                    style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                  >
                    Your wishlist is cozy & empty
                  </p>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: PALETTE.textMuted }}>
                    Tap the little heart on any crochet piece to save it here for later.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {favoriteItems.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16, height: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={() => {
                          setIsOpen(false);
                          onSelectItem(item);
                        }}
                        className="flex items-center gap-3 p-2 rounded-2xl cursor-pointer transition-colors hover:bg-white/90"
                        style={{
                          backgroundColor: 'rgba(250, 240, 235, 0.72)',
                          border: `1px solid ${PALETTE.border}`,
                        }}
                      >
                        {/* Mini Thumbnail */}
                        <div className="w-12 h-14 rounded-xl overflow-hidden shrink-0 bg-white/80">
                          <CatalogImage item={item} />
                        </div>

                        {/* Item Info */}
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-xs font-bold truncate"
                            style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: PALETTE.roseClay }}>
                            {item.category}
                          </p>
                        </div>

                        {/* Quick Remove Button */}
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveFavorite(item.id);
                          }}
                          aria-label={`Remove ${item.title} from favorites`}
                          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 hover:bg-white transition-colors"
                          style={{ color: PALETTE.textMuted }}
                        >
                          <X className="w-3.5 h-3.5" />
                        </motion.button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Popup Footer: Send All via WhatsApp */}
            {count > 0 && (
              <div className="p-3.5 pt-2 border-t" style={{ borderColor: PALETTE.border }}>
                <motion.a
                  href={whatsappAllUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  className="w-full py-2.5 px-4 rounded-full text-xs font-bold text-white inline-flex items-center justify-center gap-2 shadow-sm"
                  style={{ backgroundColor: PALETTE.berryRose }}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send All via WhatsApp
                </motion.a>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed / Toggle Pill Bubble */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 450, damping: 20 }}
        aria-label="Toggle saved favorites"
        className="h-12 px-4 rounded-full flex items-center gap-2 shadow-lg backdrop-blur-md"
        style={{
          backgroundColor: isOpen ? PALETTE.berryRose : 'rgba(255, 255, 255, 0.92)',
          color: isOpen ? '#FFFFFF' : PALETTE.textPrimary,
          border: `1.5px solid ${isOpen ? PALETTE.berryRose : PALETTE.border}`,
        }}
      >
        <Heart
          className="w-4 h-4"
          fill={isOpen ? '#FFFFFF' : count > 0 ? '#E25574' : 'none'}
          color={isOpen ? '#FFFFFF' : '#E25574'}
        />
        <span className="text-xs sm:text-sm font-bold" style={{ fontFamily: PALETTE.headingFont }}>
          Saved
        </span>
        <motion.span
          key={count}
          initial={{ scale: 0.5 }}
          animate={{ scale: [1.3, 0.92, 1] }}
          transition={{ type: 'spring', stiffness: 500, damping: 18 }}
          className="min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center"
          style={{
            backgroundColor: isOpen ? 'rgba(255, 255, 255, 0.24)' : PALETTE.lavender,
            color: isOpen ? '#FFFFFF' : PALETTE.berryRose,
          }}
        >
          {count}
        </motion.span>
      </motion.button>
    </div>
  );
}