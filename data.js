/* ==========================================================================
   PRANNY FILMS — Data Layer & LocalStorage Persistence Store
   ========================================================================== */

const PF_STORAGE_KEY = "pranny_films_studio_state_v1";

const PF_DEFAULT_SERVICES = [
  {
    id: "srv-wedding",
    name: "Wedding Cinema",
    category: "Weddings",
    tagline: "Multi-day heritage films crafted like theatrical cinema.",
    description:
      "Full narrative coverage including teaser film, feature wedding documentary, drone aerials, multi-track audio mastering, and bespoke color grading.",
    priceINR: 185000,
    duration: "3 Days",
    turnaround: "28 Days",
    deliverables: [
      "3–5 min Cinematic Teaser",
      "18–25 min Feature Film",
      "4K Drone Aerial Coverage",
      "Raw Archival Vault"
    ],
    stage: "On Location",
    featured: true,
    active: true
  },
  {
    id: "srv-commercial",
    name: "Commercial & Brand Film",
    category: "Commercial",
    tagline: "Sculpted motion campaigns engineered for brand recall.",
    description:
      "Concept-to-delivery ad films with art direction, cinema lighting crew, high-speed product lensing, licensed score, and multi-aspect social cutdowns.",
    priceINR: 140000,
    duration: "1–2 Days",
    turnaround: "14 Days",
    deliverables: [
      "60s Master Commercial (4K)",
      "3 × 15s Vertical Cutdowns",
      "Original Sound Design",
      "Full Commercial Licensing"
    ],
    stage: "Soundstage A",
    featured: true,
    active: true
  },
  {
    id: "srv-prewedding",
    name: "Pre-Wedding & Editorial",
    category: "Weddings",
    tagline: "Intimate golden-hour visual stories & stills.",
    description:
      "Curated location scouting, editorial styling guidance, anamorphic motion reel, and 80+ hand-retouched medium-format look photographs.",
    priceINR: 68000,
    duration: "1 Day",
    turnaround: "12 Days",
    deliverables: [
      "2 min Anamorphic Film",
      "80 Retouched Editorial Stills",
      "Location & Moodboard Deck",
      "Online Private Gallery"
    ],
    stage: "On Location",
    featured: false,
    active: true
  },
  {
    id: "srv-music",
    name: "Music Video Production",
    category: "Music Videos",
    tagline: "Expressive visual worlds built around rhythm and light.",
    description:
      "Treatment development, atmospheric haze and lighting choreography, gimbal/dolly cinematography, performance pacing, and stylized film emulation.",
    priceINR: 115000,
    duration: "1 Day",
    turnaround: "16 Days",
    deliverables: [
      "Full 4K Master Video",
      "Director's Color Grade",
      "2 × Teaser Reels",
      "BTS Photo Set"
    ],
    stage: "Soundstage A",
    featured: true,
    active: true
  },
  {
    id: "srv-cyclorama",
    name: "Cyclorama Stage & Portrait",
    category: "Studio Portraits",
    tagline: "Full-day dry-hire or crewed shoot on our curved stage.",
    description:
      "Access our 1,800 sq ft infinity cyclorama with overhead grid rigging, tungsten and LED fixtures, client lounge, vanity room, and tether station.",
    priceINR: 32000,
    duration: "10 Hours",
    turnaround: "Same Day",
    deliverables: [
      "1,800 sq ft Infinity Cove",
      "Makeup & Wardrobe Suite",
      "Overhead DMX Lighting Grid",
      "High-Speed Client Lounge"
    ],
    stage: "Cyclorama Floor",
    featured: false,
    active: true
  },
  {
    id: "srv-podcast",
    name: "Podcast & Interview Stage",
    category: "Commercial",
    tagline: "Acoustically tuned multi-cam studio ready to roll.",
    description:
      "Four-angle 4K cinema recording, warm broadcast audio chain, live teleprompter, studio engineer on deck, and polished episode masters.",
    priceINR: 24000,
    duration: "4 Hours",
    turnaround: "5 Days",
    deliverables: [
      "Multi-Cam 4K Episode Edit",
      "Broadcast Audio Mastering",
      "5 Vertical Highlight Clips",
      "On-Deck Studio Engineer"
    ],
    stage: "Acoustic Stage B",
    featured: false,
    active: true
  },
  {
    id: "srv-grading",
    name: "Post-Production & DI Grading",
    category: "Color Grading",
    tagline: "Theatrical DaVinci Resolve finishing & sound mix.",
    description:
      "Bring your footage into our calibrated dark suite for narrative editing, shot matching, bespoke film-print emulation LUTs, and stereo/5.1 mixing.",
    priceINR: 45000,
    duration: "2 Days",
    turnaround: "7 Days",
    deliverables: [
      "Calibrated Reference Grading",
      "Custom Show LUT",
      "Broadcast Loudness Mix",
      "Master ProRes & Web Exports"
    ],
    stage: "Color Suite 01",
    featured: false,
    active: true
  }
];

const PF_PORTFOLIO = [
  {
    id: "pf-w1",
    title: "Sacred Vows Under Starlight",
    category: "Weddings",
    year: "2027",
    duration: "05:14",
    client: "Meera & Siddharth",
    image: "assets/wedding-pheras.jpg",
    camera: "ARRI Alexa Mini LF",
    lens: "Atlas Orion Anamorphic 40mm",
    colorist: "Sunny Kumar Yadav",
    note: "Royal evening pheras captured inside a candlelit sandstone courtyard beneath jasmine canopies and warm fairy lights."
  },
  {
    id: "pf-w2",
    title: "Lanterns by the Lake",
    category: "Pre-Wedding",
    year: "2027",
    duration: "02:48",
    client: "Ishita & Rohan",
    image: "assets/prewedding-lake.jpg",
    camera: "RED V-Raptor 8K",
    lens: "Leica R Vintage 50mm",
    colorist: "Meera Nair",
    note: "Intimate twilight lakeside pre-wedding portrait framed by glowing palace reflections and soft blue-hour ambience."
  },
  {
    id: "pf-w3",
    title: "Golden Marigold Morning",
    category: "Weddings",
    year: "2027",
    duration: "03:22",
    client: "Neha & Arjun",
    image: "assets/wedding-haldi.jpg",
    camera: "Sony FX6 + High-Speed",
    lens: "Sigma Cine 35mm T1.5",
    colorist: "Rohan Kulkarni",
    note: "Slow-motion backlit Haldi celebration bursting with sunlit marigold petals and candid family laughter."
  },
  {
    id: "pf-w4",
    title: "Dunes of Golden Hour",
    category: "Pre-Wedding",
    year: "2028",
    duration: "03:05",
    client: "Kavya & Dev",
    image: "assets/prewedding-desert.jpg",
    camera: "ARRI Alexa 35",
    lens: "Cooke Anamorphic 32mm",
    colorist: "Sunny Kumar Yadav",
    note: "Sweeping wide-angle Rajasthan desert pre-wedding film shaped by sunset flares, breeze, and quiet horizons."
  },
  {
    id: "pf-01",
    title: "The Courtyard of Udaipur",
    category: "Weddings",
    year: "2027",
    duration: "04:18",
    client: "Rhea & Vikramaditya",
    image: "assets/wedding-cinema.jpg",
    camera: "ARRI Alexa Mini LF",
    lens: "Atlas Orion Anamorphic 40mm",
    colorist: "Sunny Kumar Yadav",
    note: "Shot across three golden hours inside a 19th-century sandstone courtyard using natural bounce and subtle tungsten accents."
  },
  {
    id: "pf-02",
    title: "Obsidian — Eau de Parfum",
    category: "Commercial",
    year: "2026",
    duration: "01:02",
    client: "Kala Botanics",
    image: "assets/commercial-shoot.jpg",
    camera: "RED Komodo 6K",
    lens: "Cooke Mini S4 50mm",
    colorist: "Meera Nair",
    note: "Precision gimbal tabletop campaign filmed inside Soundstage A with sculpted golden key light and atmospheric micro-haze."
  },
  {
    id: "pf-03",
    title: "Afterglow in Amber",
    category: "Music Videos",
    year: "2026",
    duration: "03:46",
    client: "Aarav Sen",
    image: "assets/music-video.jpg",
    camera: "Sony FX6 + Gimbal",
    lens: "Sigma Cine High-Speed Primes",
    colorist: "Sunny Kumar Yadav",
    note: "Single-night atmospheric performance piece exploring volumetric amber beams contrasted with cool industrial shadows."
  },
  {
    id: "pf-04",
    title: "Film Print Emulation Reel",
    category: "Color Grading",
    year: "2026",
    duration: "01:55",
    client: "Pranny Finishing Lab",
    image: "assets/color-suite.jpg",
    camera: "Mixed Raw Formats",
    lens: "DaVinci Resolve Studio DI",
    colorist: "Sunny Kumar Yadav",
    note: "Showcase of custom Kodak 2383-inspired halation, highlight roll-off, and balanced skin-tone preservation."
  },
  {
    id: "pf-05",
    title: "Monolith — Season 03",
    category: "Studio Portraits",
    year: "2026",
    duration: "01:28",
    client: "Verve Atelier",
    image: "assets/cyclorama-stage.jpg",
    camera: "Hasselblad X2D / FX9",
    lens: "Zeiss Supreme Prime 50mm",
    colorist: "Rohan Kulkarni",
    note: "Minimalist lookbook film and motion stills captured on our freshly resurfaced charcoal-warm infinity cyclorama."
  },
  {
    id: "pf-06",
    title: "Behind the Lens — Soundstage A",
    category: "Commercial",
    year: "2026",
    duration: "02:12",
    client: "Pranny Films House",
    image: "assets/hero-studio.jpg",
    camera: "ARRI Alexa 35",
    lens: "Master Anamorphic 50mm",
    colorist: "Sunny Kumar Yadav",
    note: "An atmospheric glimpse inside our flagship production floor during principal photography on dolly track."
  }
];

const PF_DEFAULT_EQUIPMENT = [
  {
    id: "eq-red",
    name: "RED Komodo 6K Cinema Kit",
    category: "Camera",
    rateINR: 14000,
    unit: "per day",
    status: "Available",
    qty: 2,
    specs: "Super 35 Global Shutter, RF Mount, 4× CFast Cards"
  },
  {
    id: "eq-anamorphic",
    name: "Atlas Orion Anamorphic Set",
    category: "Lens",
    rateINR: 18000,
    unit: "per day",
    status: "On Shoot",
    qty: 1,
    specs: "40mm, 65mm, 100mm T2 — PL Mount Hard Case"
  },
  {
    id: "eq-ronin",
    name: "DJI Ronin 4D / RS4 Pro Rig",
    category: "Stabilizer",
    rateINR: 7500,
    unit: "per day",
    status: "Available",
    qty: 3,
    specs: "Dual handle, Lidar focus, wireless video transmitter"
  },
  {
    id: "eq-drone",
    name: "Aerial Drone Unit + Pilot",
    category: "Aerial",
    rateINR: 16500,
    unit: "per day",
    status: "Available",
    qty: 1,
    specs: "Inspire 3 8K ProRes Raw, DGCA-licensed operator"
  },
  {
    id: "eq-lighting",
    name: "Tungsten & Skypanel Lighting Pack",
    category: "Lighting",
    rateINR: 11000,
    unit: "per day",
    status: "Available",
    qty: 2,
    specs: "ARRI SkyPanel S60, Aputure 1200d, C-Stands & Haze"
  },
  {
    id: "eq-audio",
    name: "Cinema Location Audio Suite",
    category: "Audio",
    rateINR: 6500,
    unit: "per day",
    status: "Maintenance",
    qty: 2,
    specs: "Sound Devices MixPre-6 II, Boom, 4× Wireless Lavs"
  },
  {
    id: "eq-editor",
    name: "Express 48-Hr Edit Add-on",
    category: "Crew",
    rateINR: 19000,
    unit: "flat",
    status: "Available",
    qty: 4,
    specs: "Dedicated senior editor for rapid teaser delivery"
  }
];

const PF_STAGES = [
  {
    id: "stage-a",
    name: "Soundstage A",
    size: "2,400 sq ft",
    ceiling: "22 ft clear height",
    image: "assets/hero-studio.jpg",
    description: "Soundproof flagship stage with motorised lighting grid, drive-in shutter, dolly track bay, and blackout rigging.",
    bestFor: "Commercials, Music Videos, Narrative Sets"
  },
  {
    id: "stage-cy",
    name: "Cyclorama Floor",
    size: "1,800 sq ft",
    ceiling: "16 ft seamless cove",
    image: "assets/cyclorama-stage.jpg",
    description: "Three-wall infinity curve ready for crisp editorial campaigns, fashion films, automotive tabletop, and portraits.",
    bestFor: "Lookbooks, Product Shoots, Editorial"
  },
  {
    id: "stage-pod",
    name: "Acoustic Stage B",
    size: "680 sq ft",
    ceiling: "12 ft acoustic bay",
    image: "assets/commercial-shoot.jpg",
    description: "Acoustically treated dark stage engineered for luxury product macro, motion-control gimbals, podcasts, and interviews.",
    bestFor: "Product Films, Podcasts, Interviews"
  },
  {
    id: "stage-di",
    name: "Color Suite 01",
    size: "360 sq ft",
    ceiling: "Calibrated dark room",
    image: "assets/color-suite.jpg",
    description: "DaVinci Resolve Mini Panel desk paired with a Sony BVM-HX reference monitor and acoustic near-field playback.",
    bestFor: "DI Grading, Offline/Online Edit, Sound Mix"
  }
];

const PF_CREW = [
  "Sunny Kumar Yadav (Director / DP)",
  "Meera Nair (Senior Colorist)",
  "Rohan Kulkarni (Gaffer & Camera Op)",
  "Tanvi Joshi (Executive Producer)",
  "Kabir Malhotra (Sound Engineer)"
];

const PF_PIPELINE_STAGES = [
  "Inquiry",
  "Confirmed",
  "Pre-Production",
  "Shoot Day",
  "Editing",
  "Review",
  "Delivered"
];

const PF_DEFAULT_BOOKINGS = [
  {
    id: "PF-2026-1041",
    clientName: "Ananya Kapoor",
    clientEmail: "ananya.kapoor@example.com",
    clientPhone: "+91 98201 44120",
    company: "Kapoor Fine Jewels",
    serviceId: "srv-commercial",
    serviceName: "Commercial & Brand Film",
    stage: "Soundstage A",
    date: "2026-12-28",
    endDate: "2026-12-29",
    timeSlot: "Full Day (09:00 – 19:00)",
    addons: ["eq-anamorphic", "eq-lighting"],
    subtotalINR: 169000,
    taxINR: 0,
    totalINR: 169000,
    paidINR: 100000,
    paymentStatus: "Deposit Paid",
    status: "Pre-Production",
    crew: "Sunny Kumar Yadav (Director / DP)",
    brief: "Festive heirloom diamond collection launch film — dark marble tabletop macro with warm tungsten highlights.",
    createdAt: "2026-12-10"
  },
  {
    id: "PF-2026-1042",
    clientName: "Rhea & Vikramaditya",
    clientEmail: "rhea.sharma@example.com",
    clientPhone: "+91 98112 78234",
    company: "Private Client",
    serviceId: "srv-wedding",
    serviceName: "Wedding Cinema",
    stage: "On Location",
    date: "2026-12-30",
    endDate: "2027-01-01",
    timeSlot: "Full Day (09:00 – 19:00)",
    addons: ["eq-drone", "eq-editor"],
    subtotalINR: 220500,
    taxINR: 0,
    totalINR: 220500,
    paidINR: 220500,
    paymentStatus: "Paid in Full",
    status: "Confirmed",
    crew: "Tanvi Joshi (Executive Producer)",
    brief: "Three-day heritage wedding in Jaipur. Sunset pheras, sangeet concert coverage, and 48-hour teaser delivery.",
    createdAt: "2026-12-04"
  },
  {
    id: "PF-2026-1043",
    clientName: "Aarav Sen",
    clientEmail: "aarav.sen@labelindigo.in",
    clientPhone: "+91 97650 31908",
    company: "Label Indigo Records",
    serviceId: "srv-music",
    serviceName: "Music Video Production",
    stage: "Soundstage A",
    date: "2027-01-04",
    endDate: "2027-01-04",
    timeSlot: "Evening (14:00 – 22:00)",
    addons: ["eq-ronin", "eq-lighting"],
    subtotalINR: 133500,
    taxINR: 0,
    totalINR: 133500,
    paidINR: 78000,
    paymentStatus: "Deposit Paid",
    status: "Editing",
    crew: "Rohan Kulkarni (Gaffer & Camera Op)",
    brief: "Single 'Midnight Monsoon' — atmospheric haze, silhouette choreography, warm amber-teal contrast.",
    createdAt: "2026-12-01"
  },
  {
    id: "PF-2026-1044",
    clientName: "Devika Menon",
    clientEmail: "devika@northline.vc",
    clientPhone: "+91 99004 51287",
    company: "Northline Ventures",
    serviceId: "srv-podcast",
    serviceName: "Podcast & Interview Stage",
    stage: "Acoustic Stage B",
    date: "2027-01-06",
    endDate: "2027-01-06",
    timeSlot: "Morning (09:00 – 13:00)",
    addons: [],
    subtotalINR: 24000,
    taxINR: 0,
    totalINR: 24000,
    paidINR: 0,
    paymentStatus: "Unpaid",
    status: "Inquiry",
    crew: "Kabir Malhotra (Sound Engineer)",
    brief: "Two back-to-back founder episodes for Season 02 video podcast launch.",
    createdAt: "2026-12-21"
  },
  {
    id: "PF-2026-1045",
    clientName: "Siddharth Rao",
    clientEmail: "sid@verveatelier.co",
    clientPhone: "+91 98450 22914",
    company: "Verve Atelier",
    serviceId: "srv-cyclorama",
    serviceName: "Cyclorama Stage & Portrait",
    stage: "Cyclorama Floor",
    date: "2027-01-08",
    endDate: "2027-01-08",
    timeSlot: "Full Day (09:00 – 19:00)",
    addons: ["eq-red"],
    subtotalINR: 46000,
    taxINR: 0,
    totalINR: 46000,
    paidINR: 46000,
    paymentStatus: "Paid in Full",
    status: "Shoot Day",
    crew: "Rohan Kulkarni (Gaffer & Camera Op)",
    brief: "Autumn/Winter minimalist menswear campaign — 14 looks, tethered capture plus short motion reels.",
    createdAt: "2026-12-14"
  },
  {
    id: "PF-2026-1046",
    clientName: "Neha & Arjun Verma",
    clientEmail: "neha.verma@example.com",
    clientPhone: "+91 98229 66102",
    company: "Private Client",
    serviceId: "srv-prewedding",
    serviceName: "Pre-Wedding & Editorial",
    stage: "On Location",
    date: "2026-12-18",
    endDate: "2026-12-18",
    timeSlot: "Afternoon (13:00 – 20:00)",
    addons: ["eq-ronin"],
    subtotalINR: 75500,
    taxINR: 0,
    totalINR: 75500,
    paidINR: 75500,
    paymentStatus: "Paid in Full",
    status: "Review",
    crew: "Meera Nair (Senior Colorist)",
    brief: "Lakeside twilight editorial shoot. First cut uploaded for couple feedback.",
    createdAt: "2026-11-28"
  },
  {
    id: "PF-2026-1047",
    clientName: "Kala Horology",
    clientEmail: "studio@kalahorology.com",
    clientPhone: "+91 98100 84211",
    company: "Kala Horology",
    serviceId: "srv-grading",
    serviceName: "Post-Production & DI Grading",
    stage: "Color Suite 01",
    date: "2026-12-12",
    endDate: "2026-12-13",
    timeSlot: "Full Day (09:00 – 19:00)",
    addons: [],
    subtotalINR: 45000,
    taxINR: 0,
    totalINR: 45000,
    paidINR: 45000,
    paymentStatus: "Paid in Full",
    status: "Delivered",
    crew: "Meera Nair (Senior Colorist)",
    brief: "Final HDR/SDR master finish and show LUT handoff for three flagship watch films.",
    createdAt: "2026-11-20"
  }
];

const PF_DEFAULT_BLOCKED_DATES = [
  { date: "2026-12-25", reason: "Studio Holiday — Closed" },
  { date: "2027-01-02", reason: "Equipment Calibration & Grid Check" },
  { date: "2027-01-12", reason: "Private Label Lockout" }
];

const PF_REVENUE_SERIES = [
  { month: "Jul", revenue: 410000, bookings: 5 },
  { month: "Aug", revenue: 560000, bookings: 7 },
  { month: "Sep", revenue: 485000, bookings: 6 },
  { month: "Oct", revenue: 720000, bookings: 9 },
  { month: "Nov", revenue: 845000, bookings: 11 },
  { month: "Dec", revenue: 912000, bookings: 12 }
];

const PF_DEFAULT_CUSTOMERS = [
  {
    name: "Ananya Kapoor",
    email: "ananya.kapoor@example.com",
    phone: "+91 98201 44120",
    company: "Kapoor Fine Jewels",
    password: "client2026",
    joinedAt: "2026-12-01"
  },
  {
    name: "Aarav Sen",
    email: "aarav.sen@labelindigo.in",
    phone: "+91 97650 31908",
    company: "Label Indigo Records",
    password: "indigo2026",
    joinedAt: "2026-11-18"
  }
];

function createDefaultState() {
  return {
    currency: "INR",
    exchangeRateUSD: 84,
    taxRate: 0,
    services: JSON.parse(JSON.stringify(PF_DEFAULT_SERVICES)),
    equipment: JSON.parse(JSON.stringify(PF_DEFAULT_EQUIPMENT)),
    bookings: JSON.parse(JSON.stringify(PF_DEFAULT_BOOKINGS)),
    blockedDates: JSON.parse(JSON.stringify(PF_DEFAULT_BLOCKED_DATES)),
    customers: JSON.parse(JSON.stringify(PF_DEFAULT_CUSTOMERS)),
    currentCustomerEmail: null,
    adminSignedIn: false
  };
}

function loadStudioState() {
  try {
    const raw = localStorage.getItem(PF_STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const defaults = createDefaultState();
    const rawBookings = Array.isArray(parsed.bookings) ? parsed.bookings : defaults.bookings;
    const normalizedBookings = rawBookings.map((b) => {
      const sub = Number(b.subtotalINR ?? b.totalINR ?? 0);
      const paid = Math.min(sub, Number(b.paidINR || 0));
      return {
        ...b,
        taxINR: 0,
        totalINR: sub,
        paidINR: b.paymentStatus === "Paid in Full" ? sub : paid
      };
    });
    return {
      ...defaults,
      ...parsed,
      taxRate: 0,
      services: Array.isArray(parsed.services) && parsed.services.length ? parsed.services : defaults.services,
      equipment: Array.isArray(parsed.equipment) && parsed.equipment.length ? parsed.equipment : defaults.equipment,
      bookings: normalizedBookings,
      blockedDates: Array.isArray(parsed.blockedDates) ? parsed.blockedDates : defaults.blockedDates,
      customers: Array.isArray(parsed.customers) && parsed.customers.length ? parsed.customers : defaults.customers,
      currentCustomerEmail: parsed.currentCustomerEmail || null
    };
  } catch (err) {
    console.warn("Could not read saved state, using defaults.", err);
    return createDefaultState();
  }
}

function saveStudioState(state) {
  try {
    localStorage.setItem(PF_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Could not persist studio state.", err);
  }
}

function formatMoney(amountINR, currency = "INR") {
  const safeVal = Number(amountINR) || 0;
  if (currency === "USD") {
    const usd = Math.round(safeVal / 84);
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(usd);
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(safeVal);
}

function generateBookingId(bookings) {
  const nums = bookings
    .map((b) => {
      const m = String(b.id || "").match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 1040;
    });
  const next = (nums.length ? Math.max(...nums) : 1040) + 1;
  return `PF-2026-${next}`;
}

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDisplayDate(iso) {
  if (!iso) return "—";
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
