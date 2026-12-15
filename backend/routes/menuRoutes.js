const express = require('express');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Offer = require('../models/Offer');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Public customer menu (parallelized DB queries for minimal latency)
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    const itemFilter = {};
    if (category) {
      itemFilter.category = category;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      itemFilter.$or = [{ name: regex }, { description: regex }, { categoryName: regex }];
    }

    const [categories, items, offers] = await Promise.all([
      MenuCategory.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
      MenuItem.find(itemFilter).sort({ displayOrder: 1, name: 1 }).lean(),
      Offer.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    ]);

    return res.json({ categories, items, offers });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load menu', error: err.message });
  }
});

// Admin full menu (Owner/Manager only)
router.get('/admin', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const [categories, items, offers] = await Promise.all([
      MenuCategory.find().sort({ displayOrder: 1, name: 1 }).lean(),
      MenuItem.find().sort({ displayOrder: 1, name: 1 }).lean(),
      Offer.find().sort({ displayOrder: 1 }).lean(),
    ]);
    return res.json({ categories, items, offers });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load admin menu', error: err.message });
  }
});

// Upload dish photo to frontend/public/images/uploads (returns short static path for MongoDB)
router.post(
  '/upload-image',
  requireAdminAuth,
  requireRoles('OWNER', 'MANAGER'),
  upload.single('image'),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }
    return res.json({ imageUrl: `/images/uploads/${req.file.filename}` });
  }
);

// Category CRUD (Pure text-only records; no images stored in DB)
router.post('/categories', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { name, description, displayOrder, isActive } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }
    const cleanName = String(name).trim();
    const category = await MenuCategory.create({
      name: cleanName,
      slug: slugify(cleanName),
      description: description || '',
      displayOrder: Number(displayOrder) || 0,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });
    return res.status(201).json({ category });
  } catch (err) {
    return res.status(400).json({ message: 'Could not create category', error: err.message });
  }
});

router.patch('/categories/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.name) {
      updates.name = String(updates.name).trim();
      updates.slug = slugify(updates.name);
    }
    const category = await MenuCategory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ message: 'Category not found' });
    if (updates.name) {
      await MenuItem.updateMany({ category: category._id }, { categoryName: category.name });
    }
    return res.json({ category });
  } catch (err) {
    return res.status(400).json({ message: 'Could not update category', error: err.message });
  }
});

router.delete('/categories/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const count = await MenuItem.countDocuments({ category: req.params.id });
    if (count > 0) {
      return res.status(400).json({
        message: `Cannot delete category with ${count} items. Move or delete its items first.`,
      });
    }
    const deleted = await MenuCategory.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Category not found' });
    return res.json({ message: 'Category deleted' });
  } catch (err) {
    return res.status(400).json({ message: 'Could not delete category', error: err.message });
  }
});

// Item CRUD
router.post('/items', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const {
      name,
      category,
      description,
      price,
      variants,
      unitLabel,
      imageUrl,
      isVeg,
      isAvailable,
      isPopular,
      isRecommended,
      isSpecial,
      needsVerification,
      verificationNote,
      displayOrder,
    } = req.body;

    if (!name || category === undefined || price === undefined) {
      return res.status(400).json({ message: 'Name, category, and price are required' });
    }
    const catDoc = await MenuCategory.findById(category);
    if (!catDoc) {
      return res.status(404).json({ message: 'Selected category not found' });
    }

    const item = await MenuItem.create({
      name: String(name).trim(),
      category: catDoc._id,
      categoryName: catDoc.name,
      description: description || '',
      price: Number(price),
      variants: Array.isArray(variants) ? variants : [],
      unitLabel: unitLabel || '',
      imageUrl: imageUrl && !String(imageUrl).trim().startsWith('data:') ? String(imageUrl).trim() : '',
      isVeg: isVeg !== undefined ? Boolean(isVeg) : true,
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
      isPopular: Boolean(isPopular),
      isRecommended: Boolean(isRecommended),
      isSpecial: Boolean(isSpecial),
      needsVerification: Boolean(needsVerification),
      verificationNote: verificationNote || '',
      displayOrder: Number(displayOrder) || 0,
    });

    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'create', itemId: item._id });

    return res.status(201).json({ item });
  } catch (err) {
    return res.status(400).json({ message: 'Could not create menu item', error: err.message });
  }
});

router.patch('/items/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.category) {
      const catDoc = await MenuCategory.findById(updates.category);
      if (!catDoc) return res.status(404).json({ message: 'Category not found' });
      updates.categoryName = catDoc.name;
    }
    if (updates.price !== undefined) {
      updates.price = Number(updates.price);
    }
    const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ message: 'Menu item not found' });

    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'update', itemId: item._id });

    return res.json({ item });
  } catch (err) {
    return res.status(400).json({ message: 'Could not update menu item', error: err.message });
  }
});

router.delete('/items/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const deleted = await MenuItem.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Menu item not found' });

    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'delete', itemId: req.params.id });

    return res.json({ message: 'Menu item deleted' });
  } catch (err) {
    return res.status(400).json({ message: 'Could not delete menu item', error: err.message });
  }
});

// Offer CRUD (Special Thalis, Winter Special, Free Delivery, Promo Discounts)
router.post('/offers', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const offer = await Offer.create(req.body);
    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'offer-create' });
    return res.status(201).json({ offer });
  } catch (err) {
    return res.status(400).json({ message: 'Could not create offer', error: err.message });
  }
});

router.patch('/offers/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const offer = await Offer.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'offer-update' });
    return res.json({ offer });
  } catch (err) {
    return res.status(400).json({ message: 'Could not update offer', error: err.message });
  }
});

router.delete('/offers/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const deleted = await Offer.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Offer not found' });
    const io = req.app.get('io');
    if (io) io.emit('menu:updated', { action: 'offer-delete' });
    return res.json({ message: 'Offer deleted' });
  } catch (err) {
    return res.status(400).json({ message: 'Could not delete offer', error: err.message });
  }
});

module.exports = router;
