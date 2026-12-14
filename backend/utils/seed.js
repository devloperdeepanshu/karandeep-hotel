const dotenv = require('dotenv');
dotenv.config();

const Admin = require('../models/Admin');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Offer = require('../models/Offer');
const Table = require('../models/Table');
const RestaurantSettings = require('../models/RestaurantSettings');
const { generateTableQrCredentials } = require('./qrToken');

const CATEGORY_DEFS = [
  { name: 'Main Course', slug: 'main-course', description: 'Slow-simmered curries, dals, and seasonal North Indian delicacies', displayOrder: 1 },
  { name: 'Paneer Special', slug: 'paneer-special', description: 'Rich cottage cheese preparations in royal gravies', displayOrder: 2 },
  { name: 'KaranDeep Special', slug: 'karandeep-special', description: 'House-signature tandoori tikkas, kebabs, and chef platters', displayOrder: 3 },
  { name: 'Special Thali', slug: 'special-thali', description: 'Curated royal thalis and seasonal feast platters', displayOrder: 4 },
  { name: 'Breads / Roti', slug: 'breads-roti', description: 'Clay-oven tandoori rotis, naans, and stuffed parathas', displayOrder: 5 },
  { name: 'Rice', slug: 'rice', description: 'Fragrant basmati pulaos, biryanis, and wok-fried rice', displayOrder: 6 },
  { name: 'Starter / Snacks', slug: 'starter-snacks', description: 'Crisp appetizers, sandwiches, and Indian snacks', displayOrder: 7 },
  { name: 'Sizzlers', slug: 'sizzlers', description: 'Signature sizzling platters served smoking hot', displayOrder: 8 },
  { name: 'Chinese', slug: 'chinese', description: 'Wok-tossed noodles, manchurian, and Indo-Chinese classics', displayOrder: 9 },
  { name: 'South Indian', slug: 'south-indian', description: 'Crisp golden dosas and uttapams with traditional accompaniments', displayOrder: 10 },
  { name: 'Pizza Corner', slug: 'pizza-corner', description: 'Artisanal pizzas and creamy continental pastas', displayOrder: 11 },
  { name: 'Chaat Counter', slug: 'chaat-counter', description: 'Authentic tangy street-style chaat prepared hygienically', displayOrder: 12 },
  { name: 'Salad / Raita', slug: 'salad-raita', description: 'Fresh garden salads, papads, cooling raitas, and dairy by weight', displayOrder: 13 },
  { name: 'Soups', slug: 'soups', description: 'Warming chef-crafted broths and classic soups', displayOrder: 14 },
  { name: 'Desserts', slug: 'desserts', description: 'Chilled classic ice creams and scoops', displayOrder: 15 },
  { name: 'Sweets', slug: 'sweets', description: 'Traditional Indian mithai and seasonal delicacies', displayOrder: 16 },
  { name: 'Drinks / Beverages', slug: 'drinks-beverages', description: 'Refreshing coolers, shakes, lassi, and brewed beverages', displayOrder: 17 },
];

// Carefully transcribed from the physical menu photographs
const MENU_ITEMS_BY_CATEGORY = {
  Soups: [
    { name: 'Tomato Soup', price: 110, isPopular: true, imageUrl: '/images/dishes/soup.jpg' },
    { name: 'Manchow Soup', price: 110, isRecommended: true, imageUrl: '/images/dishes/soup.jpg' },
    { name: 'Minestrone Soup', price: 110 },
    { name: "Hot 'N' Sour Soup", price: 110 },
    { name: 'Sweet Corn Soup', price: 110 },
    { name: 'Cream of Mushroom Soup', price: 110 },
    { name: 'Vegetable Soup', price: 110 },
    { name: 'Extra Bowl', price: 40, description: 'Additional serving bowl' },
  ],
  Sizzlers: [
    {
      name: 'Karandeep Sizzler',
      price: 400,
      isSpecial: true,
      isRecommended: true,
      description: 'Our signature house sizzler served piping hot on a cast-iron platter',
      imageUrl: '/images/dishes/sizzler.jpg',
    },
  ],
  'Starter / Snacks': [
    { name: 'Butter Toast', price: 70 },
    { name: 'Butter Slice', price: 70 },
    { name: 'Veg. Burger', price: 80 },
    { name: 'Veg. Sandwich', price: 80 },
    { name: 'French Fry', price: 80 },
    { name: 'Grilled Sandwich', price: 100 },
    { name: 'Paw Bhaji', price: 160, isPopular: true, imageUrl: '/images/dishes/snacks.jpg' },
    { name: 'Extra Paw', price: 40 },
    { name: 'Mix Veg. Pakoda', price: 160 },
    { name: 'Chole Bhature', price: 160, isPopular: true },
    { name: 'Extra Bhatura', price: 50 },
    { name: 'Fresh Cheese', price: 160 },
    { name: 'Puri Bhaji', price: 170 },
    { name: 'Paneer Pakoda', price: 200, isRecommended: true },
    { name: 'Peanut Macaroni', price: 200 },
    { name: 'Veg. Cutlet', price: 200 },
    { name: 'Peanut Masala', price: 200 },
    { name: 'Chana Chat', price: 250 },
    { name: 'Spring Roll', price: 220, isPopular: true },
    { name: 'Chana Masala (Starter)', price: 260, description: 'Listed under Starter / Snacks on physical menu' },
    { name: 'Aloo Chana Chat', price: 250 },
    {
      name: 'Mixcom Chat',
      price: 230,
      needsVerification: true,
      verificationNote: 'Printed as "Mixcom Chat" on the physical menu — verify if intended as "Mixcorn Chat".',
    },
    { name: 'Honey Chilli Potato', price: 250, isPopular: true },
    { name: 'Honey Chilli Cauliflower', price: 250 },
    { name: 'Hara Bhara Kabab', price: 260, isRecommended: true },
  ],
  'South Indian': [
    { name: 'Plain Dosa', price: 160, imageUrl: '/images/dishes/dosa.jpg' },
    { name: 'Butter Masala Dosa', price: 190, isPopular: true, imageUrl: '/images/dishes/dosa.jpg' },
    { name: 'Rava & Masala Dosa', price: 190 },
    { name: 'Veg. Uttapam', price: 190 },
    { name: 'Paneer Dosa', price: 190, isRecommended: true },
  ],
  'KaranDeep Special': [
    { name: 'Crispy Chana', price: 200, isSpecial: true },
    { name: 'Crispy Veg.', price: 250, isSpecial: true },
    { name: 'Dahi Kabab (8pcs)', price: 270, isSpecial: true, isPopular: true, description: '8 pieces of creamy hung-curd kebabs' },
    { name: 'Paneer Tikka Achari / Haryali', price: 300, isSpecial: true, isRecommended: true, imageUrl: '/images/dishes/tikka.jpg' },
    { name: 'Paneer Malai Tikka', price: 300, isSpecial: true, isPopular: true, imageUrl: '/images/dishes/tikka.jpg' },
    { name: 'Mushroom Tikka', price: 300, isSpecial: true },
    { name: 'Mushroom Malai Tikka', price: 300, isSpecial: true },
    { name: 'Mushroom Duplex', price: 300, isSpecial: true },
    {
      name: 'Salad Platter',
      price: 370,
      isSpecial: true,
      description: 'Corn, Paneer, Chana, Peanut, Aloo Chat',
    },
  ],
  Chinese: [
    { name: 'Veg. Noodle', price: 160, imageUrl: '/images/dishes/noodles.jpg' },
    { name: 'Cheese Noodle', price: 190 },
    { name: 'Veg./Singapore Noodle', price: 190 },
    { name: 'Pan Fried Noodle', price: 190 },
    { name: 'Chilli Garlic Noodle', price: 190, isPopular: true },
    {
      name: 'Veg. Manchurian',
      price: 240,
      isPopular: true,
      variants: [
        { label: 'Dry', price: 240 },
        { label: 'Gravy', price: 270 },
      ],
      description: 'Available in Dry (₹240) or Gravy (₹270)',
    },
    { name: 'Mushroom Chilly', price: 270 },
    {
      name: "Cheese 'N' Chilli",
      price: 270,
      isRecommended: true,
      variants: [
        { label: 'Dry', price: 270 },
        { label: 'Gravy', price: 290 },
      ],
      description: 'Available in Dry (₹270) or Gravy (₹290)',
    },
    { name: 'Veg. 50-50 (Mushroom + Paneer)', price: 270 },
  ],
  'Pizza Corner': [
    { name: 'Pasta Red', price: 180 },
    { name: 'Pasta White', price: 180, isPopular: true },
    { name: 'Cheese Pizza', price: 190, imageUrl: '/images/dishes/pizza.jpg' },
    { name: 'Paneer Pizza', price: 190, description: 'Paneer, Onion, Tomato', isRecommended: true, imageUrl: '/images/dishes/pizza.jpg' },
    { name: 'Spicy Wave', price: 190, description: 'Paneer, Onion, Capsicum, Tomato' },
    { name: 'Country Feast', price: 190, description: 'Sweet Corn, Mushroom, Tomato, Onion & Green Capsicum' },
  ],
  'Main Course': [
    { name: 'Aloo Gobi', price: 250 },
    { name: 'Jeera Aloo', price: 250 },
    { name: 'Dal Makhani', price: 250, isPopular: true, isRecommended: true, imageUrl: '/images/dishes/dal.jpg' },
    { name: 'Today Special Dal/Yellow Dal', price: 250 },
    { name: 'Bhindi Masala', price: 250 },
    { name: 'Sarson Ka Saag (Seasonal)', price: 250 },
    { name: 'Gajar Matar (Seasonal)', price: 250 },
    { name: 'Baingan Bharta', price: 250 },
    { name: 'Spl. Kadhi Pakora', price: 250 },
    { name: 'Karela Stuffed', price: 250 },
    { name: 'Kashmiri Rajma', price: 260 },
    { name: 'Mix Vegetable', price: 260 },
    { name: 'Awadhi Dum Aloo', price: 260 },
    { name: 'Navratan Korma', price: 260 },
    { name: 'Chana Masala', price: 260 },
    { name: 'Gravy Chaap', price: 260, isPopular: true },
    { name: 'Kumbh Tawa Masala', price: 270 },
    { name: 'Matar Mushroom Masala', price: 270 },
    { name: 'Matar Keema', price: 270 },
    { name: 'Mushroom Do Pyaza', price: 270 },
    { name: 'Malai Kofta', price: 290, isRecommended: true },
  ],
  'Paneer Special': [
    { name: 'Shahi Paneer', price: 270, isPopular: true, imageUrl: '/images/dishes/paneer.jpg' },
    { name: 'Matar Paneer', price: 270 },
    { name: 'Paneer Changezi', price: 280 },
    { name: 'Kadai Paneer', price: 280, isPopular: true, imageUrl: '/images/dishes/paneer.jpg' },
    { name: 'Paneer Butter Masala', price: 280, isRecommended: true },
    { name: 'Paneer Taka-Tak', price: 280 },
    { name: 'Palak Paneer', price: 280 },
    { name: 'Paneer Lababdar Masala', price: 280, isRecommended: true },
    { name: 'Cheese Tomato', price: 280 },
    { name: 'Paneer Do Pyaza', price: 280 },
    { name: 'Nawabi Paneer Bhurji', price: 290 },
    { name: 'Paneer Pasanda', price: 290 },
    { name: 'Paneer Tikka Butter Masala', price: 290, isPopular: true },
    { name: 'Kaju Matar', price: 300 },
  ],
  Rice: [
    { name: 'Steam Rice', price: 190 },
    { name: 'Veg Fried Rice', price: 210 },
    { name: 'Matar Pulao', price: 210 },
    { name: 'Butter Fry Jeera Rice', price: 210, isPopular: true },
    { name: 'Khichdi', price: 210 },
    { name: 'Veg. Singapore Rice', price: 220 },
    { name: "Cheese 'N' Chilli Rice", price: 230 },
    { name: 'Handi Biryani', price: 230, isRecommended: true, imageUrl: '/images/dishes/biryani.jpg' },
    { name: 'Veg. Biryani', price: 230, imageUrl: '/images/dishes/biryani.jpg' },
    { name: 'Cheese & Kashmiri Pulao', price: 230 },
  ],
  'Breads / Roti': [
    { name: 'Tawa Roti / Tandoori Roti', price: 22 },
    { name: 'Tawa Roti Butter / Tandoor Butter', price: 24 },
    { name: 'Missi Roti', price: 33 },
    { name: 'Ajwain Roti', price: 35 },
    { name: 'Tandoori Butter Onion', price: 43 },
    { name: 'Special Missi Onion Roti', price: 43 },
    { name: 'Palak Roti', price: 35 },
    { name: 'Palak Roti Butter', price: 37 },
    { name: 'Garlic Butter Roti', price: 50 },
    { name: 'Plain Naan', price: 60 },
    { name: 'Plain Parantha', price: 60 },
    { name: 'Lachha Paratha', price: 70, isPopular: true },
    { name: 'Butter Naan', price: 80, isPopular: true, imageUrl: '/images/dishes/naan.jpg' },
    { name: 'Veg. Kulcha', price: 90 },
    {
      name: 'Pudina Paratha',
      price: 80,
      needsVerification: true,
      verificationNote: 'Physical menu price digit partially obscured by fold/tape (reads 80 or 88) — verify in Admin.',
    },
    { name: 'Aloo Paratha', price: 80 },
    { name: 'Onion Paratha', price: 80 },
    { name: 'Cheese Paratha', price: 100 },
    { name: 'Special Tawa Paratha', price: 100 },
    { name: 'Stuffed Naan/Paratha/Kulcha', price: 100, isRecommended: true },
    { name: 'Garlic / Paneer Naan', price: 100, isPopular: true },
    { name: 'Peshawari Naan', price: 140 },
  ],
  'Salad / Raita': [
    { name: 'Fried Papad', price: 50 },
    { name: 'Plain Papad', price: 30 },
    { name: 'Mint Sauce', price: 40 },
    { name: 'Plain Raita/Curd Plain', price: 75 },
    { name: 'Green Salad', price: 80 },
    { name: 'Pudina/Vegetable/Aloo/Boondi Raita', price: 95, isPopular: true },
    { name: 'Masala Papad', price: 100 },
    { name: 'Kimchi Salad', price: 100 },
    { name: 'Pineapple Raita', price: 105 },
    { name: 'Fresh Paneer (Per Kg.)', price: 400, unitLabel: 'Per Kg.', description: 'Fresh house-made paneer available by weight' },
    { name: 'Fresh Curd (Per Kg.)', price: 150, unitLabel: 'Per Kg.', description: 'Fresh creamy curd available by weight' },
  ],
  Desserts: [
    { name: 'Vanilla & Strawberry', price: 80 },
    { name: 'Tutti Frutti', price: 80 },
    { name: 'Butter Scotch', price: 80 },
    { name: 'Chocolate', price: 80 },
  ],
  Sweets: [
    { name: 'Rasmalai 1 Pc', price: 55, isPopular: true, imageUrl: '/images/dishes/sweets.jpg' },
    { name: 'Gulab Jamun 2 Pcs', price: 80, isPopular: true, imageUrl: '/images/dishes/sweets.jpg' },
    { name: 'Rasgulla 2 Pcs.', price: 80 },
    { name: 'Gajrela (Seasonal) 1 Plt.', price: 100, isRecommended: true },
  ],
  'Chaat Counter': [
    { name: 'Dahi Bhalla', price: 75, isPopular: true, imageUrl: '/images/dishes/chaat.jpg' },
    { name: 'Chaat Papri', price: 75 },
    { name: 'Tikki', price: 75 },
    { name: 'Chhole Tikki', price: 95, isRecommended: true },
    { name: 'Gol Gappe (4 Pcs)', price: 20, unitLabel: '4 Pcs' },
    { name: 'Dahi Gol Gappe (5 Pcs)', price: 40, unitLabel: '5 Pcs' },
  ],
  'Drinks / Beverages': [
    { name: 'Mineral Water', price: 20 },
    { name: 'Cold Drink (Per Glass)', price: 30 },
    { name: 'Tea', price: 35 },
    { name: 'Jaljeera', price: 40 },
    { name: 'Hot Coffee', price: 45 },
    { name: 'Fresh Lime Water', price: 50 },
    { name: 'Hot Milk', price: 60 },
    { name: 'Lassi (Sweet/Salt)', price: 60, isPopular: true, imageUrl: '/images/dishes/beverage.jpg' },
    { name: 'Fresh Lime Soda', price: 60 },
    { name: 'Real Juice per Glass', price: 70 },
    { name: 'Mojito', price: 80, isRecommended: true },
    { name: 'Cold Coffee', price: 100, isPopular: true, imageUrl: '/images/dishes/beverage.jpg' },
    { name: 'Vanilla/Strawberry Shake', price: 100 },
    { name: 'Butter Scotch/Chocolate Shake', price: 100 },
    { name: 'Fresh Juice', price: 100 },
    { name: 'Cold Coffee with Ice-cream', price: 130 },
    { name: 'Cold Drink Coca Cola 2L', price: 160 },
  ],
  'Special Thali': [
    {
      name: 'Simple Thali',
      price: 260,
      isPopular: true,
      isSpecial: true,
      description: 'Shahi Paneer, Dal Makhani, Rice, Raita, Salad, 3 Tandoori Roti or Butter Naan or Lachha Paratha',
      imageUrl: '/images/dishes/thali.jpg',
    },
    {
      name: 'Special Thali',
      price: 290,
      isRecommended: true,
      isSpecial: true,
      description: 'Shahi Paneer, Dal Makhani, Mix Veg., Rice, Raita, Salad, 1 Sweet Dish, 3 Tandoori Roti or 1 Butter Naan or 1 Lachha Paratha',
      imageUrl: '/images/dishes/thali.jpg',
    },
    {
      name: 'Winter Season Special',
      price: 300,
      isSpecial: true,
      description: 'Sarson Ka Saag, Makki Ki Roti with Lassi',
      imageUrl: '/images/dishes/saag.jpg',
    },
  ],
};

const OFFER_DEFS = [
  {
    title: 'Simple Thali',
    subtitle: 'Classic Royal Platter',
    badgeText: 'Thali Offer',
    price: 260,
    description: 'Shahi Paneer, Dal Makhani, Rice, Raita, Salad, 3 Tandoori Roti or Butter Naan or Lachha Paratha',
    offerType: 'THALI',
    isOrderableItem: true,
    isActive: true,
    displayOrder: 1,
  },
  {
    title: 'Special Thali',
    subtitle: 'Signature Feast Platter',
    badgeText: 'Most Loved',
    price: 290,
    description: 'Shahi Paneer, Dal Makhani, Mix Veg., Rice, Raita, Salad, 1 Sweet Dish, 3 Tandoori Roti or 1 Butter Naan or 1 Lachha Paratha',
    offerType: 'THALI',
    isOrderableItem: true,
    isActive: true,
    displayOrder: 2,
  },
  {
    title: 'Winter Season Special',
    subtitle: 'Traditional Haryana & Punjab Classic',
    badgeText: 'Seasonal Special',
    price: 300,
    description: 'Sarson Ka Saag, Makki Ki Roti with Lassi',
    offerType: 'SEASONAL',
    isOrderableItem: true,
    isActive: true,
    displayOrder: 3,
  },
  {
    title: 'Complimentary Home Delivery',
    subtitle: 'Free Home Delivery on Orders ₹500 & Above',
    badgeText: 'Min. Order ₹500',
    price: null,
    description: 'Enjoy doorstep delivery across Defence Colony & Hisar with zero delivery fee on orders of ₹500 or more.',
    offerType: 'DELIVERY',
    minOrderAmount: 500,
    isOrderableItem: false,
    isActive: true,
    displayOrder: 4,
  },
];

async function seedDatabase() {
  // 1. Settings
  let settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' });
  if (!settings) {
    settings = await RestaurantSettings.create({ singletonKey: 'PRIMARY' });
    console.log('[Seed] Created default RestaurantSettings');
  }

  // 2. Default Admin & Default Staff
  const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'admin@karandeep.in').toLowerCase();
  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await Admin.hashPassword(process.env.ADMIN_DEFAULT_PASSWORD || 'KaranDeep@2026');
    await Admin.create({
      name: 'KaranDeep Administrator',
      email: adminEmail,
      passwordHash,
      role: 'OWNER',
      isActive: true,
    });
    console.log(`[Seed] Created default Admin: ${adminEmail}`);
  }

  const staffEmail = 'staff@karandeep.in';
  const existingStaff = await Admin.findOne({ email: staffEmail });
  if (!existingStaff) {
    const staffPassHash = await Admin.hashPassword('KaranDeep@Staff2026');
    await Admin.create({
      name: 'Kitchen & Order Staff',
      email: staffEmail,
      passwordHash: staffPassHash,
      role: 'STAFF',
      isActive: true,
    });
    console.log(`[Seed] Created default Staff account: ${staffEmail}`);
  }

  // 3. Categories & Menu Items (seed only if empty; also upgrade legacy Soups-first order once)
  const categoryCount = await MenuCategory.countDocuments();
  if (categoryCount > 0) {
    const legacySoups = await MenuCategory.findOne({ slug: 'soups', displayOrder: 1 }).lean();
    const legacyMain = await MenuCategory.findOne({ slug: 'main-course', displayOrder: 8 }).lean();
    if (legacySoups && legacyMain) {
      for (const def of CATEGORY_DEFS) {
        await MenuCategory.updateOne({ slug: def.slug }, { $set: { displayOrder: def.displayOrder } });
      }
      console.log('[Seed] Updated menu category order so Main Course appears first');
    }
  }
  if (categoryCount === 0) {
    const categoryMap = {};
    for (const catDef of CATEGORY_DEFS) {
      const cat = await MenuCategory.create(catDef);
      categoryMap[cat.name] = cat;
    }

    let itemOrder = 1;
    for (const [catName, items] of Object.entries(MENU_ITEMS_BY_CATEGORY)) {
      const cat = categoryMap[catName];
      if (!cat) continue;
      for (const item of items) {
        await MenuItem.create({
          ...item,
          category: cat._id,
          categoryName: cat.name,
          isVeg: true,
          isAvailable: true,
          displayOrder: itemOrder++,
        });
      }
    }
    console.log(`[Seed] Seeded ${CATEGORY_DEFS.length} categories and ${itemOrder - 1} menu items from physical menu`);
  }

  // 4. Offers
  const offerCount = await Offer.countDocuments();
  if (offerCount === 0) {
    await Offer.insertMany(OFFER_DEFS);
    console.log('[Seed] Seeded 4 special offers & thalis');
  }

  // Strip legacy base64 qrDataUrl & logoUrl fields from MongoDB (keep text-only DB)
  await Promise.all([
    Table.collection.updateMany({}, { $unset: { qrDataUrl: 1 } }),
    RestaurantSettings.collection.updateMany({}, { $unset: { logoUrl: 1 } }),
  ]);

  // 5. Tables 1..10 with permanent signed QR tokens (text-only in DB)
  const tableCount = await Table.countDocuments();
  if (tableCount === 0) {
    for (let num = 1; num <= 10; num += 1) {
      const creds = generateTableQrCredentials(num, 1);
      await Table.create({
        tableNumber: num,
        displayName: `Table ${String(num).padStart(2, '0')}`,
        seatingCapacity: num <= 4 ? 4 : num <= 8 ? 6 : 8,
        qrToken: creds.qrToken,
        qrSignature: creds.qrSignature,
        qrVersion: creds.qrVersion,
        isActive: true,
        status: 'Available',
      });
    }
    console.log('[Seed] Seeded 10 dining tables with permanent signed QR tokens (text-only)');
  }
}

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(() => seedDatabase())
    .then(() => {
      console.log('[Seed] Completed successfully');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
