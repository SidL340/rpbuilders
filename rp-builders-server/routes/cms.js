const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const uploadDir = path.join(__dirname, '../uploads/cms');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.jpg').toLowerCase().replace(/[^.a-z0-9]/g, '');
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `cms-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|jpg|png|webp|svg\+xml|gif)$/i.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, WebP, GIF, or SVG images are allowed'));
  },
});

function safeJson(str, fallback) {
  if (typeof str !== 'string') return str ?? fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}

function hydrateSettings(row) {
  if (!row) return {};
  return {
    ...row,
    hero_stats: safeJson(row.hero_stats_json, []),
    pillars: safeJson(row.pillars_json, []),
    partners: safeJson(row.partners_json, []),
    sections: safeJson(row.sections_json, []),
  };
}

// ═══════════════════════════════════════════════════════════
// PUBLIC ROUTES (No Auth — Power the Public Construction Website)
// ═══════════════════════════════════════════════════════════

// GET /api/cms/public
router.get('/public', async (req, res) => {
  try {
    await pool.dbReady;
    const [[settingsRow], [services], [projects], [equipment], [team], [testimonials], [notices]] = await Promise.all([
      pool.query('SELECT * FROM cms_settings WHERE id = 1 LIMIT 1'),
      pool.query('SELECT * FROM cms_services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'),
      pool.query('SELECT id, title, title_np, category, location, client_agency, fiscal_year_bs, status, is_jv, is_featured, summary, details, cover_image, gallery_json, sort_order FROM cms_projects WHERE is_published = 1 ORDER BY is_featured DESC, sort_order ASC, id DESC'),
      pool.query('SELECT * FROM cms_equipment WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'),
      pool.query('SELECT * FROM cms_team WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'),
      pool.query('SELECT * FROM cms_testimonials WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'),
      pool.query('SELECT * FROM cms_notices WHERE is_published = 1 ORDER BY id DESC LIMIT 10'),
    ]);

    const settings = hydrateSettings(settingsRow[0]);
    if (settings.logo_url === '/logo.png' || !settings.logo_url) {
      // Check if company_settings has an uploaded custom logo data URI
      const [compRows] = await pool.query('SELECT company_logo_data FROM company_settings WHERE id = 1 LIMIT 1');
      if (compRows[0]?.company_logo_data) {
        settings.logo_url = compRows[0].company_logo_data;
      }
    }

    res.json({
      success: true,
      data: {
        settings,
        services,
        projects: projects.map(p => ({ ...p, gallery: safeJson(p.gallery_json, []) })),
        equipment,
        team,
        testimonials,
        notices,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/cms/inquiries — Public Quote / Contact Form
router.post('/inquiries', async (req, res) => {
  try {
    await pool.dbReady;
    const { full_name, organization, phone, email, service_type, message } = req.body;
    if (!String(full_name || '').trim() || !String(phone || '').trim() || !String(message || '').trim()) {
      return res.status(400).json({ success: false, message: 'Full name, phone number, and project message are required.' });
    }
    const [result] = await pool.query(
      `INSERT INTO cms_inquiries (full_name, organization, phone, email, service_type, message, status)
       VALUES (?, ?, ?, ?, ?, ?, 'new')`,
      [
        String(full_name).trim(),
        String(organization || '').trim(),
        String(phone).trim(),
        String(email || '').trim(),
        String(service_type || 'General Construction').trim(),
        String(message).trim(),
      ]
    );
    res.status(201).json({
      success: true,
      message: 'Thank you! Your inquiry has been received by R.P. Builders.',
      data: { id: result.insertId },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// ADMIN CMS ROUTES (JWT Protected — super_admin & manager)
// ═══════════════════════════════════════════════════════════
const guard = [authenticate, authorize('super_admin', 'manager')];

// POST /api/cms/admin/upload
router.post('/admin/upload', ...guard, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file uploaded' });
  }
  const url = `/uploads/cms/${req.file.filename}`;
  res.status(201).json({ success: true, data: { url, filename: req.file.filename } });
});

// GET /api/cms/admin/overview
router.get('/admin/overview', ...guard, async (req, res) => {
  try {
    await pool.dbReady;
    const [[pCnt], [sCnt], [eCnt], [tCnt], [iCnt], [erpCnt], [recentInq], [settingsRow]] = await Promise.all([
      pool.query('SELECT COUNT(*) AS total, SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS published FROM cms_projects'),
      pool.query('SELECT COUNT(*) AS total FROM cms_services WHERE is_active = 1'),
      pool.query('SELECT COUNT(*) AS total FROM cms_equipment WHERE is_active = 1'),
      pool.query('SELECT COUNT(*) AS total FROM cms_team WHERE is_active = 1'),
      pool.query("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS unread FROM cms_inquiries"),
      pool.query("SELECT COUNT(*) AS total FROM projects WHERE status = 'active'"),
      pool.query('SELECT * FROM cms_inquiries ORDER BY id DESC LIMIT 5'),
      pool.query('SELECT id, brand_name, hero_title, hero_bg_image, sections_json, updated_at FROM cms_settings WHERE id = 1 LIMIT 1'),
    ]);
    res.json({
      success: true,
      data: {
        counts: {
          projects: Number(pCnt[0]?.total || 0),
          published_projects: Number(pCnt[0]?.published || 0),
          services: Number(sCnt[0]?.total || 0),
          equipment: Number(eCnt[0]?.total || 0),
          team: Number(tCnt[0]?.total || 0),
          inquiries: Number(iCnt[0]?.total || 0),
          unread_inquiries: Number(iCnt[0]?.unread || 0),
          active_erp_sites: Number(erpCnt[0]?.total || 0),
        },
        recent_inquiries: recentInq,
        settings: settingsRow[0] ? { ...settingsRow[0], sections: safeJson(settingsRow[0].sections_json, []) } : {},
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/cms/admin/settings
router.get('/admin/settings', ...guard, async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query('SELECT * FROM cms_settings WHERE id = 1 LIMIT 1');
    res.json({ success: true, data: hydrateSettings(rows[0]) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/cms/admin/settings (also syncs shared brand fields to company_settings!)
router.put('/admin/settings', ...guard, async (req, res) => {
  try {
    await pool.dbReady;
    const b = req.body;
    const fields = [
      'brand_name', 'brand_name_np', 'tagline', 'tagline_np', 'logo_url',
      'hero_eyebrow', 'hero_title', 'hero_subtitle', 'hero_subtitle_np', 'hero_bg_image',
      'hero_cta_primary', 'hero_cta_secondary',
      'about_eyebrow', 'about_title', 'about_body_1', 'about_body_2', 'about_image',
      'about_badge_top', 'about_badge_title', 'about_badge_sub',
      'address', 'registered_office', 'phone', 'whatsapp', 'email', 'office_hours',
      'pan_no', 'license_class', 'map_embed_url', 'facebook_url', 'linkedin_url',
      'seo_title', 'seo_description', 'footer_text', 'partners_label',
    ];

    const sets = [];
    const params = [];
    for (const f of fields) {
      if (b[f] !== undefined) {
        sets.push(`${f} = ?`);
        params.push(b[f]);
      }
    }

    const jsonPairs = [
      ['hero_stats', 'hero_stats_json'],
      ['pillars', 'pillars_json'],
      ['partners', 'partners_json'],
      ['sections', 'sections_json'],
    ];
    for (const [inKey, col] of jsonPairs) {
      if (b[inKey] !== undefined) {
        sets.push(`${col} = ?`);
        params.push(typeof b[inKey] === 'string' ? b[inKey] : JSON.stringify(b[inKey]));
      } else if (b[col] !== undefined) {
        sets.push(`${col} = ?`);
        params.push(typeof b[col] === 'string' ? b[col] : JSON.stringify(b[col]));
      }
    }

    sets.push('updated_at = NOW()');
    params.push(1);
    await pool.query(`UPDATE cms_settings SET ${sets.join(', ')} WHERE id = ?`, params);

    // Sync shared legal identity back into ERP company_settings so Print Letterheads stay identical
    const [freshRows] = await pool.query('SELECT * FROM cms_settings WHERE id = 1 LIMIT 1');
    const s = freshRows[0];
    if (s) {
      await pool.query(
        `UPDATE company_settings SET
          company_name = ?, company_name_np = ?, company_address = ?,
          company_phone = ?, company_email = ?, company_pan = ?,
          company_logo_data = CASE WHEN ? IS NOT NULL AND ? != '' THEN ? ELSE company_logo_data END
         WHERE id = 1`,
        [
          s.brand_name, s.brand_name_np, s.address,
          s.phone, s.email, s.pan_no,
          b.logo_url || null, b.logo_url || null, b.logo_url || null,
        ]
      ).catch(() => {});
    }

    res.json({ success: true, message: 'Website settings saved & synced with ERP letterheads!', data: hydrateSettings(s) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/cms/admin/erp-projects — Safe non-financial metadata for syncing into Website Portfolio
router.get('/admin/erp-projects', ...guard, async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query(
      `SELECT id, project_code, project_name, project_name_np, project_type,
              site_address, site_municipality, site_district, main_client_name,
              start_date_bs, status, description
       FROM projects ORDER BY id DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Services CRUD ──────────────────────────────────────────
router.get('/admin/services', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_services ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/services', ...guard, async (req, res) => {
  try {
    const { title, title_np, description, icon_name, sort_order, is_active } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Service title is required' });
    const [r] = await pool.query(
      'INSERT INTO cms_services (title, title_np, description, icon_name, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [title, title_np || '', description || '', icon_name || 'road', Number(sort_order || 0), is_active === 0 ? 0 : 1]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/services/:id', ...guard, async (req, res) => {
  try {
    const { title, title_np, description, icon_name, sort_order, is_active } = req.body;
    await pool.query(
      'UPDATE cms_services SET title = ?, title_np = ?, description = ?, icon_name = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [title, title_np || '', description || '', icon_name || 'road', Number(sort_order || 0), is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true, message: 'Service updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/services/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_services WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Service deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Projects Portfolio CRUD ────────────────────────────────
router.get('/admin/projects', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_projects ORDER BY sort_order ASC, id DESC');
    res.json({ success: true, data: rows.map(p => ({ ...p, gallery: safeJson(p.gallery_json, []) })) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/projects', ...guard, async (req, res) => {
  try {
    const {
      erp_project_id, title, title_np, category, location, client_agency, fiscal_year_bs,
      status, is_jv, is_featured, summary, details, cover_image, gallery, sort_order, is_published,
    } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Project title is required' });
    const [r] = await pool.query(
      `INSERT INTO cms_projects (
        erp_project_id, title, title_np, category, location, client_agency, fiscal_year_bs,
        status, is_jv, is_featured, summary, details, cover_image, gallery_json, sort_order, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        erp_project_id || null, title, title_np || '', category || 'roads', location || '',
        client_agency || '', fiscal_year_bs || '', status || 'completed',
        is_jv ? 1 : 0, is_featured ? 1 : 0, summary || '', details || '',
        cover_image || '/images/project-highway.jpg',
        JSON.stringify(Array.isArray(gallery) ? gallery : []),
        Number(sort_order || 0), is_published === 0 ? 0 : 1,
      ]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/projects/:id', ...guard, async (req, res) => {
  try {
    const {
      erp_project_id, title, title_np, category, location, client_agency, fiscal_year_bs,
      status, is_jv, is_featured, summary, details, cover_image, gallery, sort_order, is_published,
    } = req.body;
    await pool.query(
      `UPDATE cms_projects SET
        erp_project_id = ?, title = ?, title_np = ?, category = ?, location = ?,
        client_agency = ?, fiscal_year_bs = ?, status = ?, is_jv = ?, is_featured = ?,
        summary = ?, details = ?, cover_image = ?, gallery_json = ?, sort_order = ?, is_published = ?
       WHERE id = ?`,
      [
        erp_project_id || null, title, title_np || '', category || 'roads', location || '',
        client_agency || '', fiscal_year_bs || '', status || 'completed',
        is_jv ? 1 : 0, is_featured ? 1 : 0, summary || '', details || '',
        cover_image || '/images/project-highway.jpg',
        JSON.stringify(Array.isArray(gallery) ? gallery : []),
        Number(sort_order || 0), is_published ? 1 : 0, req.params.id,
      ]
    );
    res.json({ success: true, message: 'Project updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/projects/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_projects WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Equipment Showcase CRUD ────────────────────────────────
router.get('/admin/equipment', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_equipment ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/equipment', ...guard, async (req, res) => {
  try {
    const { name, description, quantity_label, image_url, sort_order, is_active } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Equipment name is required' });
    const [r] = await pool.query(
      'INSERT INTO cms_equipment (name, description, quantity_label, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [name, description || '', quantity_label || '', image_url || '/images/fleet-machinery.jpg', Number(sort_order || 0), is_active === 0 ? 0 : 1]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/equipment/:id', ...guard, async (req, res) => {
  try {
    const { name, description, quantity_label, image_url, sort_order, is_active } = req.body;
    await pool.query(
      'UPDATE cms_equipment SET name = ?, description = ?, quantity_label = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [name, description || '', quantity_label || '', image_url || '/images/fleet-machinery.jpg', Number(sort_order || 0), is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true, message: 'Equipment updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/equipment/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_equipment WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Equipment deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Team CRUD ──────────────────────────────────────────────
router.get('/admin/team', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_team ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/team', ...guard, async (req, res) => {
  try {
    const { name, role, department, bio, initials, photo_url, sort_order, is_active } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Name is required' });
    const autoInit = initials || name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const [r] = await pool.query(
      'INSERT INTO cms_team (name, role, department, bio, initials, photo_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, role || '', department || '', bio || '', autoInit, photo_url || '', Number(sort_order || 0), is_active === 0 ? 0 : 1]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/team/:id', ...guard, async (req, res) => {
  try {
    const { name, role, department, bio, initials, photo_url, sort_order, is_active } = req.body;
    const autoInit = initials || String(name || 'RP').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    await pool.query(
      'UPDATE cms_team SET name = ?, role = ?, department = ?, bio = ?, initials = ?, photo_url = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [name, role || '', department || '', bio || '', autoInit, photo_url || '', Number(sort_order || 0), is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true, message: 'Team member updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/team/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_team WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Team member deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Testimonials CRUD ──────────────────────────────────────
router.get('/admin/testimonials', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_testimonials ORDER BY sort_order ASC, id DESC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/testimonials', ...guard, async (req, res) => {
  try {
    const { author_name, organization, quote, project_ref, sort_order, is_active } = req.body;
    if (!author_name || !quote) return res.status(400).json({ success: false, message: 'Author and quote are required' });
    const [r] = await pool.query(
      'INSERT INTO cms_testimonials (author_name, organization, quote, project_ref, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [author_name, organization || '', quote, project_ref || '', Number(sort_order || 0), is_active === 0 ? 0 : 1]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/testimonials/:id', ...guard, async (req, res) => {
  try {
    const { author_name, organization, quote, project_ref, sort_order, is_active } = req.body;
    await pool.query(
      'UPDATE cms_testimonials SET author_name = ?, organization = ?, quote = ?, project_ref = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [author_name, organization || '', quote, project_ref || '', Number(sort_order || 0), is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true, message: 'Testimonial updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/testimonials/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_testimonials WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Testimonial deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Notices / Tenders / News CRUD ──────────────────────────
router.get('/admin/notices', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_notices ORDER BY id DESC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/admin/notices', ...guard, async (req, res) => {
  try {
    const { title, notice_type, date_bs, summary, body, is_published } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });
    const [r] = await pool.query(
      'INSERT INTO cms_notices (title, notice_type, date_bs, summary, body, is_published) VALUES (?, ?, ?, ?, ?, ?)',
      [title, notice_type || 'notice', date_bs || '', summary || '', body || '', is_published === 0 ? 0 : 1]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/notices/:id', ...guard, async (req, res) => {
  try {
    const { title, notice_type, date_bs, summary, body, is_published } = req.body;
    await pool.query(
      'UPDATE cms_notices SET title = ?, notice_type = ?, date_bs = ?, summary = ?, body = ?, is_published = ? WHERE id = ?',
      [title, notice_type || 'notice', date_bs || '', summary || '', body || '', is_published ? 1 : 0, req.params.id]
    );
    res.json({ success: true, message: 'Notice updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/notices/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_notices WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Notice deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── Website Inquiries Inbox ────────────────────────────────
router.get('/admin/inquiries', ...guard, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM cms_inquiries ORDER BY id DESC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/admin/inquiries/:id', ...guard, async (req, res) => {
  try {
    const { status, admin_notes } = req.body;
    await pool.query(
      'UPDATE cms_inquiries SET status = ?, admin_notes = ? WHERE id = ?',
      [status || 'new', admin_notes || '', req.params.id]
    );
    res.json({ success: true, message: 'Inquiry updated' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/admin/inquiries/:id', ...guard, async (req, res) => {
  try {
    await pool.query('DELETE FROM cms_inquiries WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Inquiry deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
