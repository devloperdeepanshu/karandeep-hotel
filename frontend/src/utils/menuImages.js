import { resolveImageUrl } from '../services/api';

export const STATIC_DISH_GALLERY = [
  { label: 'Paneer Curry', path: '/images/dishes/paneer.jpg' },
  { label: 'Dal Makhani', path: '/images/dishes/dal.jpg' },
  { label: 'Royal Thali', path: '/images/dishes/thali.jpg' },
  { label: 'Sizzler', path: '/images/dishes/sizzler.jpg' },
  { label: 'Tikka Platter', path: '/images/dishes/tikka.jpg' },
  { label: 'Soups', path: '/images/dishes/soup.jpg' },
  { label: 'Masala Dosa', path: '/images/dishes/dosa.jpg' },
  { label: 'Chinese Noodles', path: '/images/dishes/noodles.jpg' },
  { label: 'Wood-Fired Pizza', path: '/images/dishes/pizza.jpg' },
  { label: 'Handi Biryani', path: '/images/dishes/biryani.jpg' },
  { label: 'Chaat Counter', path: '/images/dishes/chaat.jpg' },
  { label: 'Sweets & Dessert', path: '/images/dishes/sweets.jpg' },
];

// Pure frontend static food imagery mapping (fallback when item.imageUrl is empty)
const CATEGORY_IMAGE_MAP = {
  Soups: '/images/dishes/soup.jpg',
  Sizzlers: '/images/dishes/sizzler.jpg',
  'Starter / Snacks': '/images/dishes/chaat.jpg',
  'South Indian': '/images/dishes/dosa.jpg',
  'KaranDeep Special': '/images/dishes/tikka.jpg',
  Chinese: '/images/dishes/noodles.jpg',
  'Pizza Corner': '/images/dishes/pizza.jpg',
  'Main Course': '/images/dishes/dal.jpg',
  'Paneer Special': '/images/dishes/paneer.jpg',
  Rice: '/images/dishes/biryani.jpg',
  'Breads / Roti': '/images/dishes/paneer.jpg',
  'Salad / Raita': '/images/dining-experience.jpg',
  Desserts: '/images/dishes/sweets.jpg',
  Sweets: '/images/dishes/sweets.jpg',
  'Chaat Counter': '/images/dishes/chaat.jpg',
  'Drinks / Beverages': '/images/dining-experience.jpg',
  'Special Thali': '/images/dishes/thali.jpg',
};

const KEYWORD_IMAGE_RULES = [
  [/thali|winter season/i, '/images/dishes/thali.jpg'],
  [/sizzler/i, '/images/dishes/sizzler.jpg'],
  [/soup/i, '/images/dishes/soup.jpg'],
  [/dosa|uttapam/i, '/images/dishes/dosa.jpg'],
  [/pizza|pasta/i, '/images/dishes/pizza.jpg'],
  [/noodle|manchurian|chilly|chilli|50-50|spring roll/i, '/images/dishes/noodles.jpg'],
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
