import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

const CLOUDINARY_BASE_URL =
  process.env.CLOUDINARY_BASE_URL ||
  'https://res.cloudinary.com/mjznyz3n/image/upload';
const SEED_USER_EMAIL = 'digimon@dghome.local';
const SEED_USERNAME = 'digimon_seed';
const SEED_PASSWORD_HASH =
  '$2a$10$tlbr8Q3nYt2.3NfAHeTKb.3qvUInZLLoCa6c3q24Ba5xavBIHd4na';
const SEED_DIGIMON_COUNT = 34;
const EGG_CLOUDINARY_FOLDER = process.env.EGG_CLOUDINARY_FOLDER || 'DGImages/Eggs';

interface PreparedSpecies {
  species_id: string;
  name: string;
  generation: string;
  attribute: string;
  type: string;
  sprite_url: string;
  full_image_url?: string;
  description?: string;
  base_hp: number;
  base_sp: number;
  base_atk: number;
  base_def: number;
  base_int: number;
  base_spi: number;
  base_spd: number;
}

interface PreparedEvolution {
  id: number;
  from_species_id: string;
  to_species_id: string;
  min_level: number;
  min_friendship: number;
  min_hp: number;
  min_sp: number;
  min_atk: number;
  min_def: number;
  min_int: number;
  min_spi: number;
  min_spd: number;
  required_item_id?: string | null;
}

interface PreparedData {
  total_species: number;
  total_evolution_paths: number;
  species: PreparedSpecies[];
  evolution_paths: PreparedEvolution[];
}

const createSvgIcon = (svgContent: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${svgContent}</svg>`
  )}`;

const INITIAL_ITEMS = [
  {
    itemId: 'meat_giant',
    name: 'Carne Gigante',
    category: 'COMIDA',
    description: 'Una pieza de carne asada jugosa y nutritiva. Recupera 40 puntos de Hambre de tu Digimon.',
    iconUrl: createSvgIcon(
      '<ellipse cx="24" cy="24" rx="16" ry="11" fill="#e05353" stroke="#8a1818" stroke-width="2.5"/><circle cx="16" cy="24" r="4.5" fill="#fff" stroke="#8a1818" stroke-width="2"/><ellipse cx="28" cy="22" rx="7" ry="4" fill="#ff7a7a"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 100,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 40,
    friendshipGain: 15,
    fatigueRestored: 0,
    weightChange: 1,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'apple_digital',
    name: 'Manzana Digi',
    category: 'COMIDA',
    description: 'Una fruta dulce cosechada en los bosques del DigiMundo. Recupera 25 de Hambre y fortalece el vínculo.',
    iconUrl: createSvgIcon(
      '<circle cx="24" cy="27" r="14" fill="#e53935" stroke="#7f1d1d" stroke-width="2.5"/><path d="M24 13 Q27 8 32 9 Q28 14 24 15" fill="#43a047"/><rect x="22" y="9" width="3" height="6" fill="#6d4c41"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 50,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 25,
    friendshipGain: 20,
    fatigueRestored: 10,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'fish_digital',
    name: 'Pescado Digi',
    category: 'COMIDA',
    description: 'Pescado fresco del Lago Ojo de Dragón. Ideal para Digimons de tipo acuático o bestia.',
    iconUrl: createSvgIcon(
      '<ellipse cx="24" cy="24" rx="14" ry="8" fill="#38bdf8" stroke="#0369a1" stroke-width="2.5"/><polygon points="36,24 44,18 44,30" fill="#0284c7"/><circle cx="16" cy="22" r="2" fill="#0c4a6e"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 40,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 30,
    friendshipGain: 10,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'potion_hp',
    name: 'Poción de Salud',
    category: 'CURACION',
    description: 'Frasco medicinal revitalizante. Restaura puntos de vida y calma la fatiga acumulada.',
    iconUrl: createSvgIcon(
      '<rect x="18" y="8" width="12" height="6" fill="#94a3b8"/><path d="M15 16 L33 16 L37 38 L11 38 Z" fill="#22c55e" stroke="#14532d" stroke-width="2.5"/><rect x="22" y="22" width="4" height="10" fill="#ffffff"/><rect x="19" y="25" width="10" height="4" fill="#ffffff"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 120,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 10,
    friendshipGain: 15,
    fatigueRestored: 25,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'potion_sp',
    name: 'Poción de Energía SP',
    category: 'CURACION',
    description: 'Concentrado de datos azules para recuperar los puntos de habilidad y técnicas especiales.',
    iconUrl: createSvgIcon(
      '<rect x="18" y="8" width="12" height="6" fill="#94a3b8"/><path d="M15 16 L33 16 L37 38 L11 38 Z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="2.5"/><polygon points="24,20 20,29 24,29 22,36 28,27 24,27" fill="#fbbf24"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 120,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 5,
    friendshipGain: 15,
    fatigueRestored: 35,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'chip_atk',
    name: 'Chip de Ataque V1',
    category: 'CHIP_STATS',
    description: 'Circuito de sobrecarga que aumenta permanentemente +5 de Ataque (ATK).',
    iconUrl: createSvgIcon(
      '<rect x="11" y="11" width="26" height="26" rx="4" fill="#1e293b" stroke="#f87171" stroke-width="2.5"/><line x1="7" y1="19" x2="11" y2="19" stroke="#f87171" stroke-width="2"/><line x1="7" y1="29" x2="11" y2="29" stroke="#f87171" stroke-width="2"/><line x1="37" y1="19" x2="41" y2="19" stroke="#f87171" stroke-width="2"/><line x1="37" y1="29" x2="41" y2="29" stroke="#f87171" stroke-width="2"/><polygon points="24,17 29,24 24,31 19,24" fill="#ef4444"/>'
    ),
    isStackable: true,
    maxStack: 20,
    usablePlatform: 'WEB',
    price: 500,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'ATK',
    statBoostValue: 5,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'chip_atk_10',
    name: 'Chip de Ataque +10',
    category: 'CHIP_STATS',
    description: 'Microcircuito de mejora ofensiva permanente para tu Digimon acompañante.',
    iconUrl: createSvgIcon(
      '<rect x="10" y="10" width="28" height="28" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><line x1="6" y1="18" x2="10" y2="18" stroke="#38bdf8" stroke-width="2"/><line x1="6" y1="30" x2="10" y2="30" stroke="#38bdf8" stroke-width="2"/><line x1="38" y1="18" x2="42" y2="18" stroke="#38bdf8" stroke-width="2"/><line x1="38" y1="30" x2="42" y2="30" stroke="#38bdf8" stroke-width="2"/><circle cx="24" cy="24" r="5" fill="#f43f5e"/>'
    ),
    isStackable: true,
    maxStack: 20,
    usablePlatform: 'WEB',
    price: 800,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'ATK',
    statBoostValue: 10,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'chip_def_10',
    name: 'Chip de Defensa +10',
    category: 'CHIP_STATS',
    description: 'Aumenta permanentemente +10 de Defensa (DEF).',
    iconUrl: createSvgIcon(
      '<rect x="10" y="10" width="28" height="28" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><line x1="6" y1="18" x2="10" y2="18" stroke="#38bdf8" stroke-width="2"/><line x1="6" y1="30" x2="10" y2="30" stroke="#38bdf8" stroke-width="2"/><line x1="38" y1="18" x2="42" y2="18" stroke="#38bdf8" stroke-width="2"/><line x1="38" y1="30" x2="42" y2="30" stroke="#38bdf8" stroke-width="2"/><path d="M19 18 L29 18 L29 25 Q24 31 19 25 Z" fill="#60a5fa"/>'
    ),
    isStackable: true,
    maxStack: 20,
    usablePlatform: 'WEB',
    price: 800,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'DEF',
    statBoostValue: 10,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'chip_spd_10',
    name: 'Chip de Velocidad +10',
    category: 'CHIP_STATS',
    description: 'Aumenta permanentemente +10 de Velocidad (SPD).',
    iconUrl: createSvgIcon(
      '<rect x="10" y="10" width="28" height="28" rx="4" fill="#0f172a" stroke="#4ade80" stroke-width="2.5"/><line x1="6" y1="18" x2="10" y2="18" stroke="#4ade80" stroke-width="2"/><line x1="6" y1="30" x2="10" y2="30" stroke="#4ade80" stroke-width="2"/><line x1="38" y1="18" x2="42" y2="18" stroke="#4ade80" stroke-width="2"/><line x1="38" y1="30" x2="42" y2="30" stroke="#4ade80" stroke-width="2"/><polygon points="25,16 19,25 24,25 22,32 29,23 24,23" fill="#facc15"/>'
    ),
    isStackable: true,
    maxStack: 20,
    usablePlatform: 'WEB',
    price: 800,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'SPD',
    statBoostValue: 10,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'friendship_spray',
    name: 'Spray de Amistad',
    category: 'POTENCIADOR_PASEO',
    description: 'Duplica la ganancia de amistad por pasos durante 2.000 pasos en DGWalker.',
    iconUrl: createSvgIcon(
      '<rect x="19" y="8" width="10" height="6" rx="2" fill="#e2e8f0" stroke="#0369a1" stroke-width="2"/><rect x="15" y="15" width="18" height="24" rx="4" fill="#f472b6" stroke="#9d174d" stroke-width="2.5"/><path d="M24 23 C21 20 18 23 24 29 C30 23 27 20 24 23 Z" fill="#ffffff"/>'
    ),
    isStackable: true,
    maxStack: 10,
    usablePlatform: 'MOVIL',
    price: 300,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 2.0,
    walkDurationSteps: 2000,
    stepsToHatch: 0,
  },
  {
    itemId: 'egg_yellow_polkadot',
    name: 'Digihuevo Lunares Amarillos',
    category: 'HUEVO',
    description: 'Digihuevo equilibrado.',
    iconUrl: getEggImageUrl('yellow_polkadot.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 800,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 4500,
    hatchDurationMinutes: 300,
  },
  {
    itemId: 'egg_cyan_striped',
    name: 'Digihuevo Rayas Cian',
    category: 'HUEVO',
    description: 'Digihuevo ágil de línea Bestia equilibrada.',
    iconUrl: getEggImageUrl('cyan_striped.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 900,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_purple_swirled',
    name: 'Digihuevo Espiral Púrpura',
    category: 'HUEVO',
    description: 'Digihuevo místico.',
    iconUrl: getEggImageUrl('purple_swirled.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1200,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 6000,
    hatchDurationMinutes: 420,
  },
  {
    itemId: 'egg_white_sploch',
    name: 'Digihuevo Manchas Púrpura',
    category: 'HUEVO',
    description: 'Digihuevo veloz y astuto.',
    iconUrl: getEggImageUrl('white_sploch.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1100,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_magenta',
    name: 'Digihuevo Magenta',
    category: 'HUEVO',
    description: 'Digihuevo blindado.',
    iconUrl: getEggImageUrl('magenta.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1100,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5500,
    hatchDurationMinutes: 390,
  },
  {
    itemId: 'egg_red',
    name: 'Digihuevo Rojo',
    category: 'HUEVO',
    description: 'Digihuevo ardiente de fuerza bruta.',
    iconUrl: getEggImageUrl('red.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1000,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_yellow_triangle',
    name: 'Digihuevo Triángulo Amarillo',
    category: 'HUEVO',
    description: 'Digihuevo vital.',
    iconUrl: getEggImageUrl('yellow_triangle.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1000,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_half_half',
    name: 'Digihuevo Bicolor',
    category: 'HUEVO',
    description: 'Digihuevo dual.',
    iconUrl: getEggImageUrl('half_half.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1050,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5500,
    hatchDurationMinutes: 390,
  },
  {
    itemId: 'egg_sky_cloud',
    name: 'Digihuevo Nube Celeste',
    category: 'HUEVO',
    description: 'Digihuevo oceánico y gélido.',
    iconUrl: getEggImageUrl('sky_cloud.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1000,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_green_stripped',
    name: 'Digihuevo Rayas Verdes',
    category: 'HUEVO',
    description: 'Digihuevo silvestre.',
    iconUrl: getEggImageUrl('green_stripped.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1000,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 5000,
    hatchDurationMinutes: 360,
  },
  {
    itemId: 'egg_black_diamond',
    name: 'Digihuevo Diamante Negro',
    category: 'HUEVO',
    description: 'Digihuevo oscuro poco común.',
    iconUrl: getEggImageUrl('black_diamond.png'),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 1300,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 6500,
    hatchDurationMinutes: 450,
  },
  {
    itemId: 'accessory_glasses',
    name: 'Gafas de Aventurero',
    category: 'ACCESORIO',
    description: 'Las emblemáticas gafas de líder de los Niños Elegidos. Un accesorio legendario.',
    iconUrl: createSvgIcon(
      '<rect x="8" y="18" width="13" height="12" rx="3" fill="#0284c7" stroke="#eab308" stroke-width="2.5"/><rect x="27" y="18" width="13" height="12" rx="3" fill="#0284c7" stroke="#eab308" stroke-width="2.5"/><rect x="21" y="22" width="6" height="4" fill="#eab308"/><line x1="3" y1="24" x2="8" y2="24" stroke="#475569" stroke-width="3"/><line x1="40" y1="24" x2="45" y2="24" stroke="#475569" stroke-width="3"/>'
    ),
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 300,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 25,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'accessory_pirate_hat',
    name: 'Sombrero Pirata',
    category: 'ACCESORIO',
    description: 'Gorro tricornio con pluma roja para vestir a tu Digimon con estilo corsario.',
    iconUrl: createSvgIcon(
      '<path d="M8 32 Q24 22 40 32 L36 22 Q24 16 12 22 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="2"/><circle cx="24" cy="24" r="3" fill="#ffffff"/><path d="M26 14 Q34 8 38 12" stroke="#ef4444" stroke-width="3" fill="none"/>'
    ),
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 350,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 20,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'accessory_crown',
    name: 'Corona Digital',
    category: 'ACCESORIO',
    description: 'Corona dorada adornada con gemas digitales del DigiMundo.',
    iconUrl: createSvgIcon(
      '<polygon points="10,30 14,16 20,24 24,13 28,24 34,16 38,30" fill="#fbbf24" stroke="#92400e" stroke-width="2.5"/><rect x="10" y="30" width="28" height="6" rx="2" fill="#d97706" stroke="#92400e" stroke-width="2"/><circle cx="24" cy="24" r="2.5" fill="#38bdf8"/>'
    ),
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 450,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 25,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'accessory_cape',
    name: 'Capa Real',
    category: 'ACCESORIO',
    description: 'Capa carmesí con broche dorado para Digimons de alto rango.',
    iconUrl: createSvgIcon(
      '<path d="M14 14 L34 14 L40 38 Q24 42 8 38 Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5"/><circle cx="24" cy="16" r="3" fill="#fbbf24"/>'
    ),
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 400,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 20,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'mega_founder_chest',
    name: 'Cofre Supremo del Mundo Digital',
    category: 'MEGA_OFERTA',
    description:
      'Oferta especial: 1 Digihuevo Rojo, 15 Poción de Salud, 15 Poción de Energía SP, 10 Chip de Ataque +10, 5 Spray de Amistad, 25 Carne Gigante, 30 Manzana Digi, 30 Pescado Digi, Gafas de Aventurero y Sombrero Pirata.',
    iconUrl: createSvgIcon(
      '<rect x="6" y="18" width="36" height="22" rx="4" fill="#b45309" stroke="#fbbf24" stroke-width="2.5"/><path d="M6 20 Q24 10 42 20 Z" fill="#d97706" stroke="#fbbf24" stroke-width="2.5"/><rect x="20" y="21" width="8" height="10" rx="2" fill="#38bdf8" stroke="#fef08a" stroke-width="2"/><polygon points="24,6 26,11 31,11 27,14 28,19 24,16 20,19 21,14 17,11 22,11" fill="#fde047"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 1000,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'egg_red', quantity: 1 },
      { itemId: 'potion_hp', quantity: 15 },
      { itemId: 'potion_sp', quantity: 15 },
      { itemId: 'chip_atk_10', quantity: 10 },
      { itemId: 'friendship_spray', quantity: 5 },
      { itemId: 'meat_giant', quantity: 25 },
      { itemId: 'apple_digital', quantity: 30 },
      { itemId: 'fish_digital', quantity: 30 },
      { itemId: 'accessory_glasses', quantity: 1 },
      { itemId: 'accessory_pirate_hat', quantity: 1 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_farmer_starter',
    name: 'Paquete del granjero principiante',
    category: 'PAQUETE_INICIO',
    description: 'Incluye 10 Carnes Gigantes, 15 Manzanas Digi y 20 Pescados Digi.',
    iconUrl: createSvgIcon(
      '<rect x="9" y="18" width="30" height="21" rx="3" fill="#b45309" stroke="#78350f" stroke-width="2.5"/><ellipse cx="18" cy="17" rx="7" ry="5" fill="#e05353" stroke="#8a1818" stroke-width="2"/><circle cx="29" cy="16" r="6" fill="#e53935" stroke="#7f1d1d" stroke-width="2"/><line x1="9" y1="26" x2="39" y2="26" stroke="#fde68a" stroke-width="2"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 250,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'meat_giant', quantity: 10 },
      { itemId: 'apple_digital', quantity: 15 },
      { itemId: 'fish_digital', quantity: 20 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_collector_starter',
    name: 'Paquete del coleccionista principiante',
    category: 'PAQUETE_INICIO',
    description: 'Incluye unas Gafas de Aventurero y un Sombrero Pirata.',
    iconUrl: createSvgIcon(
      '<rect x="8" y="19" width="32" height="20" rx="4" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/><rect x="13" y="13" width="9" height="8" rx="2" fill="#0284c7" stroke="#eab308" stroke-width="2"/><rect x="26" y="13" width="9" height="8" rx="2" fill="#0284c7" stroke="#eab308" stroke-width="2"/><circle cx="24" cy="29" r="3" fill="#fbbf24"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 150,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'accessory_glasses', quantity: 1 },
      { itemId: 'accessory_pirate_hat', quantity: 1 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_general_starter',
    name: 'Paquete general del principiante',
    category: 'PAQUETE_INICIO',
    description: 'Incluye 5 Poción de Salud, 5 Poción de Energía SP, 5 Chip de Ataque +10, 5 Carnes Gigantes, 7 Manzanas Digi y 10 Pescados Digi.',
    iconUrl: createSvgIcon(
      '<rect x="8" y="14" width="32" height="25" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><path d="M8 22 L40 22" stroke="#38bdf8" stroke-width="2"/><circle cx="17" cy="30" r="4" fill="#22c55e"/><circle cx="24" cy="30" r="4" fill="#3b82f6"/><circle cx="31" cy="30" r="4" fill="#f43f5e"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 500,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'potion_hp', quantity: 5 },
      { itemId: 'potion_sp', quantity: 5 },
      { itemId: 'chip_atk_10', quantity: 5 },
      { itemId: 'meat_giant', quantity: 5 },
      { itemId: 'apple_digital', quantity: 7 },
      { itemId: 'fish_digital', quantity: 10 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_digimon_incubator',
    name: 'Pack Incubadora Elemental',
    category: 'PAQUETE_DIGIMON',
    description: '1 Digihuevo Rojo, 5 Poción de Salud, 5 Carne Gigante y 2 Spray de Amistad.',
    iconUrl: createSvgIcon(
      '<rect x="11" y="9" width="26" height="30" rx="10" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2.5"/><ellipse cx="24" cy="25" rx="8" ry="10" fill="#dc2626" stroke="#fde047" stroke-width="2"/><rect x="13" y="36" width="22" height="4" rx="2" fill="#94a3b8"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 350,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'egg_red', quantity: 1 },
      { itemId: 'potion_hp', quantity: 5 },
      { itemId: 'meat_giant', quantity: 5 },
      { itemId: 'friendship_spray', quantity: 2 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_digimon_express',
    name: 'Pack Crianza Express',
    category: 'PAQUETE_DIGIMON',
    description: '3 Spray de Amistad, 10 Carne Gigante, 10 Manzana Digi y 5 Poción de Energía SP.',
    iconUrl: createSvgIcon(
      '<rect x="9" y="15" width="30" height="24" rx="5" fill="#166534" stroke="#4ade80" stroke-width="2.5"/><polygon points="26,18 20,27 25,27 23,35 30,25 25,25" fill="#fde047"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 280,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'friendship_spray', quantity: 3 },
      { itemId: 'meat_giant', quantity: 10 },
      { itemId: 'apple_digital', quantity: 10 },
      { itemId: 'potion_sp', quantity: 5 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_digimon_master',
    name: 'Pack Maestro Domador',
    category: 'PAQUETE_DIGIMON',
    description: '1 Digihuevo Rojo, 1 Digihuevo Nube Celeste, 10 Chip de Ataque +10 y 10 Poción de Salud.',
    iconUrl: createSvgIcon(
      '<ellipse cx="18" cy="25" rx="9" ry="12" fill="#dc2626" stroke="#fde047" stroke-width="2"/><ellipse cx="30" cy="25" rx="9" ry="12" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 650,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'egg_red', quantity: 1 },
      { itemId: 'egg_sky_cloud', quantity: 1 },
      { itemId: 'chip_atk_10', quantity: 10 },
      { itemId: 'potion_hp', quantity: 10 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_resources_medical',
    name: 'Lote Médico de Emergencia',
    category: 'PAQUETE_RECURSOS',
    description: '15 Poción de Salud y 15 Poción de Energía SP.',
    iconUrl: createSvgIcon(
      '<rect x="8" y="14" width="32" height="24" rx="4" fill="#f8fafc" stroke="#ef4444" stroke-width="2.5"/><rect x="21" y="19" width="6" height="14" fill="#ef4444"/><rect x="17" y="23" width="14" height="6" fill="#ef4444"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 180,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'potion_hp', quantity: 15 },
      { itemId: 'potion_sp', quantity: 15 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_resources_chips',
    name: 'Kit de Sobrecarga (Stats)',
    category: 'PAQUETE_RECURSOS',
    description: '8 Chip de Ataque +10, 8 Chip de Defensa +10 y 8 Chip de Velocidad +10.',
    iconUrl: createSvgIcon(
      '<rect x="7" y="14" width="14" height="14" rx="2" fill="#0f172a" stroke="#f43f5e" stroke-width="2"/><rect x="27" y="14" width="14" height="14" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><rect x="17" y="24" width="14" height="14" rx="2" fill="#0f172a" stroke="#4ade80" stroke-width="2"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 320,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'chip_atk_10', quantity: 8 },
      { itemId: 'chip_def_10', quantity: 8 },
      { itemId: 'chip_spd_10', quantity: 8 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_resources_expedition',
    name: 'Suministro de Expedición',
    category: 'PAQUETE_RECURSOS',
    description: '6 Spray de Amistad, 10 Poción de Energía SP y 10 Manzana Digi.',
    iconUrl: createSvgIcon(
      '<rect x="12" y="14" width="24" height="25" rx="6" fill="#0369a1" stroke="#7dd3fc" stroke-width="2.5"/><path d="M18 14 L18 10 Q24 7 30 10 L30 14" fill="none" stroke="#eab308" stroke-width="2.5"/><circle cx="24" cy="26" r="4" fill="#fbbf24"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 220,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'friendship_spray', quantity: 6 },
      { itemId: 'potion_sp', quantity: 10 },
      { itemId: 'apple_digital', quantity: 10 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_farmer_pantry',
    name: 'Despensa del Granjero',
    category: 'PAQUETE_GRANJERO',
    description: '25 Carne Gigante, 30 Manzana Digi y 35 Pescado Digi.',
    iconUrl: createSvgIcon(
      '<ellipse cx="24" cy="32" rx="15" ry="8" fill="#92400e" stroke="#451a03" stroke-width="2.5"/><rect x="9" y="18" width="30" height="14" fill="#b45309" stroke="#451a03" stroke-width="2.5"/><ellipse cx="24" cy="18" rx="15" ry="6" fill="#d97706" stroke="#451a03" stroke-width="2"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 350,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'meat_giant', quantity: 25 },
      { itemId: 'apple_digital', quantity: 30 },
      { itemId: 'fish_digital', quantity: 35 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_farmer_banquet',
    name: 'Banquete Real de la Granja',
    category: 'PAQUETE_GRANJERO',
    description: '50 Carne Gigante, 50 Manzana Digi, 50 Pescado Digi y 10 Spray de Amistad.',
    iconUrl: createSvgIcon(
      '<ellipse cx="24" cy="31" rx="18" ry="7" fill="#fde047" stroke="#a16207" stroke-width="2.5"/><ellipse cx="20" cy="24" rx="9" ry="6" fill="#e05353" stroke="#8a1818" stroke-width="2"/><circle cx="30" cy="24" r="6" fill="#e53935" stroke="#7f1d1d" stroke-width="2"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 600,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'meat_giant', quantity: 50 },
      { itemId: 'apple_digital', quantity: 50 },
      { itemId: 'fish_digital', quantity: 50 },
      { itemId: 'friendship_spray', quantity: 10 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_collector_explorer',
    name: 'Set Explorador Veterano',
    category: 'PAQUETE_COLECCIONISTA',
    description: '1 Gafas de Aventurero, 1 Sombrero Pirata y 1 Capa Real.',
    iconUrl: createSvgIcon(
      '<path d="M10 32 Q24 22 38 32 L34 20 Q24 14 14 20 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/><rect x="14" y="24" width="8" height="6" rx="2" fill="#0284c7" stroke="#eab308" stroke-width="1.5"/><rect x="26" y="24" width="8" height="6" rx="2" fill="#0284c7" stroke="#eab308" stroke-width="1.5"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 250,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'accessory_glasses', quantity: 1 },
      { itemId: 'accessory_pirate_hat', quantity: 1 },
      { itemId: 'accessory_cape', quantity: 1 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_collector_royal',
    name: 'Set Realeza Digital',
    category: 'PAQUETE_COLECCIONISTA',
    description: '1 Corona Digital y 1 Capa Real.',
    iconUrl: createSvgIcon(
      '<polygon points="10,30 14,16 20,24 24,13 28,24 34,16 38,30" fill="#fbbf24" stroke="#92400e" stroke-width="2.5"/><rect x="10" y="30" width="28" height="6" rx="2" fill="#d97706" stroke="#92400e" stroke-width="2"/><circle cx="24" cy="24" r="2.5" fill="#38bdf8"/>'
    ),
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'WEB',
    price: 300,
    currencyType: 'PREMIUM',
    bundleItems: [
      { itemId: 'accessory_crown', quantity: 1 },
      { itemId: 'accessory_cape', quantity: 1 },
    ],
    hungerRestored: 0,
    friendshipGain: 0,
    fatigueRestored: 0,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
];

const EGG_POOLS_SEED: Array<{ eggItemId: string; speciesId: string; weight: number }> = [
  { eggItemId: 'egg_yellow_polkadot', speciesId: 'botamon', weight: 20 },
  { eggItemId: 'egg_yellow_polkadot', speciesId: 'chibickmon', weight: 20 },
  { eggItemId: 'egg_yellow_polkadot', speciesId: 'koromon', weight: 20 },
  { eggItemId: 'egg_yellow_polkadot', speciesId: 'tokomon', weight: 20 },
  { eggItemId: 'egg_yellow_polkadot', speciesId: 'kekkomon', weight: 20 },

  { eggItemId: 'egg_cyan_striped', speciesId: 'fusamon', weight: 20 },
  { eggItemId: 'egg_cyan_striped', speciesId: 'puwamon', weight: 20 },
  { eggItemId: 'egg_cyan_striped', speciesId: 'bowmon', weight: 20 },
  { eggItemId: 'egg_cyan_striped', speciesId: 'wanyamon', weight: 20 },
  { eggItemId: 'egg_cyan_striped', speciesId: 'pinamon', weight: 20 },

  { eggItemId: 'egg_purple_swirled', speciesId: 'puttimon', weight: 20 },
  { eggItemId: 'egg_purple_swirled', speciesId: 'pafumon', weight: 20 },
  { eggItemId: 'egg_purple_swirled', speciesId: 'pupumon', weight: 20 },
  { eggItemId: 'egg_purple_swirled', speciesId: 'culumon', weight: 20 },
  { eggItemId: 'egg_purple_swirled', speciesId: 'chicchimon', weight: 20 },

  { eggItemId: 'egg_white_sploch', speciesId: 'keemon', weight: 20 },
  { eggItemId: 'egg_white_sploch', speciesId: 'pusumon', weight: 20 },
  { eggItemId: 'egg_white_sploch', speciesId: 'yarmon', weight: 15 },
  { eggItemId: 'egg_white_sploch', speciesId: 'kyaromon', weight: 15 },
  { eggItemId: 'egg_white_sploch', speciesId: 'pusurimon', weight: 15 },
  { eggItemId: 'egg_white_sploch', speciesId: 'babydmon', weight: 15 },

  { eggItemId: 'egg_magenta', speciesId: 'cotsucomon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'sakumon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'bombmon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'kakkinmon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'sakuttomon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'kozenimon', weight: 15 },
  { eggItemId: 'egg_magenta', speciesId: 'pickmon_silver', weight: 10 },

  { eggItemId: 'egg_red', speciesId: 'petitmon', weight: 20 },
  { eggItemId: 'egg_red', speciesId: 'curimon', weight: 20 },
  { eggItemId: 'egg_red', speciesId: 'fufumon', weight: 15 },
  { eggItemId: 'egg_red', speciesId: 'gurimon', weight: 15 },
  { eggItemId: 'egg_red', speciesId: 'fluffymon', weight: 15 },
  { eggItemId: 'egg_red', speciesId: 'sunmon', weight: 15 },

  { eggItemId: 'egg_yellow_triangle', speciesId: 'punimon', weight: 20 },
  { eggItemId: 'egg_yellow_triangle', speciesId: 'kekomon', weight: 15 },
  { eggItemId: 'egg_yellow_triangle', speciesId: 'culumon', weight: 20 },
  { eggItemId: 'egg_yellow_triangle', speciesId: 'koromon', weight: 20 },
  { eggItemId: 'egg_yellow_triangle', speciesId: 'budmon', weight: 15 },
  { eggItemId: 'egg_yellow_triangle', speciesId: 'hiyarimon', weight: 10 },

  { eggItemId: 'egg_half_half', speciesId: 'pupumon', weight: 20 },
  { eggItemId: 'egg_half_half', speciesId: 'bombmon_nanomon', weight: 15 },
  { eggItemId: 'egg_half_half', speciesId: 'moonmon', weight: 20 },
  { eggItemId: 'egg_half_half', speciesId: 'kyokyomon', weight: 20 },
  { eggItemId: 'egg_half_half', speciesId: 'negamon', weight: 15 },
  { eggItemId: 'egg_half_half', speciesId: 'pickmon_nanomon', weight: 10 },

  { eggItemId: 'egg_sky_cloud', speciesId: 'bubbmon', weight: 25 },
  { eggItemId: 'egg_sky_cloud', speciesId: 'pitchimon', weight: 25 },
  { eggItemId: 'egg_sky_cloud', speciesId: 'hiyarimon', weight: 20 },
  { eggItemId: 'egg_sky_cloud', speciesId: 'babydmon', weight: 15 },
  { eggItemId: 'egg_sky_cloud', speciesId: 'tokomon', weight: 15 },

  { eggItemId: 'egg_green_stripped', speciesId: 'leafmon', weight: 25 },
  { eggItemId: 'egg_green_stripped', speciesId: 'yolkmon', weight: 20 },
  { eggItemId: 'egg_green_stripped', speciesId: 'budmon', weight: 25 },
  { eggItemId: 'egg_green_stripped', speciesId: 'kyaromon', weight: 15 },
  { eggItemId: 'egg_green_stripped', speciesId: 'kodokugumon_baby', weight: 15 },

  { eggItemId: 'egg_black_diamond', speciesId: 'kuramon', weight: 25 },
  { eggItemId: 'egg_black_diamond', speciesId: 'pagumon', weight: 20 },
  { eggItemId: 'egg_black_diamond', speciesId: 'tsumemon', weight: 20 },
  { eggItemId: 'egg_black_diamond', speciesId: 'arkadimon_baby', weight: 15 },
  { eggItemId: 'egg_black_diamond', speciesId: 'negamon', weight: 10 },
  { eggItemId: 'egg_black_diamond', speciesId: 'kodokugumon_baby', weight: 10 },
];

function toCloudinaryName(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/_+(?=\.[^.]+$)/, '');
}

function getSpriteUrl(rawPath: string): string {
  const filename = path.basename(rawPath);
  return `${CLOUDINARY_BASE_URL}/${toCloudinaryName(filename)}`;
}

function getFullImageUrl(rawPath?: string | null): string | null {
  if (!rawPath) return null;

  const parts = rawPath.split('/');
  const filename = parts.pop();
  const folder = parts.join('/').replace('img/', 'DGImages/');

  return `${CLOUDINARY_BASE_URL}/${folder}/${toCloudinaryName(filename!)}`;
}

function getEggImageUrl(filename: string): string {
  const prefix = EGG_CLOUDINARY_FOLDER.replace(/^\/+|\/+$/g, '');
  return `${CLOUDINARY_BASE_URL}/${prefix}/${filename}`;
}

function selectSeedSpecies(species: PreparedSpecies[]): PreparedSpecies[] {
  if (species.length < SEED_DIGIMON_COUNT) {
    throw new Error(
      `El dataset debe tener al menos ${SEED_DIGIMON_COUNT} especies para la cuenta.`
    );
  }

  const facets = ['generation', 'attribute', 'type'] as const;
  const covered: Record<(typeof facets)[number], Set<string>> = {
    generation: new Set(),
    attribute: new Set(),
    type: new Set(),
  };
  const remaining = [...species];
  const selected: PreparedSpecies[] = [];

  while (selected.length < SEED_DIGIMON_COUNT) {
    let bestIndex = 0;
    let bestScore = -1;

    remaining.forEach((candidate, index) => {
      const score = facets.reduce((total, facet) => {
        const value = candidate[facet].trim();
        if (!value || covered[facet].has(value)) return total;
        const weight = facet === 'generation' ? 100 : facet === 'type' ? 10 : 2;
        return total + weight;
      }, 0);

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    const [chosen] = remaining.splice(bestIndex, 1);
    selected.push(chosen);
    for (const facet of facets) {
      covered[facet].add(chosen[facet].trim());
    }
  }

  return selected;
}

async function main() {
  const dataFilePath = path.join(__dirname, 'digimons_data.json');
  console.log(`Cargando dataset desde ${dataFilePath}...`);

  const rawData = fs.readFileSync(dataFilePath, 'utf-8');
  const data: PreparedData = JSON.parse(rawData);

  const existingSeedUser = await prisma.user.findUnique({
    where: { email: SEED_USER_EMAIL },
  });
  if (existingSeedUser) {
    await prisma.userDigimon.deleteMany({
      where: { userId: existingSeedUser.id },
    });
  }

  console.log('Limpiando catálogo previo...');
  await prisma.evolutionPath.deleteMany();

  console.log(`Insertando ${data.species.length} especies con URLs de Cloudinary...`);
  const speciesData = data.species.map((s) => ({
    speciesId: s.species_id,
    name: s.name,
    generation: s.generation,
    attribute: s.attribute,
    type: s.type,
    spriteUrl: getSpriteUrl(s.sprite_url),
    fullImageUrl: getFullImageUrl(s.full_image_url),
    baseHp: s.base_hp,
    baseSp: s.base_sp,
    baseAtk: s.base_atk,
    baseDef: s.base_def,
    baseInt: s.base_int,
    baseSpi: s.base_spi,
    baseSpd: s.base_spd,
    description: s.description || null,
  }));

  const BATCH_SIZE = 5;
  for (let i = 0; i < speciesData.length; i += BATCH_SIZE) {
    const batch = speciesData.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((species) =>
        prisma.digimonSpecies.upsert({
          where: { speciesId: species.speciesId },
          update: species,
          create: species,
        })
      )
    );
  }
  await prisma.digimonSpecies.deleteMany({
    where: {
      speciesId: { notIn: speciesData.map((species) => species.speciesId) },
      userDigimons: { none: {} },
    },
  });
  console.log('Especies insertadas.');

  console.log(`Insertando ${data.evolution_paths.length} rutas de evolución...`);
  const evoData = data.evolution_paths.map((e) => ({
    id: e.id,
    fromSpeciesId: e.from_species_id,
    toSpeciesId: e.to_species_id,
    minLevel: e.min_level,
    minFriendship: e.min_friendship,
    minHp: e.min_hp,
    minSp: e.min_sp,
    minAtk: e.min_atk,
    minDef: e.min_def,
    minInt: e.min_int,
    minSpi: e.min_spi,
    minSpd: e.min_spd,
    requiredItemId: e.required_item_id || null,
  }));

  const EVO_BATCH_SIZE = 200;
  for (let i = 0; i < evoData.length; i += EVO_BATCH_SIZE) {
    const batch = evoData.slice(i, i + EVO_BATCH_SIZE);
    await prisma.evolutionPath.createMany({
      data: batch,
      skipDuplicates: true,
    });
  }
  console.log('Rutas de evolución insertadas.');

  console.log(`Insertando ${INITIAL_ITEMS.length} items en items_catalog...`);
  await prisma.item.deleteMany({
    where: { itemId: { in: ['egg_fire', 'egg_water'] } },
  });
  for (const item of INITIAL_ITEMS) {
    const itemData = {
      ...item,
      bundleItems: item.bundleItems ?? Prisma.DbNull,
    };
    await prisma.item.upsert({
      where: { itemId: item.itemId },
      update: itemData,
      create: itemData,
    });
  }

  const seedUser = await prisma.user.upsert({
    where: { email: SEED_USER_EMAIL },
    update: { username: SEED_USERNAME },
    create: {
      email: SEED_USER_EMAIL,
      username: SEED_USERNAME,
    },
  });
  await prisma.credential.upsert({
    where: {
      userId_provider: { userId: seedUser.id, provider: 'local' },
    },
    update: { secret: SEED_PASSWORD_HASH },
    create: {
      userId: seedUser.id,
      provider: 'local',
      secret: SEED_PASSWORD_HASH,
    },
  });

  const seedSpecies = selectSeedSpecies(data.species);
  await prisma.userDigimon.createMany({
    data: seedSpecies.map((species) => ({
      userId: seedUser.id,
      speciesId: species.species_id,
      nickname: null,
      level: 10,
      friendship: 50,
      baseHp: species.base_hp,
      baseSp: species.base_sp,
      baseAtk: species.base_atk,
      baseDef: species.base_def,
      baseInt: species.base_int,
      baseSpi: species.base_spi,
      baseSpd: species.base_spd,
      npHp: 15,
      npSp: 15,
      npAtk: 15,
      npDef: 15,
      npInt: 15,
      npSpi: 15,
      npSpd: 15,
    })),
  });

  for (const item of INITIAL_ITEMS) {
    if (item.bundleItems !== null) continue;
    await prisma.userInventory.upsert({
      where: {
        userId_itemId: { userId: seedUser.id, itemId: item.itemId },
      },
      update: { quantity: Math.min(item.maxStack, 10) },
      create: {
        userId: seedUser.id,
        itemId: item.itemId,
        quantity: Math.min(item.maxStack, 10),
      },
    });
  }

  for (const poolEntry of EGG_POOLS_SEED) {
  await prisma.eggPool.upsert({
    where: {
      eggItemId_speciesId: {
        eggItemId: poolEntry.eggItemId,
        speciesId: poolEntry.speciesId,
      },
    },
    update: { weight: poolEntry.weight },
    create: poolEntry,
  });
}

  console.log(
    `Usuario ${SEED_USERNAME} creado con ${seedSpecies.length} Digimons y todos los objetos del catálogo.`
  );
  console.log('Seed finalizado.');
}

main()
  .catch((e) => {
    console.error('Error durante el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
