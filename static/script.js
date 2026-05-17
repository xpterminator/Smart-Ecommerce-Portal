// ============================================================
// script.js — PricePilot AI Frontend
// ============================================================
// This file handles:
// - Fetching products from Flask API
// - Rendering product cards
// - Live search & filtering
// - Product analysis display
// - Recommendations tabs
// - Compare functionality
// - Dark/light mode toggle
// - Animated counters
// ============================================================


// ─── WAIT FOR DOM TO LOAD ────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // ─── STATE ─────────────────────────────────────────────
  // Keep track of all products and current filtered list
  let allProducts = [];       // All products from API
  let displayedProducts = []; // Currently shown products
  let currentCategory = '';   // Active category filter
  let currentSort = 'default'; // Active sort method

  // ─── DOM REFERENCES ────────────────────────────────────
  const productGrid = document.getElementById('product-grid');
  const recGrid = document.getElementById('rec-grid');
  const searchInput = document.getElementById('search-input');
  const searchBtn = document.getElementById('search-btn');
  const searchSuggestions = document.getElementById('search-suggestions');
  const noResults = document.getElementById('no-results');
  const loadingScreen = document.getElementById('loading-screen');
  const themeToggle = document.getElementById('theme-toggle');
  const compareA = document.getElementById('compare-a');
  const compareB = document.getElementById('compare-b');
  const compareBtn = document.getElementById('compare-btn');
  const compareResult = document.getElementById('compare-result');
  const navbar = document.getElementById('navbar');


  // ============================================================
  // THEME TOGGLE (Dark / Light Mode)
  // ============================================================
  let isDark = false;

  themeToggle.addEventListener('click', () => {
    isDark = !isDark;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    themeToggle.querySelector('.theme-icon').textContent = isDark ? '☽' : '☀';
  });


  // ============================================================
  // NAVBAR: Add shadow on scroll
  // ============================================================
  window.addEventListener('scroll', () => {
    if (window.scrollY > 20) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  });


  // ============================================================
  // HELPER: Format price to Indian Rupees
  // Example: 134900 → ₹1,34,900
  // ============================================================
  function formatPrice(price) {
    const num = parseFloat(price);
    return '₹' + num.toLocaleString('en-IN');
  }


  // ============================================================
  // HELPER: Generate star rating HTML
  // ============================================================
  function generateStars(rating) {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;

    return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
  }


  // ============================================================
  // HELPER: Get badge class based on price status
  // ============================================================
  function getPriceBadgeClass(badge) {
    if (badge === 'Great Deal') return 'badge-deal';
    if (badge === 'Overpriced') return 'badge-overpriced';
    return 'badge-fair';
  }


  // ============================================================
  // RENDER: Build HTML for a single product card
  // ============================================================
  function createProductCard(product, index) {
    // Determine stagger animation delay based on card position
    const delay = (index % 8) * 0.07;

    // Decide badges to show
    let badgesHTML = `<span class="badge ${getPriceBadgeClass(product.price_badge)}">${product.price_badge}</span>`;

    if (product.is_best_deal) {
      badgesHTML += `<span class="badge badge-best-deal">Best Deal</span>`;
    }

    if (product.is_trending) {
      badgesHTML += `<span class="badge badge-trending">Trending</span>`;
    }

    // Price difference indicator
    const diffValue = parseFloat(product.price_diff_percent);
    let diffHTML = '';
    if (diffValue > 0) {
      diffHTML = `<span class="price-diff price-up">+${diffValue}%</span>`;
    } else if (diffValue < 0) {
      diffHTML = `<span class="price-diff price-down">${diffValue}%</span>`;
    }

    // Build the full card HTML
    return `
      <div class="product-card" 
           style="animation-delay: ${delay}s"
           onclick="window.handleProductClick(${product.id})">
        
        <!-- Image area with badges -->
        <div class="card-image-wrap">
          <div class="card-badges">${badgesHTML}</div>
          <img 
            src="${product.image_location || product.image_url}" 
            alt="${product.name}"
            onerror="this.src='https://via.placeholder.com/150x150?text=${encodeURIComponent(product.name)}'"
            loading="lazy"
          />
        </div>

        <!-- Card body -->
        <div class="card-body">
          <div class="card-category">${product.category}</div>
          <div class="card-name">${product.name}</div>
          <div class="card-brand">${product.brand}</div>

          <!-- Price -->
          <div class="card-price-row">
            <span class="card-price">${formatPrice(product.price)}</span>
            <span class="card-market-avg">${formatPrice(product.market_average_price)}</span>
            ${diffHTML}
          </div>

          <!-- Stars -->
          <div class="card-rating">
            <span class="stars">${generateStars(parseFloat(product.rating))}</span>
            <span class="rating-num">${product.rating}</span>
          </div>

          <!-- Value score bar -->
          <div class="value-score-wrap">
            <span class="value-label">Value Score</span>
            <div class="value-bar-track">
              <div class="value-bar-fill" style="width: ${product.value_score}%"></div>
            </div>
            <span class="value-num">${product.value_score}</span>
          </div>

          <!-- Recommendation label -->
          <div class="rec-label">
            ${product.recommendation_label} · ${product.recommendation_confidence}% confidence
          </div>
        </div>
      </div>
    `;
  }


  // ============================================================
  // RENDER: Display products in the grid
  // ============================================================
  function renderProducts(products) {
    // Show "no results" message if list is empty
    if (products.length === 0) {
      productGrid.innerHTML = '';
      noResults.classList.remove('hidden');
      return;
    }

    noResults.classList.add('hidden');

    // Build HTML for all cards and inject into grid
    productGrid.innerHTML = products
      .map((product, index) => createProductCard(product, index))
      .join('');
  }


  // ============================================================
  // API: Fetch all products from Flask
  // ============================================================
  async function loadProducts(search = '', category = '') {
    try {
      // Build URL with optional query parameters
      let url = '/products';
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (category) params.append('category', category);
      if (params.toString()) url += '?' + params.toString();

      const response = await fetch(url);

      // Check if request was successful
      if (!response.ok) throw new Error('Failed to fetch products');

      const products = await response.json();
      allProducts = products;
      displayedProducts = [...products];

      // Apply current sort
      applySortToDisplay();

      // Populate compare dropdowns
      populateCompareDropdowns(allProducts);

    } catch (error) {
      console.error('Error loading products:', error);
      productGrid.innerHTML = '<p style="text-align:center; color: var(--text-secondary); padding: 40px;">Failed to load products. Make sure Flask server is running.</p>';
    }
  }


  // ============================================================
  // SORT: Apply current sort setting to displayed products
  // ============================================================
  function applySortToDisplay() {
    let sorted = [...displayedProducts];

    switch (currentSort) {
      case 'price-asc':
        sorted.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
        break;
      case 'price-desc':
        sorted.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
        break;
      case 'rating':
        sorted.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
        break;
      case 'value':
        sorted.sort((a, b) => parseFloat(b.value_score) - parseFloat(a.value_score));
        break;
      default:
        // Default: no extra sort
        break;
    }

    renderProducts(sorted);
  }


  // ============================================================
  // SORT BUTTONS: Click handler
  // ============================================================
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Update active state
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update sort and re-render
      currentSort = btn.dataset.sort;
      applySortToDisplay();
    });
  });


  // ============================================================
  // SEARCH: Live search with suggestions
  // ============================================================
  let searchTimeout; // Used for debouncing (delay search until user stops typing)

  searchInput.addEventListener('input', () => {
    const query = searchInput.value.toLowerCase().trim();

    // Show suggestions based on current products
    showSuggestions(query);

    // Debounce: wait 300ms after last keystroke before searching
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      performSearch(query);
    }, 300);
  });

  // Search button click
  searchBtn.addEventListener('click', () => {
    hideSuggestions();
    performSearch(searchInput.value.trim());
  });

  // Search on Enter key
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      hideSuggestions();
      performSearch(searchInput.value.trim());
    }
  });

  // Hide suggestions when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      hideSuggestions();
    }
  });

  function performSearch(query) {
    loadProducts(query, currentCategory);
  }

  function showSuggestions(query) {
    if (!query || query.length < 2) {
      hideSuggestions();
      return;
    }

    // Filter product names that match query
    const matches = allProducts
      .filter(p => 
        p.name.toLowerCase().includes(query) || 
        p.brand.toLowerCase().includes(query)
      )
      .slice(0, 5); // Max 5 suggestions

    if (matches.length === 0) {
      hideSuggestions();
      return;
    }

    // Build suggestions HTML
    searchSuggestions.innerHTML = matches
      .map(p => `
        <div class="suggestion-item" onclick="selectSuggestion('${p.name}')">
          ${p.name} <span style="color: var(--text-tertiary); font-size:11px;">— ${p.brand}</span>
        </div>
      `)
      .join('');

    searchSuggestions.classList.remove('hidden');
  }

  function hideSuggestions() {
    searchSuggestions.classList.add('hidden');
  }

  // Make selectSuggestion globally accessible (called from inline onclick)
  window.selectSuggestion = function(name) {
    searchInput.value = name;
    hideSuggestions();
    performSearch(name);
  };


  // ============================================================
  // CATEGORY PILLS: Filter by category
  // ============================================================
  document.querySelectorAll('.pill').forEach(pill => {
    pill.addEventListener('click', () => {
      // Update active pill
      document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');

      // Set category and reload
      currentCategory = pill.dataset.category;
      loadProducts(searchInput.value.trim(), currentCategory);
    });
  });


  // ============================================================
  // MODAL: References and open/close helpers
  // ============================================================
  const modalBackdrop  = document.getElementById('modal-backdrop');
  const analysisModal  = document.getElementById('analysis-modal');
  const modalClose     = document.getElementById('modal-close');
  const modalLoading   = document.getElementById('modal-loading');
  const modalContent   = document.getElementById('modal-content');

  // Open modal — shows spinner first
  function openModal() {
    // Show backdrop and modal box
    modalBackdrop.classList.remove('hidden');
    analysisModal.classList.remove('hidden');
    // Prevent page scrolling while modal is open
    document.body.style.overflow = 'hidden';
    // Trigger CSS entry animation on next frame
    requestAnimationFrame(() => {
      analysisModal.classList.add('visible');
    });
    // Start in loading state
    modalLoading.classList.remove('hidden');
    modalContent.classList.add('hidden');
  }

  // Close modal
  function closeModal() {
    analysisModal.classList.remove('visible');
    // Wait for animation to finish before hiding
    setTimeout(() => {
      analysisModal.classList.add('hidden');
      modalBackdrop.classList.add('hidden');
      document.body.style.overflow = '';
    }, 300);
  }

  // Close on × button
  modalClose.addEventListener('click', closeModal);

  // Close when clicking the dark backdrop
  modalBackdrop.addEventListener('click', closeModal);

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });


  // ============================================================
  // PRODUCT CLICK: Open modal and fetch analysis
  // ============================================================
  window.handleProductClick = async function(productId) {
    // Open the modal immediately (shows spinner)
    openModal();

    try {
      // Fetch analysis and prediction from Flask in parallel
      const [analysisRes, predRes] = await Promise.all([
        fetch(`/analyze/${productId}`),
        fetch(`/predict/${productId}`)
      ]);

      if (!analysisRes.ok) throw new Error('Analysis fetch failed');
      if (!predRes.ok)     throw new Error('Prediction fetch failed');

      const data    = await analysisRes.json();
      const predData = await predRes.json();

      // Fill modal with data
      displayAnalysisInModal(data, predData);

    } catch (error) {
      console.error('Error fetching analysis:', error);
      // Show a simple error message inside the modal
      modalLoading.innerHTML = '<p style="color:var(--danger); padding:40px; text-align:center;">Failed to load analysis. Make sure Flask is running.</p>';
    }
  };


  // ============================================================
  // DISPLAY: Fill the modal with product analysis data
  // ============================================================
  function displayAnalysisInModal(data, predData) {
    // ── Product header ──
    // Find the local product to get image_location
    const localProduct = allProducts.find(p => parseInt(p.id) === parseInt(data.product_id));
    document.getElementById('modal-img').src = localProduct?.image_location || localProduct?.image_url || '';
    document.getElementById('modal-name').textContent    = data.product_name;
    document.getElementById('modal-brand').textContent   = data.brand + ' · ' + data.category;

    // Price badge styling
    const badgeEl   = document.getElementById('modal-badge');
    const badgeText = data.price_analysis.price_badge;
    badgeEl.textContent = badgeText;
    if (badgeText.includes('Great Deal')) {
      badgeEl.style.cssText = 'background:rgba(52,199,89,0.15);color:#28a745;border:1px solid rgba(52,199,89,0.3);border-radius:99px;padding:3px 10px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;';
    } else if (badgeText.includes('Overpriced')) {
      badgeEl.style.cssText = 'background:rgba(255,59,48,0.12);color:#dc3545;border:1px solid rgba(255,59,48,0.25);border-radius:99px;padding:3px 10px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;';
    } else {
      badgeEl.style.cssText = 'background:rgba(255,159,10,0.15);color:#d4820a;border:1px solid rgba(255,159,10,0.3);border-radius:99px;padding:3px 10px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;';
    }

    // ── Metric cards ──
    document.getElementById('m-price').textContent  = formatPrice(data.current_price);
    document.getElementById('m-market').textContent = formatPrice(data.market_average_price);

    const diff    = data.price_analysis.percentage_diff;
    const diffEl  = document.getElementById('m-diff');
    diffEl.textContent  = (diff > 0 ? '+' : '') + diff + '%';
    diffEl.style.color  = diff > 5 ? 'var(--danger)' : diff < -5 ? 'var(--good)' : 'var(--warn)';

    document.getElementById('m-value').textContent = localProduct?.value_score ?? '—';
    document.getElementById('m-rating').textContent = data.rating + ' / 5';
    document.getElementById('m-rec').textContent    = data.price_analysis.status;

    // ── Score bars ──
    setScoreBar('performance', data.performance_score);
    setScoreBar('battery',     data.battery_score);
    setScoreBar('features',    data.features_score);

    // ── Advice text ──
    document.getElementById('modal-advice').textContent = data.price_analysis.recommendation;

    // ── Price prediction ──
    displayPrediction(predData, data.current_price);

    // ── Swap spinner → content ──
    modalLoading.classList.add('hidden');
    modalContent.classList.remove('hidden');

    // Reset scroll position to top
    document.querySelector('.modal-body').scrollTop = 0;
  }

  function setScoreBar(name, value) {
    document.getElementById(`bar-${name}`).style.width = value + '%';
    document.getElementById(`num-${name}`).textContent = value;
  }


  // ============================================================
  // DISPLAY: Render price prediction bar chart
  // ============================================================
  function displayPrediction(predData, currentPrice) {
    const container = document.getElementById('prediction-chart');
    const predictions = predData.predictions;

    // Add current price as first bar
    const allPrices = [currentPrice, ...predictions.map(p => p.predicted_price)];
    const maxPrice = Math.max(...allPrices);
    const minPrice = Math.min(...allPrices);
    const priceRange = maxPrice - minPrice || 1;

    // Include current price bar
    const allBars = [
      { month: 'Now', price: currentPrice },
      ...predictions.map(p => ({ month: p.month, price: p.predicted_price }))
    ];

    container.innerHTML = allBars.map(bar => {
      // Height proportional to price (min 20px, max 100px)
      const heightPct = 20 + ((bar.price - minPrice) / priceRange) * 80;

      return `
        <div class="pred-bar-wrap">
          <div class="pred-price">${formatPrice(bar.price)}</div>
          <div class="pred-bar" style="height: ${heightPct}px;"></div>
          <div class="pred-label">${bar.month}</div>
        </div>
      `;
    }).join('');

    // Show prediction advice
    document.getElementById('prediction-advice').textContent = predData.advice;
  }


  // ============================================================
  // RECOMMENDATIONS: Load and display by tab
  // ============================================================
  let recData = {}; // Store loaded recommendations

  async function loadRecommendations() {
    try {
      const response = await fetch('/recommend');
      if (!response.ok) throw new Error('Failed to load recommendations');

      recData = await response.json();

      // Show the default tab (recommended)
      renderRecommendations('recommended');

    } catch (error) {
      console.error('Error loading recommendations:', error);
    }
  }

  function renderRecommendations(tab) {
    const products = recData[tab] || [];

    if (products.length === 0) {
      recGrid.innerHTML = '<p style="text-align:center; color:var(--text-secondary); padding:40px;">No products in this category.</p>';
      return;
    }

    recGrid.innerHTML = products
      .map((product, index) => createProductCard(product, index))
      .join('');
  }

  // Tab click handler
  document.querySelectorAll('.rec-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.rec-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderRecommendations(tab.dataset.tab);
    });
  });


  // ============================================================
  // COMPARE: Populate dropdowns and handle comparison
  // ============================================================
  function populateCompareDropdowns(products) {
    const optionsHTML = products.map(p => 
      `<option value="${p.id}">${p.name}</option>`
    ).join('');

    compareA.innerHTML = optionsHTML;
    compareB.innerHTML = optionsHTML;

    // Default: select different products
    if (products.length > 1) {
      compareB.selectedIndex = 1;
    }
  }

  compareBtn.addEventListener('click', () => {
    const idA = parseInt(compareA.value);
    const idB = parseInt(compareB.value);

    if (idA === idB) {
      alert('Please select two different products to compare.');
      return;
    }

    const productA = allProducts.find(p => parseInt(p.id) === idA);
    const productB = allProducts.find(p => parseInt(p.id) === idB);

    if (!productA || !productB) return;

    renderComparison(productA, productB);
    compareResult.classList.remove('hidden');
  });

  function renderComparison(a, b) {
    // Helper to determine which value is "better" for a given field
    // Returns 'a', 'b', or 'tie'
    function winner(valA, valB, higherIsBetter = true) {
      const fa = parseFloat(valA);
      const fb = parseFloat(valB);
      if (fa === fb) return 'tie';
      if (higherIsBetter) return fa > fb ? 'a' : 'b';
      return fa < fb ? 'a' : 'b'; // For price, lower is better
    }

    const rows = [
      { label: 'Brand',         valA: a.brand,                  valB: b.brand,                  compare: false },
      { label: 'Category',      valA: a.category,               valB: b.category,               compare: false },
      { label: 'Price',         valA: formatPrice(a.price),     valB: formatPrice(b.price),     win: winner(a.price, b.price, false), compare: true },
      { label: 'Market Avg',    valA: formatPrice(a.market_average_price), valB: formatPrice(b.market_average_price), compare: false },
      { label: 'Rating',        valA: a.rating + ' ★',          valB: b.rating + ' ★',          win: winner(a.rating, b.rating, true), compare: true },
      { label: 'Value Score',   valA: a.value_score,            valB: b.value_score,            win: winner(a.value_score, b.value_score, true), compare: true },
      { label: 'Performance',   valA: a.performance_score,      valB: b.performance_score,      win: winner(a.performance_score, b.performance_score, true), compare: true },
      { label: 'Battery',       valA: a.battery_score,          valB: b.battery_score,          win: winner(a.battery_score, b.battery_score, true), compare: true },
      { label: 'Features',      valA: a.features_score,         valB: b.features_score,         win: winner(a.features_score, b.features_score, true), compare: true },
      { label: 'Price Status',  valA: a.price_badge,            valB: b.price_badge,            compare: false },
      { label: 'Stock',         valA: a.stock + ' units',       valB: b.stock + ' units',       compare: false },
    ];

    compareResult.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th></th>
            <th>${a.name}</th>
            <th>${b.name}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>
              <td>${row.label}</td>
              <td class="${row.compare && row.win === 'a' ? 'compare-win' : ''}">${row.valA}</td>
              <td class="${row.compare && row.win === 'b' ? 'compare-win' : ''}">${row.valB}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }


  // ============================================================
  // ANIMATED COUNTERS: Animate stat numbers on load
  // ============================================================
  function animateCounter(element, target, isDecimal = false) {
    const duration = 1500; // ms
    const start = 0;
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (target - start) * eased;

      element.textContent = isDecimal ? current.toFixed(1) : Math.floor(current);

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }

    requestAnimationFrame(update);
  }

  // Start counter animations after a short delay
  setTimeout(() => {
    document.querySelectorAll('.stat-number').forEach(el => {
      const target = parseFloat(el.dataset.target);
      const isDecimal = el.dataset.decimal === 'true';
      animateCounter(el, target, isDecimal);
    });
  }, 800);


  // ============================================================
  // LOADING SCREEN: Hide after content loads
  // ============================================================
  async function init() {
    // Load products and recommendations in parallel
    await Promise.all([
      loadProducts(),
      loadRecommendations()
    ]);

    // Hide loading screen
    setTimeout(() => {
      loadingScreen.classList.add('hidden');
    }, 1200); // Small delay so loader bar finishes animation
  }


  // ============================================================
  // INTERSECTION OBSERVER: Fade-in sections as user scrolls
  // ============================================================
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.1 });

  // Observe all sections
  document.querySelectorAll('section').forEach(section => {
    section.style.opacity = '0';
    section.style.transform = 'translateY(20px)';
    section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(section);
  });

  // Hero is always visible
  document.getElementById('hero').style.opacity = '1';
  document.getElementById('hero').style.transform = 'none';


  // ─── KICK IT ALL OFF ──────────────────────────────────
  init();

}); // end DOMContentLoaded