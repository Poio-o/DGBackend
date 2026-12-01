import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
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

const INITIAL_ITEMS = [
  {
    itemId: 'meat_giant',
    name: 'Carne Gigante',
    category: 'COMIDA',
    description: 'Carne jugosa del Digimundo. Restaura 40 puntos de hambre y otorga +5 de amistad.',
    iconUrl: `${CLOUDINARY_BASE_URL}/DGImages/Items/giant_meat.png`,
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 100,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 40,
    friendshipGain: 5,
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
    name: 'Manzana Digital',
    category: 'COMIDA',
    description: 'Fruta silvestre refrescante. Restaura 20 de hambre y reduce 10 puntos de cansancio.',
    iconUrl: `${CLOUDINARY_BASE_URL}/DGImages/Items/digital_apple.png`,
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 50,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 20,
    friendshipGain: 2,
    fatigueRestored: 10,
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
    iconUrl: `${CLOUDINARY_BASE_URL}/DGImages/Items/chip_atk.png`,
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
    itemId: 'friendship_spray',
    name: 'Spray de Amistad',
    category: 'POTENCIADOR_PASEO',
    description: 'Duplica la ganancia de amistad por pasos durante 2.000 pasos en DGWalker.',
    iconUrl: `${CLOUDINARY_BASE_URL}/DGImages/Items/friendship_spray.png`,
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
    itemId: 'egg_fire',
    name: 'Digihuevo de Fuego',
    category: 'HUEVO',
    description: 'Huevo caliente al tacto. Eclosiona tras caminar 5.000 pasos en DGWalker.',
    iconUrl: `${CLOUDINARY_BASE_URL}/DGImages/Items/fire_egg.png`,
    isStackable: false,
    maxStack: 1,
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
  },
  {
    itemId: 'fish_digital',
    name: 'Pescado Digi',
    category: 'COMIDA',
    description: 'Pescado fresco del Mar de Red. Restaura 25 puntos de hambre.',
    iconUrl: '/assets/shop/fish_digital.png',
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 40,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 25,
    friendshipGain: 3,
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
    description: 'Recupera energía vital y reduce 25 puntos de fatiga.',
    iconUrl: '/assets/shop/potion_hp.png',
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 120,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 5,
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
    description: 'Bebida energética digital. Reduce 35 puntos de fatiga.',
    iconUrl: '/assets/shop/potion_sp.png',
    isStackable: true,
    maxStack: 99,
    usablePlatform: 'AMBAS',
    price: 120,
    currencyType: 'FREE',
    bundleItems: null,
    hungerRestored: 0,
    friendshipGain: 3,
    fatigueRestored: 35,
    weightChange: 0,
    statBoostType: 'NINGUNA',
    statBoostValue: 0,
    walkMultiplier: 1.0,
    walkDurationSteps: 0,
    stepsToHatch: 0,
  },
  {
    itemId: 'chip_atk_10',
    name: 'Chip de Ataque +10',
    category: 'CHIP_STATS',
    description: 'Módulo avanzado que aumenta permanentemente +10 de Ataque (ATK).',
    iconUrl: '/assets/shop/chip_atk_10.png',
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
    itemId: 'accessory_glasses',
    name: 'Gafas de Aventurero',
    category: 'ACCESORIO',
    description: 'Gafas clásicas de explorador del Mundo Digital.',
    iconUrl: '/assets/shop/accessory_glasses.png',
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 300,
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
    stepsToHatch: 0,
  },
  {
    itemId: 'accessory_pirate_hat',
    name: 'Gorro Pirata',
    category: 'ACCESORIO',
    description: 'Sombrero pirata para personalizar a tu Digimon.',
    iconUrl: '/assets/shop/accessory_pirate_hat.png',
    isStackable: false,
    maxStack: 1,
    usablePlatform: 'AMBAS',
    price: 350,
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
    stepsToHatch: 0,
  },
  {
    itemId: 'pack_farmer_starter',
    name: 'Paquete del granjero principiante',
    category: 'PAQUETE_INICIO',
    description: 'Incluye 10 Carnes Gigantes, 15 Manzanas Digi y 20 Pescados Digi.',
    iconUrl: '/assets/shop/pack_farmer_starter.png',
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
    description: 'Incluye unas Gafas de Aventurero y un Gorro Pirata.',
    iconUrl: '/assets/shop/pack_collector_starter.png',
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
    iconUrl: '/assets/shop/pack_general_starter.png',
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

  const BATCH_SIZE = 100;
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
  for (const item of INITIAL_ITEMS) {
    await prisma.item.upsert({
      where: { itemId: item.itemId },
      update: item,
      create: item,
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
    if (item.category === 'PAQUETE_INICIO') continue;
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
