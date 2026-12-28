// Unified CMS Schema & Initial Seed for R.P. Builders Pvt. Ltd.
// (Chandranigahapur / Rautahat, Madhesh Province, Nepal)
// Works cleanly on BOTH Hostinger MySQL / MariaDB and local SQLite!

const DEFAULT_HERO_STATS = [
  { value: 'Roads & Bridges', label: 'Public Works & Highways', note: 'Editable in CMS' },
  { value: 'RCC Buildings', label: 'Government & Commercial', note: 'Editable in CMS' },
  { value: 'Owned Fleet', label: 'Excavators, Rollers & Tippers', note: 'Editable in CMS' },
  { value: 'Solo & JV', label: 'Madhesh & Nationwide Bids', note: 'Editable in CMS' },
];

const DEFAULT_PILLARS = [
  { icon: 'shield', title: 'Quality & Safety', description: 'Strict material testing, structural supervision, and disciplined site safety protocols.' },
  { icon: 'clock', title: 'On-Time Delivery', description: 'Experienced site engineers and company-owned heavy machinery eliminate delays.' },
  { icon: 'trending', title: 'ERP Transparency', description: 'Real-time voucher, material stock, thekedar, and partner ledger tracking.' },
];

const DEFAULT_PARTNERS = [
  'Municipalities',
  'Infrastructure Dev. Offices',
  'Road & Bridge Projects',
  'Joint Venture Partners',
  'Private Developers',
];

const DEFAULT_SECTIONS = [
  { id: 'hero', title: '01 · Hero Banner & KPI Strip', description: 'Headline, Nepal bridge visual, CTAs & live highlights', visible: true },
  { id: 'about', title: '02 · About R.P. Builders & Pillars', description: 'Company profile, Rautahat HQ, registration & standards', visible: true },
  { id: 'services', title: '03 · Engineering Services', description: 'Roads, bridges, buildings, drainage, earthworks & JV', visible: true },
  { id: 'projects', title: '04 · Featured Projects Portfolio', description: 'Filterable showcase with photos & ERP site sync', visible: true },
  { id: 'fleet', title: '05 · Heavy Equipment & Fleet', description: 'Excavators, rollers, graders, mixers & tippers', visible: true },
  { id: 'team', title: '06 · Leadership & Engineering Team', description: 'Director message & key engineers', visible: true },
  { id: 'notices', title: '07 · Notices, Tenders & Careers', description: 'Public announcements & hiring updates', visible: false },
  { id: 'contact', title: '08 · Contact & Quote Inquiry Form', description: 'Chandranigahapur HQ, map & CMS inquiry inbox', visible: true },
];

const DEFAULT_SERVICES = [
  {
    title: 'Roads & Highway Upgrading',
    title_np: 'सडक तथा राजमार्ग निर्माण',
    description: 'Blacktop asphalt paving, sub-base compaction, periodic maintenance, stone gabion walls, and corridor widening to DoR standards.',
    icon_name: 'road',
    sort_order: 1,
  },
  {
    title: 'RCC Bridges & Culverts',
    title_np: 'पुल तथा कल्भर्ट निर्माण',
    description: 'Reinforced-concrete box-girder bridges, slab culverts, pile foundations, and flood-resilient river-training embankment protection.',
    icon_name: 'bridge',
    sort_order: 2,
  },
  {
    title: 'Commercial & Government Buildings',
    title_np: 'व्यावसायिक तथा सरकारी भवन',
    description: 'Earthquake-resistant RCC frame structures, institutional offices, schools, health posts, and turnkey finishing packages.',
    icon_name: 'building',
    sort_order: 3,
  },
  {
    title: 'Drainage & Water Infrastructure',
    title_np: 'ढल तथा खानेपानी पूर्वाधार',
    description: 'Urban stormwater drainage systems, roadside masonry drains, intake structures, and municipal water utility networks.',
    icon_name: 'droplet',
    sort_order: 4,
  },
  {
    title: 'Earthworks & Slope Protection',
    title_np: 'माटो काम तथा तटबन्ध निर्माण',
    description: 'Bulk excavation, river embankment stabilization, gabion protection, site grading, and flood mitigation structures.',
    icon_name: 'mountain',
    sort_order: 5,
  },
  {
    title: 'Joint Ventures & Public Tenders',
    title_np: 'संयुक्त उपक्रम तथा ठेक्का व्यवस्थापन',
    description: 'Compliant e-GP (Bolpatra) bid execution, multi-partner JV project accounting, and milestone progress reporting.',
    icon_name: 'handshake',
    sort_order: 6,
  },
];

const DEFAULT_PROJECTS = [
  {
    title: 'Phuljhor–Kalinjor Road Maintenance (9.00 km)',
    title_np: 'फूलजोर–कालीन्जोर सडक आवधिक मर्मत (९ कि.मि.)',
    category: 'roads',
    location: 'Sarlahi, Madhesh Province',
    client_agency: 'DoLI / World Bank SNRTP (Ref: SNRTP-SAR-W-NCB-25-13-PM-075-76)',
    fiscal_year_bs: '2075/76 BS',
    status: 'completed',
    is_jv: 0,
    is_featured: 1,
    summary: 'Periodic maintenance and surface rehabilitation of the 9.00 km Phuljhor–Kalinjor rural corridor executed under the World Bank-backed SNRTP framework.',
    details: 'Scope included pavement rehabilitation, shoulder stabilization, drainage clearing, and quality-verified maintenance across the 9.00 km corridor connecting Sarlahi communities. Contract awarded September 2019.',
    cover_image: '/images/project-highway.jpg',
    sort_order: 1,
    is_published: 1,
  },
  {
    title: 'District Infrastructure & River Bridge Works',
    title_np: 'नदी पुल तथा तटबन्ध संरक्षण कार्य',
    category: 'bridges',
    location: 'Rautahat, Madhesh Province',
    client_agency: 'Public Works Showcase (Verify Status in CMS)',
    fiscal_year_bs: '2083/84 BS',
    status: 'ongoing',
    is_jv: 1,
    is_featured: 1,
    summary: 'Reinforced-concrete river bridge structure with deep piers, approach ramps, and flood-resilient gabion stone embankment protection.',
    details: 'Sample portfolio entry reflecting R.P. Builders\' bridge & river-crossing bidding profile in Rautahat (e.g., Jhajh River connectivity). Edit exact contract details, status, and photos in CMS.',
    cover_image: '/images/project-bridge.jpg',
    sort_order: 2,
    is_published: 1,
  },
  {
    title: 'Government & Institutional Building Construction',
    title_np: 'सरकारी तथा संस्थागत भवन निर्माण',
    category: 'buildings',
    location: 'Gaur / Chandranigahapur, Rautahat',
    client_agency: 'Public Works Showcase (Verify Status in CMS)',
    fiscal_year_bs: '2082/83 BS',
    status: 'completed',
    is_jv: 0,
    is_featured: 1,
    summary: 'Earthquake-resistant RCC frame institutional building featuring modern masonry louvers, glass facades, and complete turnkey site works.',
    details: 'Sample portfolio entry reflecting R.P. Builders\' public building tender participation in Rautahat. Update exact building name, completion year, and real site photographs inside CMS.',
    cover_image: '/images/project-building.jpg',
    sort_order: 3,
    is_published: 1,
  },
  {
    title: 'Municipal Road Upgrading & Earthworks',
    title_np: 'नगरपालिका सडक स्तरोन्नति तथा ग्राभेल/कालोपत्रे',
    category: 'earthworks',
    location: 'Rautahat District, Madhesh Province',
    client_agency: 'IDO / Municipal Works (Verify Status in CMS)',
    fiscal_year_bs: '2081/82 BS',
    status: 'completed',
    is_jv: 0,
    is_featured: 1,
    summary: 'Road upgrading, sub-grade compaction, drainage protection, and heavy earthmoving executed using our company-owned machinery fleet.',
    details: 'Sample portfolio entry reflecting municipal road upgrading works in Rautahat (such as Katahariya corridor notices). Update real scope and gallery photos in CMS.',
    cover_image: '/images/fleet-machinery.jpg',
    sort_order: 4,
    is_published: 1,
  },
];

const DEFAULT_EQUIPMENT = [
  { name: 'Hydraulic Excavators & Backhoes', description: 'Earth excavation, deep trenching, culvert cutting, and river embankment shaping.', quantity_label: 'Fleet Count in CMS', image_url: '/images/fleet-machinery.jpg', sort_order: 1 },
  { name: 'Vibratory Road Rollers & Compactors', description: 'Asphalt blacktop and sub-base layer density compaction to DoR standards.', quantity_label: 'Fleet Count in CMS', image_url: '/images/fleet-machinery.jpg', sort_order: 2 },
  { name: 'Heavy Tipper Trucks & Haulers', description: 'Bulk sand, aggregate, stone, brick, and excavated soil logistics across sites.', quantity_label: 'Fleet Count in CMS', image_url: '/images/fleet-machinery.jpg', sort_order: 3 },
  { name: 'Concrete Mixers, Generators & Bar Benders', description: 'Continuous RCC slab, column, culvert, and bridge pier casting support.', quantity_label: 'Fleet Count in CMS', image_url: '/images/fleet-machinery.jpg', sort_order: 4 },
];

const DEFAULT_TEAM = [
  { name: 'Managing Director', role: 'Executive Leadership', department: 'Management', bio: 'Update real director name, portrait photo, and leadership message in CMS → Team.', initials: 'MD', sort_order: 1 },
  { name: 'Lead Civil Engineer', role: 'Structural & QA/QC', department: 'Engineering', bio: 'BOQ supervision, laboratory testing verification, structural compliance, and site safety.', initials: 'PE', sort_order: 2 },
  { name: 'Accounts & Project Head', role: 'ERP & Operations', department: 'Finance', bio: 'Budget discipline, supplier & thekedar ledgers, JV settlements, and milestone handovers.', initials: 'PM', sort_order: 3 },
];

const DEFAULT_NOTICES = [
  {
    title: 'Welcome to the Official R.P. Builders Digital Portal',
    notice_type: 'news',
    date_bs: '2083-09-12',
    summary: 'Explore our civil engineering portfolio or send tender and construction inquiries directly online.',
    body: 'R.P. Builders Pvt. Ltd. (Chandranigahapur, Rautahat) has launched its unified website, CMS studio, and construction accounting ERP platform.',
    is_published: 1,
  },
];

async function initCmsSchema(pool, isMySQL) {
  const autoInc = isMySQL ? 'INT PRIMARY KEY AUTO_INCREMENT' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const boolCol = isMySQL ? 'TINYINT(1)' : 'INTEGER';
  const textCol = isMySQL ? 'LONGTEXT' : 'TEXT';
  const dtDefault = isMySQL ? 'DATETIME DEFAULT CURRENT_TIMESTAMP' : 'DATETIME DEFAULT CURRENT_TIMESTAMP';

  const ddl = [
    `CREATE TABLE IF NOT EXISTS cms_settings (
      id ${isMySQL ? 'INT PRIMARY KEY' : 'INTEGER PRIMARY KEY'},
      brand_name VARCHAR(200) DEFAULT 'R.P. BUILDERS PVT. LTD.',
      brand_name_np VARCHAR(200) DEFAULT 'आर. पी. विल्डर्स प्रा. लि.',
      tagline VARCHAR(255) DEFAULT 'Civil Engineering, Infrastructure & Construction · Nepal',
      tagline_np VARCHAR(255) DEFAULT 'सडक, पुल, भवन तथा पूर्वाधार निर्माणमा विश्वसनीय नाम',
      logo_url ${textCol},
      hero_eyebrow VARCHAR(200) DEFAULT 'Civil Engineering & Infrastructure · Rautahat, Nepal',
      hero_title VARCHAR(255) DEFAULT 'Building Infrastructure That Endures.',
      hero_subtitle ${textCol},
      hero_subtitle_np ${textCol},
      hero_bg_image ${textCol},
      hero_cta_primary VARCHAR(120) DEFAULT 'Explore Our Projects',
      hero_cta_secondary VARCHAR(120) DEFAULT 'Request Tender / Quote',
      hero_stats_json ${textCol},
      about_eyebrow VARCHAR(120) DEFAULT 'About R.P. Builders',
      about_title VARCHAR(255) DEFAULT 'Engineered for Madhesh & Nepal''s Infrastructure.',
      about_body_1 ${textCol},
      about_body_2 ${textCol},
      about_image ${textCol},
      about_badge_top VARCHAR(100) DEFAULT 'Verified Contractor',
      about_badge_title VARCHAR(120) DEFAULT 'Rautahat HQ',
      about_badge_sub VARCHAR(255) DEFAULT 'License class, PAN & OCR registration managed via CMS.',
      pillars_json ${textCol},
      address VARCHAR(255) DEFAULT 'Chandranigahapur, Rautahat, Madhesh Province, Nepal',
      registered_office VARCHAR(255) DEFAULT 'Gaur, Rautahat, Madhesh Province, Nepal',
      phone VARCHAR(80) DEFAULT '',
      whatsapp VARCHAR(80) DEFAULT '',
      email VARCHAR(160) DEFAULT '',
      office_hours VARCHAR(160) DEFAULT 'Sunday – Friday · 9:30 AM – 6:00 PM',
      pan_no VARCHAR(80) DEFAULT '',
      license_class VARCHAR(120) DEFAULT '',
      map_embed_url ${textCol},
      facebook_url VARCHAR(255) DEFAULT '',
      linkedin_url VARCHAR(255) DEFAULT '',
      seo_title VARCHAR(255) DEFAULT 'R.P. Builders Pvt. Ltd. | Civil Engineering & Construction — Rautahat, Nepal',
      seo_description ${textCol},
      footer_text ${textCol},
      partners_label VARCHAR(160) DEFAULT 'Public Works & Sectors Served',
      partners_json ${textCol},
      sections_json ${textCol},
      updated_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_services (
      id ${autoInc},
      title VARCHAR(200) NOT NULL,
      title_np VARCHAR(200) DEFAULT '',
      description ${textCol},
      icon_name VARCHAR(60) DEFAULT 'road',
      sort_order INT DEFAULT 0,
      is_active ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_projects (
      id ${autoInc},
      erp_project_id INT NULL,
      title VARCHAR(255) NOT NULL,
      title_np VARCHAR(255) DEFAULT '',
      category VARCHAR(60) DEFAULT 'roads',
      location VARCHAR(200) DEFAULT '',
      client_agency VARCHAR(255) DEFAULT '',
      fiscal_year_bs VARCHAR(40) DEFAULT '',
      status VARCHAR(40) DEFAULT 'completed',
      is_jv ${boolCol} DEFAULT 0,
      is_featured ${boolCol} DEFAULT 0,
      summary ${textCol},
      details ${textCol},
      cover_image ${textCol},
      gallery_json ${textCol},
      sort_order INT DEFAULT 0,
      is_published ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_equipment (
      id ${autoInc},
      name VARCHAR(200) NOT NULL,
      description ${textCol},
      quantity_label VARCHAR(100) DEFAULT '',
      image_url ${textCol},
      sort_order INT DEFAULT 0,
      is_active ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_team (
      id ${autoInc},
      name VARCHAR(160) NOT NULL,
      role VARCHAR(160) DEFAULT '',
      department VARCHAR(120) DEFAULT '',
      bio ${textCol},
      initials VARCHAR(10) DEFAULT 'RP',
      photo_url ${textCol},
      sort_order INT DEFAULT 0,
      is_active ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_testimonials (
      id ${autoInc},
      author_name VARCHAR(160) NOT NULL,
      organization VARCHAR(200) DEFAULT '',
      quote ${textCol} NOT NULL,
      project_ref VARCHAR(160) DEFAULT '',
      sort_order INT DEFAULT 0,
      is_active ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_notices (
      id ${autoInc},
      title VARCHAR(255) NOT NULL,
      notice_type VARCHAR(40) DEFAULT 'notice',
      date_bs VARCHAR(40) DEFAULT '',
      summary ${textCol},
      body ${textCol},
      is_published ${boolCol} DEFAULT 1,
      created_at ${dtDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cms_inquiries (
      id ${autoInc},
      full_name VARCHAR(160) NOT NULL,
      organization VARCHAR(200) DEFAULT '',
      phone VARCHAR(60) NOT NULL,
      email VARCHAR(160) DEFAULT '',
      service_type VARCHAR(160) DEFAULT '',
      message ${textCol} NOT NULL,
      status VARCHAR(30) DEFAULT 'new',
      admin_notes ${textCol},
      created_at ${dtDefault}
    )`,
  ];

  for (const statement of ddl) {
    await pool.query(statement);
  }

  // Seed singleton cms_settings ONLY if missing
  const [settingsRows] = await pool.query('SELECT id FROM cms_settings WHERE id = 1');
  if (!settingsRows || settingsRows.length === 0) {
    // Pull existing logo/name from company_settings if available
    let comp = {};
    try {
      const [cRows] = await pool.query('SELECT * FROM company_settings WHERE id = 1 LIMIT 1');
      comp = cRows[0] || {};
    } catch (_) {}

    const useAddr = (comp.company_address && comp.company_address !== 'Nepal')
      ? comp.company_address
      : 'Chandranigahapur, Rautahat, Madhesh Province, Nepal';
    const usePhone = (comp.company_phone && comp.company_phone !== '977-') ? comp.company_phone : '';

    await pool.query(
      `INSERT INTO cms_settings (
        id, brand_name, brand_name_np, tagline, tagline_np, logo_url,
        hero_eyebrow, hero_title, hero_subtitle, hero_subtitle_np, hero_bg_image,
        hero_cta_primary, hero_cta_secondary, hero_stats_json,
        about_eyebrow, about_title, about_body_1, about_body_2, about_image,
        about_badge_top, about_badge_title, about_badge_sub, pillars_json,
        address, registered_office, phone, whatsapp, email, office_hours,
        pan_no, license_class, map_embed_url, facebook_url, linkedin_url,
        seo_title, seo_description, footer_text, partners_label, partners_json, sections_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        1,
        comp.company_name || 'R.P. BUILDERS PVT. LTD.',
        comp.company_name_np || 'आर. पी. विल्डर्स प्रा. लि.',
        'Civil Engineering, Infrastructure & Construction · Rautahat, Nepal',
        'सडक, पुल, भवन तथा पूर्वाधार निर्माणमा विश्वसनीय नाम',
        '/logo.png',
        'Civil Engineering & Infrastructure · Rautahat, Nepal',
        'Building Infrastructure That Endures.',
        'From blacktop highways and rural transport maintenance to RCC river bridges, institutional buildings, and joint-venture public works across Madhesh Province and Nepal.',
        'सडक, पुल, भवन तथा पूर्वाधार निर्माणमा विश्वसनीय नाम — आर. पी. विल्डर्स प्रा. लि.',
        '/images/hero-bridge.jpg',
        'Explore Our Projects',
        'Request Tender / Quote',
        JSON.stringify(DEFAULT_HERO_STATS),
        'About R.P. Builders',
        'Engineered for Madhesh & Nepal\'s Infrastructure.',
        'R.P. Builders Pvt. Ltd. is a Rautahat-based Nepali civil engineering and construction company delivering roads, periodic highway maintenance, RCC bridges, culverts, embankment protection, and institutional buildings across Madhesh Province and beyond.',
        'Every solo and joint-venture project is managed through our integrated construction accounting ERP — keeping material procurement, thekedar milestones, daily labour, machinery, and financial reporting transparent and on schedule.',
        '/images/about-engineers.jpg',
        'Verified Contractor',
        'Rautahat HQ',
        'Chandranigahapur & Gaur, Rautahat — update license class & PAN in CMS.',
        JSON.stringify(DEFAULT_PILLARS),
        useAddr,
        'Gaur, Rautahat, Madhesh Province, Nepal',
        usePhone,
        '',
        comp.company_email || '',
        'Sunday – Friday · 9:30 AM – 6:00 PM',
        comp.company_pan || '',
        '',
        'https://maps.google.com/maps?q=Chandranigahapur%20Rautahat%20Nepal&t=&z=13&ie=UTF8&iwloc=&output=embed',
        '',
        '',
        'R.P. Builders Pvt. Ltd. | Civil Engineering & Construction — Rautahat, Nepal',
        'R.P. Builders Pvt. Ltd. in Chandranigahapur, Rautahat, Madhesh Province — roads, RCC bridges, government & commercial buildings, drainage, and joint venture infrastructure.',
        'Civil engineering, roads, RCC bridges, institutional buildings, and joint-venture public works serving Rautahat, Madhesh Province, and Nepal.',
        'Public Works & Sectors Served',
        JSON.stringify(DEFAULT_PARTNERS),
        JSON.stringify(DEFAULT_SECTIONS),
      ]
    );
  }

  // Seed Services if empty
  const [srvCount] = await pool.query('SELECT COUNT(*) AS cnt FROM cms_services');
  if (Number(srvCount[0]?.cnt || 0) === 0) {
    for (const s of DEFAULT_SERVICES) {
      await pool.query(
        'INSERT INTO cms_services (title, title_np, description, icon_name, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
        [s.title, s.title_np, s.description, s.icon_name, s.sort_order]
      );
    }
  }

  // Seed Projects if empty
  const [prjCount] = await pool.query('SELECT COUNT(*) AS cnt FROM cms_projects');
  if (Number(prjCount[0]?.cnt || 0) === 0) {
    for (const p of DEFAULT_PROJECTS) {
      await pool.query(
        `INSERT INTO cms_projects (
          title, title_np, category, location, client_agency, fiscal_year_bs,
          status, is_jv, is_featured, summary, details, cover_image, gallery_json,
          sort_order, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.title, p.title_np, p.category, p.location, p.client_agency, p.fiscal_year_bs,
          p.status, p.is_jv, p.is_featured, p.summary, p.details, p.cover_image, '[]',
          p.sort_order, p.is_published,
        ]
      );
    }
  }

  // Seed Equipment if empty
  const [eqCount] = await pool.query('SELECT COUNT(*) AS cnt FROM cms_equipment');
  if (Number(eqCount[0]?.cnt || 0) === 0) {
    for (const e of DEFAULT_EQUIPMENT) {
      await pool.query(
        'INSERT INTO cms_equipment (name, description, quantity_label, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
        [e.name, e.description, e.quantity_label, e.image_url, e.sort_order]
      );
    }
  }

  // Seed Team if empty
  const [tmCount] = await pool.query('SELECT COUNT(*) AS cnt FROM cms_team');
  if (Number(tmCount[0]?.cnt || 0) === 0) {
    for (const t of DEFAULT_TEAM) {
      await pool.query(
        'INSERT INTO cms_team (name, role, department, bio, initials, photo_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        [t.name, t.role, t.department, t.bio, t.initials, '', t.sort_order]
      );
    }
  }

  // Seed Notices if empty
  const [ntCount] = await pool.query('SELECT COUNT(*) AS cnt FROM cms_notices');
  if (Number(ntCount[0]?.cnt || 0) === 0) {
    for (const n of DEFAULT_NOTICES) {
      await pool.query(
        'INSERT INTO cms_notices (title, notice_type, date_bs, summary, body, is_published) VALUES (?, ?, ?, ?, ?, ?)',
        [n.title, n.notice_type, n.date_bs, n.summary, n.body, n.is_published]
      );
    }
  }
}

module.exports = {
  initCmsSchema,
  DEFAULT_HERO_STATS,
  DEFAULT_PILLARS,
  DEFAULT_PARTNERS,
  DEFAULT_SECTIONS,
};
