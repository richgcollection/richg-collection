/**
 * Seeds the delivery zones customers pick at checkout, each with the areas it
 * covers. The regions list the main towns of their counties, so a customer
 * (or the WhatsApp bot) can find "Nakuru" under "The Rift Valley Region".
 *
 * Without --replace: only creates zones that are missing; an existing zone's
 * price and areas are never overwritten, so prices set in the admin stay.
 * With --replace: also deletes every rate that isn't one of these zones (the
 * old per-town list). Past orders keep their delivery fee and town as saved.
 *
 * Prices start as placeholders: set the real ones in Admin → Delivery Zones.
 *
 * Usage: npm run seed:zones                 (dry run: prints the plan)
 *        npm run seed:zones -- --apply      (create missing zones)
 *        npm run seed:zones -- --apply --replace
 */
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

/** Rate for "Other" (places outside every zone). Kept if it already exists. */
const DEFAULT_RATE_KES = 500

// Main towns per county, grouped into the regions customers pick from.
const REGIONS: Record<string, Record<string, string[]>> = {
  'The Central Region': {
    Nyandarua: ['Ol Kalou', 'Nyahururu', 'Engineer', 'Ol Joro Orok'],
    Nyeri: ['Nyeri', 'Karatina', 'Othaya', 'Mukurweini'],
    Kirinyaga: ['Kerugoya', 'Kutus', 'Sagana'],
    "Murang'a": ["Murang'a", 'Kenol', 'Kangema', 'Kandara'],
    // Kiambu Town, Ruiru and Juja are in the Nairobi zones.
    Kiambu: ['Thika', 'Limuru', 'Kikuyu'],
  },
  'The Coastal Region': {
    Mombasa: ['Mombasa', 'Nyali', 'Bamburi', 'Likoni'],
    Kwale: ['Kwale', 'Ukunda', 'Diani', 'Msambweni'],
    Kilifi: ['Kilifi', 'Malindi', 'Watamu', 'Mtwapa'],
    'Tana River': ['Hola', 'Garsen', 'Bura'],
    Lamu: ['Lamu', 'Mokowe', 'Faza'],
    'Taita-Taveta': ['Voi', 'Taveta', 'Wundanyi', 'Mwatate'],
  },
  'The Eastern Region': {
    Marsabit: ['Marsabit', 'Moyale', 'North Horr'],
    Isiolo: ['Isiolo', 'Merti'],
    Meru: ['Meru', 'Nkubu', 'Maua', 'Timau'],
    'Tharaka-Nithi': ['Chuka', 'Marimanti', 'Chogoria'],
    Embu: ['Embu', 'Runyenjes', 'Siakago'],
    Kitui: ['Kitui', 'Mwingi', 'Mutomo'],
    // Athi River is in Zone 5.
    Machakos: ['Machakos', 'Kangundo', 'Mwala'],
    Makueni: ['Wote', 'Emali', 'Kibwezi', 'Mtito Andei'],
  },
  'The North Eastern Region': {
    Garissa: ['Garissa', 'Dadaab', 'Masalani'],
    Wajir: ['Wajir', 'Habaswein'],
    Mandera: ['Mandera', 'El Wak', 'Rhamu'],
  },
  'The Nyanza Region': {
    Siaya: ['Siaya', 'Bondo', 'Ugunja'],
    Kisumu: ['Kisumu', 'Ahero', 'Muhoroni', 'Maseno'],
    'Homa Bay': ['Homa Bay', 'Mbita', 'Kendu Bay'],
    Migori: ['Migori', 'Awendo', 'Rongo', 'Isebania'],
    Kisii: ['Kisii', 'Ogembo', 'Suneka'],
    Nyamira: ['Nyamira', 'Keroka'],
  },
  'The Rift Valley Region': {
    Turkana: ['Lodwar', 'Lokichogio', 'Kakuma'],
    'West Pokot': ['Kapenguria', 'Makutano', 'Chepareria'],
    Samburu: ['Maralal', 'Baragoi'],
    'Trans Nzoia': ['Kitale', 'Endebess', 'Kiminini'],
    'Uasin Gishu': ['Eldoret', 'Turbo', 'Moiben'],
    'Elgeyo-Marakwet': ['Iten', 'Kapsowar', 'Chebiemit'],
    Nandi: ['Kapsabet', 'Nandi Hills', 'Mosoriot'],
    Baringo: ['Kabarnet', 'Eldama Ravine', 'Marigat'],
    Laikipia: ['Nanyuki', 'Rumuruti'],
    Nakuru: ['Nakuru', 'Naivasha', 'Molo', 'Gilgil', 'Njoro'],
    Narok: ['Narok', 'Kilgoris', 'Ololulunga'],
    // Kitengela and Ngong are in Zone 5.
    Kajiado: ['Kajiado', 'Namanga'],
    Kericho: ['Kericho', 'Litein', 'Sosiot'],
    Bomet: ['Bomet', 'Sotik', 'Longisa'],
  },
  'The Western Region': {
    Kakamega: ['Kakamega', 'Mumias', 'Butere', 'Malava'],
    Vihiga: ['Mbale', 'Luanda', 'Chavakali'],
    Bungoma: ['Bungoma', 'Webuye', 'Kimilili'],
    Busia: ['Busia', 'Malaba', 'Nambale'],
  },
}

const regionAreas = (counties: Record<string, string[]>) =>
  [...new Set(Object.entries(counties).flatMap(([county, towns]) => [...towns, `${county} County`]))].join(', ')

const ZONES: { town: string; rateKes: number; areas: string | null }[] = [
  { town: 'Nairobi CBD', rateKes: 200, areas: null },
  { town: 'Diaspora (Kitengela via Rembo)', rateKes: 300, areas: null },
  {
    town: 'Zone 1',
    rateKes: 350,
    areas:
      'Baba Dogo, Lucky Summer, Allsops, Mathare, Kiamaiko, Survey, Kariobangi, Huruma, Roasters, Garden City, Mirema, Roysambu',
  },
  {
    town: 'Zone 2',
    rateKes: 450,
    areas:
      'Pangani, City Stadium, Upperhill, State House, Kilimani, Westlands, Parklands, Kasarani, Mwiki, Kayole, Umoja, Joska, Komarocks',
  },
  {
    town: 'Zone 3',
    rateKes: 550,
    areas:
      'Kahawa Sukari, Kahawa Wendani, Githurai 45, Githurai 44, Kamiti Rd, Fedha, Nyayo Est., JKIA, Old Mombasa Rd, Imara Daima, Mombasa Road, South C, South B, Madaraka, Mbagathi Rd, Kenyatta Mkt, Langata, Junction Mall, Kawangware, Kangemi, Red Line, Ruaka, Fourways Junction, Kiambu Road',
  },
  {
    town: 'Zone 4',
    rateKes: 800,
    areas:
      'Karen, Kiambu Town, Dagoretti Market, Syokimau, Mlolongo, Sabaki, Utawala, Karen B (Kerarapon), Kamakis, Ruiru, Tatu City, Banana, Kingeero, Lower Kabete, Kinoo & Proximity',
  },
  {
    town: 'Zone 5',
    rateKes: 1200,
    areas: 'Ngong Town, BulBul, Kiseria, Rongai, Athi River, Kitengela, Kamulu, Juja & Proximity',
  },
  { town: 'To Door Couriers (G4S and Fargo Couriers)', rateKes: 1000, areas: 'Delivered to your door anywhere in Kenya' },
  { town: 'The Central Region', rateKes: 400, areas: regionAreas(REGIONS['The Central Region']) },
  ...['Coastal', 'Eastern', 'North Eastern', 'Nyanza', 'Rift Valley', 'Western'].map((r) => ({
    town: `The ${r} Region`,
    rateKes: 450,
    areas: regionAreas(REGIONS[`The ${r} Region`]),
  })),
]

async function main() {
  const apply = process.argv.includes('--apply')
  const replace = process.argv.includes('--replace')
  const keep = new Set([...ZONES.map((z) => z.town), 'DEFAULT'])

  const existing = await prisma.shippingRate.findMany({ select: { town: true } })
  const have = new Set(existing.map((r) => r.town))
  const toCreate = ZONES.filter((z) => !have.has(z.town))
  const toDelete = replace ? existing.filter((r) => !keep.has(r.town)).map((r) => r.town) : []

  console.log(`Zones to create: ${toCreate.length} (${toCreate.map((z) => z.town).join(', ') || 'none'})`)
  console.log(`Zones already there (left as they are): ${ZONES.length - toCreate.length}`)
  if (replace) console.log(`Old rates to delete: ${toDelete.length}`)
  if (!apply) {
    console.log('\nDry run. Add --apply to make these changes.')
    return
  }

  await prisma.$transaction([
    prisma.shippingRate.createMany({ data: toCreate }),
    prisma.shippingRate.deleteMany({ where: { town: { in: toDelete } } }),
    prisma.shippingRate.upsert({
      where: { town: 'DEFAULT' },
      update: {},
      create: { town: 'DEFAULT', rateKes: DEFAULT_RATE_KES },
    }),
  ])

  console.log(`Done. Created ${toCreate.length} zones${replace ? `, deleted ${toDelete.length} old rates` : ''}.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
