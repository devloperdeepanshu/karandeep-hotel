import { resolveImageUrl } from '../services/api';

export const STATIC_DISH_GALLERY = [
  { label: 'Paneer Curry', path: '/images/dishes/paneer.jpg' },
  { label: 'Dal Makhani', path: '/images/dishes/dal.jpg' },
  { label: 'Royal Thali', path: '/images/dishes/thali.jpg' },
  { label: 'Roti & Naan', path: '/images/dishes/roti-naan.jpg' },
  { label: 'Sizzler', path: '/images/dishes/sizzler.jpg' },
  { label: 'Tikka Platter', path: '/images/dishes/tikka.jpg' },
  { label: 'Soups', path: '/images/dishes/soup.jpg' },
  { label: 'Masala Dosa', path: '/images/dishes/dosa.jpg' },
  { label: 'Chinese Noodles', path: '/images/dishes/noodles.jpg' },
  { label: 'Wood-Fired Pizza', path: '/images/dishes/pizza.jpg' },
  { label: 'Creamy Pasta', path: '/images/dishes/pasta.jpg' },
  { label: 'Handi Biryani', path: '/images/dishes/biryani.jpg' },
  { label: 'Pakora & Snacks', path: '/images/dishes/pakora-starter.jpg' },
  { label: 'Chaat Counter', path: '/images/dishes/chaat.jpg' },
  { label: 'Raita & Salad', path: '/images/dishes/raita-salad.jpg' },
  { label: 'Shakes & Drinks', path: '/images/dishes/beverages.jpg' },
  { label: 'Sweets & Dessert', path: '/images/dishes/sweets.jpg' },
];

// Pure frontend static food imagery mapping (baked into static build, zero DB bytes)
const CATEGORY_IMAGE_MAP = {
  Soups: '/images/dishes/soup.jpg',
  Sizzlers: '/images/dishes/sizzler.jpg',
  'Starter / Snacks': '/images/dishes/pakora-starter.jpg',
  'South Indian': '/images/dishes/dosa.jpg',
  'KaranDeep Special': '/images/dishes/tikka.jpg',
  Chinese: '/images/dishes/noodles.jpg',
  'Pizza Corner': '/images/dishes/pizza.jpg',
  'Main Course': '/images/dishes/dal.jpg',
  'Paneer Special': '/images/dishes/paneer.jpg',
  Rice: '/images/dishes/biryani.jpg',
  'Breads / Roti': '/images/dishes/roti-naan.jpg',
  'Salad / Raita': '/images/dishes/raita-salad.jpg',
  Desserts: '/images/dishes/sweets.jpg',
  Sweets: '/images/dishes/sweets.jpg',
  'Chaat Counter': '/images/dishes/chaat.jpg',
  'Drinks / Beverages': '/images/dishes/beverages.jpg',
  'Special Thali': '/images/dishes/thali.jpg',
};

const KEYWORD_IMAGE_RULES = [
  [/thali|winter season/i, '/images/dishes/thali.jpg'],
  [/sizzler/i, '/images/dishes/sizzler.jpg'],
  [/soup/i, '/images/dishes/soup.jpg'],
  [/dosa|uttapam|idli|vada/i, '/images/dishes/dosa.jpg'],
  [/pasta|alfredo|arrabiata|macaroni/i, '/images/dishes/pasta.jpg'],
  [/pizza/i, '/images/dishes/pizza.jpg'],
  [/noodle|manchurian|chilly|chilli|50-50|chowmein/i, '/images/dishes/noodles.jpg'],
  [/roti|naan|kulcha|paratha|missi|laccha|chapati/i, '/images/dishes/roti-naan.jpg'],
  [/raita|salad|boondi|papad/i, '/images/dishes/raita-salad.jpg'],
  [/shake|lassi|coffee|tea|chai|soda|mojito|juice|water|cola|beverage|mocktail|milk/i, '/images/dishes/beverages.jpg'],
  [/pakora|spring roll|fries|peanut|cutlet|snack|finger/i, '/images/dishes/pakora-starter.jpg'],
  [/tikka|kabab|duplex|crispy/i, '/images/dishes/tikka.jpg'],
  [/biryani|pulao|rice|khichdi/i, '/images/dishes/biryani.jpg'],
  [/paneer|cheese tomato|kaju/i, '/images/dishes/paneer.jpg'],
  [/dal|kofta|rajma|chaap|saag|bharta|kadhi|korma|aloo/i, '/images/dishes/dal.jpg'],
  [/bhalla|papri|tikki|gol gappe|chat|chaat/i, '/images/dishes/chaat.jpg'],
  [/gulab|rasmalai|rasgulla|gajrela|ice|vanilla|chocolate|butter scotch|tutti/i, '/images/dishes/sweets.jpg'],
];

export function getStaticDishImage(item) {
  if (item?.imageUrl && !item.imageUrl.startsWith('data:')) {
    return resolveImageUrl(item.imageUrl);
  }
  const name = item?.name || '';
  for (const [regex, path] of KEYWORD_IMAGE_RULES) {
    if (regex.test(name)) return path;
  }
  return CATEGORY_IMAGE_MAP[item?.categoryName] || '/images/dishes/thali.jpg';
}
