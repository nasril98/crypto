// Global variables
let currentOpportunities = [];
let currentFilter = 'ALL';
let selectedCrypto = null;
let currentChart = null;
let currentTimeframe = '60';
let currentChartType = 'advanced';

// Crypto symbols data
const CRYPTO_SYMBOLS = [
    { symbol: 'BTC/USDT', name: 'Bitcoin', base: 'BTC' },
    { symbol: 'ETH/USDT', name: 'Ethereum', base: 'ETH' },
    { symbol: 'BNB/USDT', name: 'Binance Coin', base: 'BNB' },
    { symbol: 'ADA/USDT', name: 'Cardano', base: 'ADA' },
    { symbol: 'DOT/USDT', name: 'Polkadot', base: 'DOT' },
    { symbol: 'LINK/USDT', name: 'Chainlink', base: 'LINK' },
    { symbol: 'LTC/USDT', name: 'Litecoin', base: 'LTC' },
    { symbol: 'PEPE/USDT', name: 'Pepe', base: 'PEPE' },
    { symbol: 'XRP/USDT', name: 'Ripple', base: 'XRP' },
    { symbol: 'SOL/USDT', name: 'Solana', base: 'SOL' },
    { symbol: 'TRX/USDT', name: 'Tron', base: 'TRX' },
    { symbol: 'AVAX/USDT', name: 'Avalanche', base: 'AVAX' },
    { symbol: 'INSP/USDT', name: 'Inspect', base: 'INSP' },
];

// Crypto icons mapping
const CRYPTO_ICONS = {
    'BTC': '₿', 'ETH': 'Ξ', 'BNB': 'B', 'ADA': '₳', 'DOT': '●',
    'LINK': 'L', 'LTC': 'Ł', 'PEPE': '🐸︎', 'XRP': '✕', 'SOL': '◎', 'TRX': 'T'
};

// TradingView symbol mapping
const TRADINGVIEW_SYMBOLS = {
    'BTC/USDT': 'BINANCE:BTCUSDT',
    'ETH/USDT': 'BINANCE:ETHUSDT',
    'BNB/USDT': 'BINANCE:BNBUSDT',
    'ADA/USDT': 'BINANCE:ADAUSDT',
    'DOT/USDT': 'BINANCE:DOTUSDT',
    'LINK/USDT': 'BINANCE:LINKUSDT',
    'LTC/USDT': 'BINANCE:LTCUSDT',
    'PEPE/USDT': 'BINANCE:PEPEUSDT',
    'XRP/USDT': 'BINANCE:XRPUSDT',
    'SOL/USDT': 'BINANCE:SOLUSDT',
    'TRX/USDT': 'BINANCE:TRXUSDT'
};

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Initializing Crypto Opportunities Dashboard...');
    initializeEventListeners();
    checkAPIHealth();
    loadOpportunities();
});

// Set up event listeners
function initializeEventListeners() {
    document.getElementById('refresh-btn').addEventListener('click', loadOpportunities);
    
    document.getElementById('filter-action').addEventListener('change', function() {
        currentFilter = this.value;
        console.log(`Filter changed to: ${currentFilter}`);
        displayOpportunities(currentOpportunities);
        
        // Reset selection when filter changes
        selectedCrypto = null;
        resetCardSelection();
        showAnalysisPlaceholder();
        hideTradingViewSection();
    });

    // TradingView controls
    document.getElementById('timeframe-select').addEventListener('change', function() {
        currentTimeframe = this.value;
        if (selectedCrypto) {
            loadTradingViewChart(selectedCrypto);
        }
    });

    // Chart type controls
    document.querySelectorAll('.chart-type-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const chartType = this.getAttribute('data-type');
            switchChartType(chartType);
        });
    });

    // Add crypto form listener
    document.getElementById('add-crypto-btn').addEventListener('click', addNewCrypto);
    
    // Allow Enter key to submit the form
    document.getElementById('crypto-symbol').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addNewCrypto();
    });
    document.getElementById('crypto-name').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addNewCrypto();
    });
    document.getElementById('crypto-base').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addNewCrypto();
    });

    // Search Indodax listeners
    document.getElementById('search-indodax-btn').addEventListener('click', searchIndodax);
    document.getElementById('close-results-btn').addEventListener('click', closeSearchResults);
    document.getElementById('indodax-search').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') searchIndodax();
    });
}

// Switch between chart types
function switchChartType(chartType) {
    currentChartType = chartType;
    
    console.log(`🔄 Switching to ${chartType} chart type`);
    
    // Update button states
    document.querySelectorAll('.chart-type-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-type="${chartType}"]`).classList.add('active');
    
    // Update container visibility
    updateChartContainers();
    
    // Reload chart with new type
    if (selectedCrypto) {
        loadTradingViewChart(selectedCrypto);
    }
}

// Update chart containers visibility
function updateChartContainers() {
    const chartContainer = document.getElementById('tradingview-chart');
    const widgetContainer = document.getElementById('tradingview-widget');
    
    // Remove active class from both
    chartContainer.classList.remove('active');
    widgetContainer.classList.remove('active');
    
    // Add active class to current type
    if (currentChartType === 'advanced') {
        chartContainer.classList.add('active');
    } else {
        widgetContainer.classList.add('active');
    }
}



// Show TradingView section
function showTradingViewSection() {
    const section = document.getElementById('tradingview-section');
    section.style.display = 'block';
    
    // Ensure correct containers are visible
    updateChartContainers();
    
    // Scroll to TradingView section smoothly
    setTimeout(() => {
        section.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'start' 
        });
    }, 100);
}


// Load TradingView chart
function loadTradingViewChart(symbol) {
    if (!symbol) return;
    
    console.log(`📈 Loading TradingView ${currentChartType} for: ${symbol}`);
    
    const tvSymbol = TRADINGVIEW_SYMBOLS[symbol] || `BINANCE:${symbol.replace('/IDR', 'USDT')}`;
    
    showTradingViewLoading();
    
    // Clean up previous chart
    if (currentChart) {
        try {
            currentChart.remove();
            currentChart = null;
        } catch (e) {
            console.log('Error removing previous chart:', e);
        }
    }
    
    // Clear containers
    const chartContainer = document.getElementById('tradingview-chart');
    const widgetContainer = document.getElementById('tradingview-widget');
    
    if (chartContainer) chartContainer.innerHTML = '';
    if (widgetContainer) widgetContainer.innerHTML = '';
    
    // Load appropriate chart based on type
    if (currentChartType === 'advanced') {
        loadAdvancedChart(tvSymbol, symbol);
    } else {
        loadTechnicalWidget(tvSymbol, symbol);
    }
}

// Show loading state for TradingView
function showTradingViewLoading() {
    const chartContainer = document.getElementById('tradingview-chart');
    const widgetContainer = document.getElementById('tradingview-widget');
    
    const loadingHTML = `
        <div class="tradingview-loading">
            <div class="spinner"></div>
            <p>Memuat ${currentChartType === 'advanced' ? 'Advanced Chart' : 'Technical Analysis'}...</p>
        </div>
    `;
    
    if (currentChartType === 'advanced') {
        chartContainer.innerHTML = loadingHTML;
    } else {
        widgetContainer.innerHTML = loadingHTML;
    }
}


// Load Technical Analysis Widget
function loadTechnicalWidget(tvSymbol, originalSymbol) {
    const container = document.getElementById('tradingview-widget');
    
    if (!window.TradingView) {
        console.error('TradingView library not loaded');
        showTradingViewError('TradingView library gagal dimuat', 'widget');
        return;
    }
    
    // Wait a bit for container to be visible
    setTimeout(() => {
        try {
            currentChart = new TradingView.widget({
                "container_id": "tradingview-widget",
                "width": "100%",
                "height": "500",
                "symbol": tvSymbol,
                "interval": currentTimeframe,
                "timezone": "Asia/Jakarta",
                "theme": "dark",
                "style": "1",
                "locale": "id",
                "toolbar_bg": "#1a202c",
                "enable_publishing": false,
                "allow_symbol_change": true,
                "studies": [
                    "RSI@tv-basicstudies",
                    "MACD@tv-basicstudies",
                    "StochasticRSI@tv-basicstudies",
                    "BB@tv-basicstudies",
                    "Volume@tv-basicstudies"
                ],
                "show_popup_button": true,
                "popup_width": "1000",
                "popup_height": "650",
                "withdateranges": true,
                "hide_side_toolbar": false,
                "save_image": false,
                "studies_overrides": {
                    "rsi.display": "line",
                    "rsi.linecolor": "#ff6b6b"
                }
            });
            
            console.log(`✅ Technical analysis widget loaded for ${tvSymbol}`);
            
        } catch (error) {
            console.error('Error loading TradingView widget:', error);
            showTradingViewError('Gagal memuat widget analisis teknikal', 'widget');
        }
    }, 100);
}

// Show error state for TradingView
function showTradingViewError(message, containerType) {
    const container = containerType === 'chart' 
        ? document.getElementById('tradingview-chart')
        : document.getElementById('tradingview-widget');
    
    if (!container) return;
    
    const errorHTML = `
        <div class="tradingview-error">
            <div class="error-icon">❌</div>
            <h3>Error Loading Chart</h3>
            <p>${message}</p>
            <div style="margin-top: 20px;">
                <button onclick="loadTradingViewChart('${selectedCrypto}')" style="margin-right: 10px;">
                    🔄 Coba Lagi
                </button>
                <button onclick="switchChartType('${currentChartType === 'advanced' ? 'technical' : 'advanced'}')">
                    🔀 Ganti Tipe Chart
                </button>
            </div>
        </div>
    `;
    
    container.innerHTML = errorHTML;
}


// Load Advanced Chart
function loadAdvancedChart(tvSymbol, originalSymbol) {
    const container = document.getElementById('tradingview-chart');
    
    if (!window.TradingView) {
        console.error('TradingView library not loaded');
        showTradingViewError('TradingView library gagal dimuat', 'chart');
        return;
    }
    
    // Wait a bit for container to be visible
    setTimeout(() => {
        try {
            currentChart = new TradingView.widget({
                container_id: "tradingview-chart",
                autosize: true,
                symbol: tvSymbol,
                interval: currentTimeframe,
                timezone: "Asia/Jakarta",
                theme: "dark",
                style: "1",
                currency: "currency.IDR",
                locale: "en",
                toolbar_bg: "#1a202c",
                enable_publishing: false,
                allow_symbol_change: true,
                studies: [
                    "RSI@tv-basicstudies",
                    "MACD@tv-basicstudies",
                    "BB@tv-basicstudies",
                    "Volume@tv-basicstudies"
                ],
                show_popup_button: true,
                popup_width: "1000",
                popup_height: "650",
                disabled_features: [
                    "use_localstorage_for_settings",
                    "header_widget_dom_node"
                ],
                enabled_features: [
                    "study_templates",
                    "seconds_resolution"
                ],
                overrides: {
                    "paneProperties.background": "#1a202c",
                    "paneProperties.vertGridProperties.color": "#2d3748",
                    "paneProperties.horzGridProperties.color": "#2d3748",
                    "symbolWatermarkProperties.transparency": 90,
                    "scalesProperties.textColor": "#a0aec0",
                    "scalesProperties.lineColor": "#4a5568"
                },
                studies_overrides: {
                    "rsi.display": "line",
                    "rsi.linecolor": "#ff6b6b",
                    "rsi.levels.0.color": "#fc8181",
                    "rsi.levels.0.value": 70,
                    "rsi.levels.1.color": "#68d391",
                    "rsi.levels.1.value": 30,
                    "macd.display": "line",
                    "macd.histogram.0.color": "#68d391",
                    "macd.histogram.1.color": "#fc8181",
                    "bollinger bands.median.color": "#a0aec0",
                    "bollinger bands.upper.color": "#fc8181",
                    "bollinger bands.lower.color": "#68d391"
                }
            });
            
            console.log(`✅ Advanced chart loaded for ${tvSymbol}`);
            
        } catch (error) {
            console.error('Error loading TradingView chart:', error);
            showTradingViewError('Gagal memuat chart TradingView', 'chart');
        }
    }, 100);
}


// Hide TradingView section
function hideTradingViewSection() {
    const section = document.getElementById('tradingview-section');
    section.style.display = 'none';
    
    // Remove existing charts
    const chartContainer = document.getElementById('tradingview-chart');
    const widgetContainer = document.getElementById('tradingview-widget');
    
    if (chartContainer) chartContainer.innerHTML = '';
    if (widgetContainer) widgetContainer.innerHTML = '';
    
    currentChart = null;
}


// Check API health
async function checkAPIHealth() {
    try {
        const response = await fetch('/api/health');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        updateAPIStatus(true);
        updateStatus('API terhubung dengan baik');
        console.log('✅ API Health:', data);
        
    } catch (error) {
        console.error('❌ API Health check failed:', error);
        updateAPIStatus(false);
        updateStatus('Tidak dapat terhubung ke server - menggunakan data simulasi');
        
        // Load fallback data immediately if API is down
        await loadFallbackOpportunities();
    }
}

// Load trading opportunities dengan error handling yang lebih robust
async function loadOpportunities() {
    try {
        showLoading(true);
        updateStatus('Analisys trading opportunities...');
        
        console.log('📊 Loading trading opportunities...');
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        let response;
        try {
            response = await fetch('/api/opportunities', {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
        } catch (fetchError) {
            clearTimeout(timeoutId);
            throw new Error(`Network error: ${fetchError.message}`);
        }
        
        if (!response.ok) {
            let errorMessage = `HTTP error! status: ${response.status}`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorData.message || errorMessage;
            } catch (e) {
                errorMessage = response.statusText || errorMessage;
            }
            throw new Error(errorMessage);
        }
        
        const data = await response.json();
        console.log('✅ Opportunities data received:', data);
        
        // Validasi struktur data dengan lebih hati-hati
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid response format from server');
        }
        
        if (!Array.isArray(data.opportunities)) {
            throw new Error('Invalid opportunities data structure');
        }
        
        currentOpportunities = data.opportunities || [];
        
        // Update UI
        if (data.lastUpdated) {
            updateLastUpdated(data.lastUpdated);
        }
        
        displayOpportunities(currentOpportunities);
        updateSummary(data.opportunities);
        
        showLoading(false);
        
        // Handle message dengan pengecekan yang aman
        const message = data.message || '';
        const isUsingSimulatedData = message.includes('fallback') || 
                                   message.includes('simulated') || 
                                   message.includes('dummy') ||
                                   data.opportunities.some(opp => opp.isDummy);
        
        if (isUsingSimulatedData) {
            updateStatus(`Menggunakan data simulasi - ${currentOpportunities.length} peluang ditemukan`);
            showNotification('Menggunakan data simulasi karena koneksi terbatas', 'warning');
        } else {
            updateStatus(`✅ ${currentOpportunities.length} peluang trading ditemukan`);
        }
        
    } catch (error) {
        console.error('❌ Error loading opportunities:', error);
        showLoading(false);
        
        let userMessage = 'Gagal memuat peluang trading';
        if (error.name === 'AbortError') {
            userMessage = 'Request timeout - server tidak merespons dalam 15 detik';
            updateStatus('Timeout - menggunakan data simulasi');
        } else {
            userMessage += ': ' + error.message;
            updateStatus('Error - menggunakan data simulasi');
        }
        
        showError(userMessage);
        
        // Fallback ke data dummy
        await loadFallbackOpportunities();
    }
}

// Fallback ke data dummy
async function loadFallbackOpportunities() {
    console.log('🔄 Loading fallback opportunities...');
    try {
        const dummyOpportunities = generateDummyOpportunities();
        currentOpportunities = dummyOpportunities;
        displayOpportunities(dummyOpportunities);
        updateSummary(dummyOpportunities);
        updateLastUpdated(new Date().toISOString());
        showNotification('Berhasil memuat data simulasi', 'info');
    } catch (fallbackError) {
        console.error('Error loading fallback data:', fallbackError);
        showError('Gagal memuat data simulasi');
    }
}

// Generate dummy opportunities
function generateDummyOpportunities() {
    return CRYPTO_SYMBOLS.map(crypto => {
        const actions = ['STRONG_BUY', 'BUY', 'HOLD', 'SELL', 'STRONG_SELL'];
        const weights = [0.15, 0.25, 0.3, 0.2, 0.1];
        const randomAction = getWeightedRandom(actions, weights);
        
        const basePrices = {
            'BTC/USDT': 45000 + Math.random() * 10000,
            'ETH/USDT': 2500 + Math.random() * 1000,
            'BNB/USDT': 500 + Math.random() * 200,
            'ADA/USDT': 0.4 + Math.random() * 0.2,
            'DOT/USDT': 6 + Math.random() * 2,
            'LINK/USDT': 12 + Math.random() * 6,
            'LTC/USDT': 60 + Math.random() * 20,
            'PEPE/USDT': 0.01 + Math.random() * 0.05,
            'XRP/USDT': 0.5 + Math.random() * 0.2,
            'SOL/USDT': 80 + Math.random() * 40
        };
        
        const currentPrice = basePrices[crypto.symbol] || 100 + Math.random() * 900;
        const priceChange24h = (Math.random() - 0.5) * 15;
        const opportunityScore = (Math.random() - 0.5) * 20;
        const category = mapScoreToCategory(opportunityScore);
        
        return {
            symbol: crypto.symbol,
            name: crypto.name,
            base: crypto.base,
            currentPrice: currentPrice,
            priceChange24h: priceChange24h,
            signals: {
                rsi: { type: 'BUY', strength: 2, message: 'RSI menunjukkan kondisi oversold' },
                macd: { type: 'BUY', strength: 2, message: 'MACD menunjukkan momentum positif' },
                bollinger: { type: 'BUY', strength: 1, message: 'Harga mendekati lower band' },
                trend: { type: 'BULLISH', strength: 2, message: 'Trend naik terdeteksi' }
            },
            opportunityScore: opportunityScore,
            opportunityCategory: category.category,
            opportunityCategoryLabel: category.label,
            recommendation: {
                action: randomAction,
                confidence: 'MEDIUM',
                message: 'Analisis berdasarkan data simulasi'
            },
            confidence: 60 + Math.random() * 40,
            timestamp: new Date().toISOString(),
            isDummy: true
        };
    });
}

function mapScoreToCategory(score) {
    if (score >= 7) return { category: 1, label: 'Very Strong Buy' };
    if (score >= 3) return { category: 2, label: 'Strong Buy' };
    if (score >= 1) return { category: 3, label: 'Buy' };
    if (score > -1 && score < 1) return { category: 4, label: 'Hold' };
    if (score <= -1 && score > -4) return { category: 5, label: 'Sell' };
    if (score <= -4 && score > -7) return { category: 6, label: 'Strong Sell' };
    return { category: 7, label: 'Very Strong Sell' };
}

// Helper function for weighted random
function getWeightedRandom(items, weights) {
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let random = Math.random() * totalWeight;
    
    for (let i = 0; i < items.length; i++) {
        random -= weights[i];
        if (random <= 0) {
            return items[i];
        }
    }
    return items[items.length - 1];
}

// Display opportunities in grid
function displayOpportunities(opportunities) {
    const grid = document.getElementById('opportunities-grid');
    
    if (!opportunities || opportunities.length === 0) {
        grid.innerHTML = `
            <div class="no-opportunities">
                <div style="text-align: center; padding: 40px;">
                    <div style="font-size: 3rem; margin-bottom: 20px;">🔍</div>
                    <h3 style="color: var(--text-secondary); margin-bottom: 10px;">Tidak ada peluang trading</h3>
                    <p style="color: var(--text-muted);">Coba refresh atau ubah filter untuk melihat lebih banyak peluang</p>
                </div>
            </div>
        `;
        return;
    }
    
    // Filter opportunities berdasarkan selection
    let filteredOpportunities = opportunities;
    if (currentFilter !== 'ALL') {
        filteredOpportunities = opportunities.filter(opp => 
            opp.recommendation && opp.recommendation.action === currentFilter
        );
    }
    
    // Sort by opportunity score (highest first)
    filteredOpportunities.sort((a, b) => (b.opportunityScore || 0) - (a.opportunityScore || 0));
    
    grid.innerHTML = filteredOpportunities.map(opportunity => 
        createOpportunityCard(opportunity)
    ).join('');
    
    // Add click listeners
    addCardEventListeners();
}

// Create opportunity card HTML
function createOpportunityCard(opportunity) {
    // Default values untuk menghindari undefined
    const score = opportunity.opportunityScore || 0;
    const recommendation = opportunity.recommendation || { action: 'HOLD', confidence: 'LOW', message: 'No data' };
    const priceChange = opportunity.priceChange24h || 0;
    const cryptoIcon = CRYPTO_ICONS[opportunity.base] || opportunity.base?.charAt(0) || '?';
    const confidence = opportunity.confidence || 50;
    
    const cardClass = getCardClass(recommendation.action);
    const badgeClass = getBadgeClass(recommendation.action);
    const categoryLabel = opportunity.opportunityCategoryLabel || getCategoryText(opportunity.opportunityCategory);
    const categoryClass = getCategoryBadgeClass(opportunity.opportunityCategory);
    const scoreFillClass = score >= 0 ? 'buy' : 'sell';
    const scoreWidth = Math.min(100, Math.abs(score) * 10);
    const scoreDescription = getScoreDescription(score);
    
    const isSelected = selectedCrypto === opportunity.symbol ? 'selected' : '';
    
    return `
        <div class="opportunity-card ${cardClass} ${isSelected}" data-symbol="${opportunity.symbol}" role="button" tabindex="0" aria-label="${opportunity.name || opportunity.symbol} - ${categoryLabel}">
            <div class="card-header">
                <div class="crypto-info">
                    <div class="crypto-icon">${cryptoIcon}</div>
                    <div class="crypto-details">
                        <div class="crypto-symbol">${opportunity.base || 'N/A'}</div>
                        <div class="crypto-name">${opportunity.name || 'Unknown'}</div>
                    </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                    <div class="recommendation-badge ${badgeClass}">
                        ${getRecommendationText(recommendation.action)}
                    </div>
                    <div class="category-badge ${categoryClass}" title="Category: ${categoryLabel}">
                        ${categoryLabel}
                    </div>
                </div>
            </div>
            
            <div class="price-info">
                <div class="current-price">
                    Rp. ${formatPrice(opportunity.currentPrice || 0)}
                </div>
                <div class="price-change ${priceChange >= 0 ? 'positive' : 'negative'}">
                    ${priceChange >= 0 ? '↗' : '↘'} ${Math.abs(priceChange).toFixed(2)}% (24h)
                </div>
            </div>
            
            <div class="opportunity-score">
                <div class="score-header">
                    <span class="score-label">Opportunity Score</span>
                    <span class="score-value">${score.toFixed(1)}</span>
                </div>
                <div class="score-bar">
                    <div class="score-fill ${scoreFillClass}" style="width: ${scoreWidth}%"></div>
                </div>
                <div class="score-description">${scoreDescription}</div>
            </div>
            
            <div class="signals-grid">
                ${Object.entries(opportunity.signals || {}).map(([key, signal]) => `
                    <div class="signal-item">
                        <div class="signal-type ${signal.type ? signal.type.toLowerCase() : 'neutral'}">
                            ${key.toUpperCase()}
                        </div>
                        <div class="signal-strength">
                            ${Array.from({length: 3}, (_, i) => 
                                `<div class="strength-dot ${i < (signal.strength || 0) ? 'active' : ''} ${signal.type === 'SELL' || signal.type === 'BEARISH' ? 'sell' : ''}"></div>`
                            ).join('')}
                        </div>
                        <div class="signal-message">${signal.message || 'No signal data'}</div>
                    </div>
                `).join('')}
            </div>
            
            <div class="confidence">
                <div class="confidence-level ${getConfidenceLevel(confidence)}">
                    Confidence: ${confidence.toFixed(0)}%
                </div>
                <div class="confidence-message">${recommendation.message || 'Analysis completed'}</div>
            </div>
            
            <div class="card-actions">
                <button type="button" class="btn-delete" onclick="deleteCrypto('${opportunity.symbol}', event)" title="Delete this cryptocurrency" aria-label="Delete ${opportunity.symbol}">
                    🗑️ Delete
                </button>
            </div>
        </div>
    `;
}

// Add event listeners to cards
function addCardEventListeners() {
    const grid = document.getElementById('opportunities-grid');
    if (!grid) return;

    // Remove previous delegated handler if any
    try {
        if (grid._opportunityClickHandler) grid.removeEventListener('click', grid._opportunityClickHandler);
    } catch (e) { /* ignore */ }

    const handler = function(e) {
        // If delete button was clicked, let its onclick handler run and don't toggle selection
        if (e.target.closest('.btn-delete')) return;

        const card = e.target.closest('.opportunity-card');
        if (!card) return;

        const symbol = card.getAttribute('data-symbol');
        if (!symbol) return;

        selectedCrypto = symbol;
        resetCardSelection();
        card.classList.add('selected');
        card.style.borderColor = '#667eea';
        card.style.boxShadow = '0 8px 32px rgba(102, 126, 234, 0.4)';

        loadDetailedAnalysis(symbol);
    };

    grid._opportunityClickHandler = handler;
    grid.addEventListener('click', handler);
    // Keyboard support: activate focused card with Enter or Space
    try {
        if (grid._opportunityKeyHandler) grid.removeEventListener('keydown', grid._opportunityKeyHandler);
    } catch (e) {}

    const keyHandler = function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
            const card = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('opportunity-card') ? document.activeElement : e.target.closest('.opportunity-card');
            if (!card) return;
            // Prevent scrolling on Space
            if (e.key === ' ') e.preventDefault();
            const symbol = card.getAttribute('data-symbol');
            if (!symbol) return;
            selectedCrypto = symbol;
            resetCardSelection();
            card.classList.add('selected');
            card.style.borderColor = '#667eea';
            card.style.boxShadow = '0 8px 32px rgba(102, 126, 234, 0.4)';
            loadDetailedAnalysis(symbol);
        }
    };

    grid._opportunityKeyHandler = keyHandler;
    grid.addEventListener('keydown', keyHandler);
}

// Reset semua card selection
function resetCardSelection() {
    document.querySelectorAll('.opportunity-card').forEach(card => {
        card.classList.remove('selected');
        card.style.borderColor = '';
        card.style.boxShadow = '';
    });
}

// Load detailed analysis for a cryptocurrency
async function loadDetailedAnalysis(symbol) {
    try {
        showAnalysisLoading();
        updateStatus(`Memuat analisis detail untuk ${symbol}...`);
        
        console.log(`📈 Loading detailed analysis for: ${symbol}`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        
        let response;
        try {
            response = await fetch(`/api/crypto/${encodeURIComponent(symbol)}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
        } catch (fetchError) {
            clearTimeout(timeoutId);
            throw new Error(`Network error: ${fetchError.message}`);
        }
        
        if (!response.ok) {
            let errorMessage = `HTTP error! status: ${response.status}`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorData.message || errorMessage;
            } catch (e) {
                errorMessage = response.statusText || errorMessage;
            }
            throw new Error(errorMessage);
        }
        
        const data = await response.json();
        console.log('Detailed analysis response:', data);
        
        if (data && data.success) {
            displayDetailedAnalysis(data);
            
            // Load TradingView chart setelah analisis detail berhasil dimuat
            setTimeout(() => {
                loadTradingViewChart(symbol);
                showTradingViewSection();
            }, 500);
            
            updateStatus(`Analisis detail untuk ${data.crypto?.name || symbol} dimuat`);
        } else {
            throw new Error(data?.error || 'Failed to load detailed analysis');
        }
        
    } catch (error) {
        console.error('❌ Error loading detailed analysis:', error);
        
        if (error.name === 'AbortError') {
            showError('Timeout loading detailed analysis');
        } else {
            showError('Gagal memuat analisis detail: ' + error.message);
        }
        
        updateStatus('Error memuat analisis detail');
        
        // Fallback ke analisis dummy
        await loadFallbackAnalysis(symbol);
        
        // Tetap coba load TradingView meski dengan data dummy
        setTimeout(() => {
            loadTradingViewChart(symbol);
            showTradingViewSection();
        }, 500);
    }
}


// Fallback analysis
async function loadFallbackAnalysis(symbol) {
    const crypto = CRYPTO_SYMBOLS.find(c => c.symbol === symbol) || 
                  { symbol: symbol, name: symbol.split('/')[0], base: symbol.split('/')[0] };
    
    const basePrices = {
        'BTC/USDT': 45000, 'ETH/USDT': 2500, 'BNB/USDT': 500,
        'ADA/USDT': 0.4, 'DOT/USDT': 6, 'LINK/USDT': 12,
        'LTC/USDT': 60, 'PEPE/USDT': 0.01, 'XRP/USDT': 0.5, 'SOL/USDT': 80
    };
    
    const currentPrice = basePrices[symbol] || 100;
    const priceChange = (Math.random() - 0.5) * 10;
    
    const fallbackData = {
        success: true,
        crypto: crypto,
        analysis: {
            currentPrice: currentPrice,
            priceChange24h: priceChange,
            signals: {
                rsi: { type: 'BUY', strength: 2, message: 'RSI menunjukkan kondisi oversold' },
                macd: { type: 'BUY', strength: 2, message: 'MACD menunjukkan momentum positif' },
                bollinger: { type: 'BUY', strength: 1, message: 'Harga mendekati lower band' },
                trend: { type: 'BULLISH', strength: 2, message: 'Trend naik terdeteksi' }
            },
            opportunityScore: 5 + (Math.random() - 0.5) * 10,
            opportunityCategory: mapScoreToCategory(5 + (Math.random() - 0.5) * 10).category,
            opportunityCategoryLabel: mapScoreToCategory(5 + (Math.random() - 0.5) * 10).label,
            recommendation: {
                action: 'BUY',
                confidence: 'MEDIUM',
                message: 'Analisis berdasarkan data simulasi'
            },
            confidence: 70 + Math.random() * 30
        },
        technicalIndicators: {
            rsi: 30 + Math.random() * 40,
            macd: { 
                line: (Math.random() - 0.5) * 2,
                signal: (Math.random() - 0.5) * 2,
                histogram: (Math.random() - 0.5) * 1
            },
            bollinger: { 
                upper: currentPrice * 1.02,
                middle: currentPrice,
                lower: currentPrice * 0.98
            },
            sma: currentPrice,
            ema: currentPrice
        }
    };
    
    displayDetailedAnalysis(fallbackData);
}

// Show loading state for analysis
function showAnalysisLoading() {
    const analysisContent = document.getElementById('analysis-content');
    analysisContent.innerHTML = `
        <div style="text-align: center; padding: 60px 40px;">
            <div class="spinner" style="margin: 0 auto 20px;"></div>
            <p style="color: var(--text-secondary);">Memuat analisis detail...</p>
        </div>
    `;
}

// Show placeholder for analysis
function showAnalysisPlaceholder() {
    const analysisContent = document.getElementById('analysis-content');
    analysisContent.innerHTML = `
        <div class="placeholder">
            <div style="font-size: 4rem; margin-bottom: 20px;">🔍</div>
            <h3 style="color: var(--text-secondary); margin-bottom: 10px;">Pilih Cryptocurrency</h3>
            <p style="color: var(--text-muted);">Klik pada kartu di atas untuk melihat analisis detail</p>
        </div>
    `;
    
    // Hide TradingView section ketika tidak ada coin yang dipilih
    hideTradingViewSection();
}

// Display detailed analysis
function displayDetailedAnalysis(data) {
    try {
        const analysisContent = document.getElementById('analysis-content');
        
        if (!data || !data.crypto || !data.analysis) {
            throw new Error('Invalid analysis data structure');
        }

        const { crypto, analysis, technicalIndicators } = data;
        const cryptoIcon = CRYPTO_ICONS[crypto.base] || crypto.base?.charAt(0) || '?';

        // Normalize technicals: server returns either `technicals` or `technicalIndicators` (fallbacks)
        const technicalsData = data.technicals || technicalIndicators || {};
        const ichimoku = technicalsData.ichimoku || null;

        // Helper to safely read latest Ichimoku values
        const lastVal = (arr) => Array.isArray(arr) && arr.length ? arr[arr.length - 1] : null;
        const toStr = (v) => (v === null || v === undefined) ? '-' : Number(v).toFixed(4);

        const ichiTenkan = ichimoku ? toStr(lastVal(ichimoku.tenkan)) : '-';
        const ichiKijun = ichimoku ? toStr(lastVal(ichimoku.kijun)) : '-';
        const ichiSenkouA = ichimoku ? toStr(lastVal(ichimoku.senkouA)) : '-';
        const ichiSenkouB = ichimoku ? toStr(lastVal(ichimoku.senkouB)) : '-';
        const ichiChikou = ichimoku ? toStr(lastVal(ichimoku.chikou)) : '-';

        // Determine basic cloud relationship for display and choose icon/class
        let cloudRelationText = 'N/A';
        let cloudRelationClass = 'neutral';
        let cloudRelationIcon = '☁️⚪';
        try {
            if (ichimoku && ichimoku.senkouA && ichimoku.senkouB) {
                const top = Math.max(lastVal(ichimoku.senkouA), lastVal(ichimoku.senkouB));
                const bottom = Math.min(lastVal(ichimoku.senkouA), lastVal(ichimoku.senkouB));
                const price = analysis.currentPrice || null;
                if (price != null) {
                    if (price > top) {
                        cloudRelationText = 'Above Cloud (Bullish)';
                        cloudRelationClass = 'bullish';
                        cloudRelationIcon = '☁️⬆️';
                    } else if (price < bottom) {
                        cloudRelationText = 'Below Cloud (Bearish)';
                        cloudRelationClass = 'bearish';
                        cloudRelationIcon = '☁️⬇️';
                    } else {
                        cloudRelationText = 'Inside Cloud (Neutral)';
                        cloudRelationClass = 'neutral';
                        cloudRelationIcon = '☁️➖';
                    }
                }
            }
        } catch (e) {
            cloudRelationText = 'N/A';
            cloudRelationClass = 'neutral';
            cloudRelationIcon = '☁️⚪';
        }
        
        analysisContent.innerHTML = `
            <div class="detailed-crypto-header">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div class="crypto-icon">${cryptoIcon}</div>
                    <div>
                        <h3>${crypto.name || 'Unknown'} (${crypto.base || 'N/A'})</h3>
                        <div style="color: var(--text-secondary); font-size: 0.9rem;">${crypto.symbol || 'N/A'}</div>
                    </div>
                </div>
                <div class="current-price">$${formatPrice(analysis.currentPrice || 0)}</div>
            </div>
            
            <div class="analysis-grid">
                <div class="analysis-section">
                    <h4>📈 Rekomendasi Trading</h4>
                    <div class="recommendation-detail ${analysis.recommendation?.action?.toLowerCase() || 'hold'}">
                        <div class="action">${getRecommendationText(analysis.recommendation?.action || 'HOLD')}</div>
                        <div class="confidence">Confidence: ${(analysis.confidence || 50).toFixed(0)}%</div>
                        <div class="message">${analysis.recommendation?.message || 'No recommendation available'}</div>
                    </div>
                </div>
                
                <div class="analysis-section">
                    <h4>🔍 Sinyal Teknikal</h4>
                    <div class="signals-detail">
                        ${Object.entries(analysis.signals || {}).map(([key, signal]) => `
                            <div class="signal-detail">
                                <div class="signal-name">${key.toUpperCase()}</div>
                                <div class="signal-value ${signal.type ? signal.type.toLowerCase() : 'neutral'}">
                                    ${signal.type || 'NEUTRAL'} (Strength: ${signal.strength || 0}/3)
                                </div>
                                <div class="signal-desc">${signal.message || 'No signal data'}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="analysis-section">
                    <h4>📊 Opportunity Analysis</h4>
                    <div class="score-detail">
                        <div class="score-value" style="color: ${(analysis.opportunityScore || 0) >= 0 ? '#68d391' : '#fc8181'}">
                            ${(analysis.opportunityScore || 0).toFixed(1)}
                        </div>
                        <div class="category-label" style="margin-top:8px; font-weight:600;">${getCategoryText(analysis.opportunityCategory)}</div>
                        <div class="score-explanation">
                            ${getScoreDescription(analysis.opportunityScore || 0)}
                        </div>
                        <div style="margin-top: 16px; font-size: 0.9rem; color: var(--text-secondary);">
                            ${getOpportunityInsight(analysis.opportunityScore || 0)}
                        </div>
                    </div>
                </div>

                <div class="analysis-section">
                    <h4>📈 Indikator Teknikal</h4>
                    <div class="technical-indicators">
                        <div class="indicator-row">
                            <span class="indicator-label">RSI (14):</span>
                            <span class="indicator-value ${(technicalIndicators?.rsi || 50) < 30 ? 'buy' : (technicalIndicators?.rsi || 50) > 70 ? 'sell' : 'neutral'}">
                                ${(technicalIndicators?.rsi || 50).toFixed(2)}
                            </span>
                        </div>
                        <div class="indicator-row">
                            <span class="indicator-label">MACD Line:</span>
                            <span class="indicator-value ${(technicalIndicators?.macd?.line || 0) > 0 ? 'buy' : 'sell'}">
                                ${(technicalIndicators?.macd?.line || 0).toFixed(4)}
                            </span>
                        </div>
                        <div class="indicator-row">
                            <span class="indicator-label">MACD Signal:</span>
                            <span class="indicator-value">${(technicalIndicators?.macd?.signal || 0).toFixed(4)}</span>
                        </div>
                        <div class="indicator-row">
                            <span class="indicator-label">Price Change (24h):</span>
                            <span class="indicator-value ${(analysis.priceChange24h || 0) >= 0 ? 'positive' : 'negative'}">
                                ${(analysis.priceChange24h || 0).toFixed(2)}%
                            </span>
                        </div>

                        <div class="indicator-row">
                            <span class="indicator-label">Ichimoku Cloud:</span>
                            <div style="text-align:right;">
                                <div class="indicator-value ichimoku-values" style="font-weight:700;">
                                    Tenkan: ${ichiTenkan} &nbsp;|&nbsp; Kijun: ${ichiKijun}
                                </div>
                                <div class="indicator-value ichimoku-values" style="font-size:0.9rem; color:var(--text-secondary); margin-top:6px;">
                                    Senkou A: ${ichiSenkouA} &nbsp;|&nbsp; Senkou B: ${ichiSenkouB} &nbsp;|&nbsp; Chikou: ${ichiChikou}
                                </div>
                                <div style="margin-top:6px; font-size:0.85rem;">
                                    <span class="ichimoku-badge ${cloudRelationClass}">${cloudRelationIcon} ${cloudRelationText}</span>
                                </div>
                                <div style="margin-top:6px; font-size:0.85rem; color:var(--text-secondary);">${(analysis.signals && analysis.signals.ichimoku) ? (analysis.signals.ichimoku.message || '') : ''}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Error displaying detailed analysis:', error);
        showError('Error menampilkan analisis detail: ' + error.message);
        showAnalysisPlaceholder();
    }
}


// Helper functions
function getCardClass(action) {
    const classes = {
        'STRONG_BUY': 'strong-buy',
        'BUY': 'buy',
        'HOLD': 'hold',
        'SELL': 'sell',
        'STRONG_SELL': 'strong-sell'
    };
    return classes[action] || 'hold';
}

function getBadgeClass(action) {
    const classes = {
        'STRONG_BUY': 'badge-strong-buy',
        'BUY': 'badge-buy',
        'HOLD': 'badge-hold',
        'SELL': 'badge-sell',
        'STRONG_SELL': 'badge-strong-sell'
    };
    return classes[action] || 'badge-hold';
}

function getRecommendationText(action) {
    const texts = {
        'STRONG_BUY': 'STRONG BUY 🚀',
        'BUY': 'BUY 📈',
        'HOLD': 'HOLD ⏸️',
        'SELL': 'SELL 📉',
        'STRONG_SELL': 'STRONG SELL 🚨'
    };
    return texts[action] || 'HOLD ⏸️';
}

function getCategoryText(categoryNumber) {
    const map = {
        1: 'Very Strong Buy',
        2: 'Strong Buy',
        3: 'Buy',
        4: 'Hold',
        5: 'Sell',
        6: 'Strong Sell',
        7: 'Very Strong Sell'
    };
    return map[categoryNumber] || 'N/A';
}

function getCategoryBadgeClass(categoryNumber) {
    if (!categoryNumber) return 'badge-hold';
    if (categoryNumber <= 3) return 'badge-strong-buy';
    if (categoryNumber === 4) return 'badge-hold';
    return 'badge-strong-sell';
}

function getConfidenceLevel(confidence) {
    if (confidence >= 80) return 'high';
    if (confidence >= 60) return 'medium';
    return 'low';
}

function getScoreDescription(score) {
    if (score >= 8) return 'Exceptional Buying Opportunity';
    if (score >= 6) return 'Strong Buy Signal';
    if (score >= 4) return 'Good Buy Opportunity';
    if (score >= 2) return 'Mild Buy Signal';
    if (score >= -2) return 'Neutral / No Clear Signal';
    if (score >= -4) return 'Mild Sell Signal';
    if (score >= -6) return 'Good Sell Opportunity';
    return 'Strong Sell Signal';
}

function getOpportunityInsight(score) {
    if (score >= 8) return '🔴 Exceptional buying opportunity with multiple strong signals';
    if (score >= 6) return '🟢 Strong buy signals across multiple indicators';
    if (score >= 4) return '🟡 Good buying opportunity identified';
    if (score >= 2) return '⚪ Mild bullish signals detected';
    if (score >= -2) return '⚪ Neutral market conditions';
    if (score >= -4) return '🟠 Mild bearish signals detected';
    if (score >= -6) return '🟡 Consider taking profits or reducing exposure';
    return '🔴 Strong sell signals across multiple indicators';
}

function formatPrice(price) {
    if (price >= 1000) {
        return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else if (price >= 1) {
        return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    } else {
        return price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });
    }
}

// Utility functions
function showLoading(show) {
    const loadingIndicator = document.getElementById('loading-indicator');
    const refreshBtn = document.getElementById('refresh-btn');
    
    if (show) {
        loadingIndicator.classList.add('active');
        refreshBtn.disabled = true;
        refreshBtn.innerHTML = '<span class="btn-icon">⏳</span> Analyzing...';
    } else {
        loadingIndicator.classList.remove('active');
        refreshBtn.disabled = false;
        refreshBtn.innerHTML = '<span class="btn-icon">🔄</span> Refresh Opportunities';
    }
}

function updateStatus(message) {
    const statusElement = document.getElementById('status-message');
    if (statusElement) {
        statusElement.textContent = message;
    }
}

function updateAPIStatus(connected) {
    const statusElement = document.getElementById('api-status');
    if (statusElement) {
        if (connected) {
            statusElement.textContent = '● API Terhubung';
            statusElement.className = 'status-connected';
        } else {
            statusElement.textContent = '● API Terputus';
            statusElement.className = 'status-disconnected';
        }
    }
}

function updateLastUpdated(timestamp) {
    const element = document.getElementById('last-updated');
    if (element && timestamp) {
        const date = new Date(timestamp);
        element.textContent = `Last Updated: ${date.toLocaleTimeString('id-ID')}`;
    } else if (element) {
        element.textContent = 'Last Updated: -';
    }
}

function updateSummary(opportunities) {
    if (!opportunities || !Array.isArray(opportunities)) return;
    
    const strongBuys = opportunities.filter(opp => opp.recommendation?.action === 'STRONG_BUY');
    const strongSells = opportunities.filter(opp => opp.recommendation?.action === 'STRONG_SELL');
    
    const bestBuy = strongBuys.length > 0 ? 
        strongBuys.sort((a, b) => (b.opportunityScore || 0) - (a.opportunityScore || 0))[0] :
        opportunities.filter(opp => (opp.opportunityScore || 0) > 0)
                    .sort((a, b) => (b.opportunityScore || 0) - (a.opportunityScore || 0))[0];
    
    const bestSell = strongSells.length > 0 ? 
        strongSells.sort((a, b) => (a.opportunityScore || 0) - (b.opportunityScore || 0))[0] :
        opportunities.filter(opp => (opp.opportunityScore || 0) < 0)
                    .sort((a, b) => (a.opportunityScore || 0) - (b.opportunityScore || 0))[0];

    // Update best buy
    const bestBuyContent = document.getElementById('best-buy-content');
    if (bestBuy) {
        bestBuyContent.innerHTML = `
            <div class="best-opportunity">
                <div class="crypto">${bestBuy.name || 'Unknown'} (${bestBuy.base || 'N/A'})</div>
                <div class="score">Score: ${(bestBuy.opportunityScore || 0).toFixed(1)}</div>
                <div class="price">$${formatPrice(bestBuy.currentPrice || 0)}</div>
                <div class="confidence">Confidence: ${(bestBuy.confidence || 50).toFixed(0)}%</div>
            </div>
        `;
    } else {
        bestBuyContent.innerHTML = '<div class="best-opportunity"><p>😴 Tidak ada peluang buy yang kuat</p></div>';
    }
    
    // Update best sell
    const bestSellContent = document.getElementById('best-sell-content');
    if (bestSell) {
        bestSellContent.innerHTML = `
            <div class="best-opportunity">
                <div class="crypto">${bestSell.name || 'Unknown'} (${bestSell.base || 'N/A'})</div>
                <div class="score">Score: ${(bestSell.opportunityScore || 0).toFixed(1)}</div>
                <div class="price">$${formatPrice(bestSell.currentPrice || 0)}</div>
                <div class="confidence">Confidence: ${(bestSell.confidence || 50).toFixed(0)}%</div>
            </div>
        `;
    } else {
        bestSellContent.innerHTML = '<div class="best-opportunity"><p>😴 Tidak ada peluang sell yang kuat</p></div>';
    }
    
    // Update market overview
    const marketOverview = document.getElementById('market-overview');
    const buyCount = opportunities.filter(opp => (opp.opportunityScore || 0) > 3).length;
    const sellCount = opportunities.filter(opp => (opp.opportunityScore || 0) < -3).length;
    const neutralCount = opportunities.length - buyCount - sellCount;
    
    marketOverview.innerHTML = `
        <div class="market-stats">
            <div class="stat">🚀 Strong Buy: ${buyCount}</div>
            <div class="stat">📉 Strong Sell: ${sellCount}</div>
            <div class="stat">⏸️ Neutral: ${neutralCount}</div>
            <div class="stat">📊 Total: ${opportunities.length}</div>
        </div>
    `;
}

function showError(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--danger-gradient);
        color: white;
        padding: 16px 20px;
        border-radius: 8px;
        box-shadow: var(--shadow);
        z-index: 1000;
        max-width: 400px;
        border-left: 4px solid #e53e3e;
        font-weight: 500;
    `;
    
    notification.innerHTML = `
        <strong>❌ Error:</strong> ${message}
        <button onclick="this.parentElement.remove()" style="
            background: none;
            border: none;
            color: white;
            float: right;
            cursor: pointer;
            margin-left: 12px;
            font-weight: bold;
        ">✕</button>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    const bgColor = type === 'warning' ? 'var(--warning-gradient)' : 
                   type === 'error' ? 'var(--danger-gradient)' : 'var(--primary-gradient)';
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${bgColor};
        color: white;
        padding: 16px 20px;
        border-radius: 8px;
        box-shadow: var(--shadow);
        z-index: 1000;
        max-width: 400px;
        font-weight: 500;
    `;
    
    notification.innerHTML = `
        <strong>${type === 'warning' ? '⚠️' : type === 'error' ? '❌' : 'ℹ️'} ${message}</strong>
        <button onclick="this.parentElement.remove()" style="
            background: none;
            border: none;
            color: white;
            float: right;
            cursor: pointer;
            margin-left: 12px;
            font-weight: bold;
        ">✕</button>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Add new cryptocurrency function
async function addNewCrypto() {
    try {
        let symbol = document.getElementById('crypto-symbol').value.trim().toUpperCase();
        let name = document.getElementById('crypto-name').value.trim();
        let base = document.getElementById('crypto-base').value.trim().toUpperCase();

        // Basic validation
        if (!symbol || symbol.length < 1) {
            showError('Please provide a symbol');
            return;
        }

        // Normalize symbol to include quote (append /USDT when missing)
        if (!symbol.includes('/')) {
            symbol = `${symbol}/USDT`;
        }

        // Ensure base is set
        if (!base) base = symbol.split('/')[0] || '';

        if (!name || name.length < 2) {
            // try to derive display name
            name = base || symbol.split('/')[0] || symbol;
        }

        // Disable button during submission
        const btn = document.getElementById('add-crypto-btn');
        const originalText = btn ? btn.innerHTML : 'Add';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="btn-icon">⏳</span> Adding...';
        }

        updateStatus(`Adding ${name}...`);

        const response = await fetch('/api/crypto', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol, name, base })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Failed to add cryptocurrency');
        }

        // Clear form
        document.getElementById('crypto-symbol').value = '';
        document.getElementById('crypto-name').value = '';
        document.getElementById('crypto-base').value = '';

        // Show success message
        showNotification(`✅ ${name} added successfully! Refresh to see it in the analysis.`, 'info');
        updateStatus(`✅ ${name} (${base}) has been added to MongoDB`);

        console.log('✅ Cryptocurrency added:', data.crypto);

        // Re-enable button
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    } catch (error) {
        console.error('Error adding cryptocurrency:', error);
        showError('Error: ' + error.message);

        const btn = document.getElementById('add-crypto-btn');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span class="btn-icon">➕</span> Add Cryptocurrency';
        }

        updateStatus('Error adding cryptocurrency');
    }
}

// Delete cryptocurrency function
async function deleteCrypto(symbol, event) {
    event.stopPropagation(); // Prevent card click event
    
    // Confirm deletion
    if (!confirm(`Are you sure you want to delete ${symbol}? This action cannot be undone.`)) {
        return;
    }
    
    try {
        updateStatus(`Deleting ${symbol}...`);
        
        const response = await fetch(`/api/crypto/${encodeURIComponent(symbol)}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'Failed to delete cryptocurrency');
        }
        
        // Show success message
        showNotification(`✅ ${symbol} deleted successfully!`, 'info');
        updateStatus(`✅ ${symbol} has been deleted`);
        
        console.log('✅ Cryptocurrency deleted:', data.crypto);
        
        // Refresh opportunities to reflect deletion
        loadOpportunities();
        
    } catch (error) {
        console.error('Error deleting cryptocurrency:', error);
        showError('Error: ' + error.message);
        updateStatus('Error deleting cryptocurrency');
    }
}

// Search Indodax for available cryptos
async function searchIndodax() {
    try {
        const query = document.getElementById('indodax-search').value.trim();
        
        if (!query) {
            showError('Please enter a search term');
            return;
        }
        
        const btn = document.getElementById('search-indodax-btn');
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="btn-icon">⏳</span> Searching...';
        
        updateStatus(`Searching Indodax for: ${query}...`);
        
        const response = await fetch(`/api/indodax/symbols?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'Failed to search Indodax');
        }
        
        displaySearchResults(data.symbols || []);
        btn.disabled = false;
        btn.innerHTML = originalText;
        
        updateStatus(`Found ${(data.symbols || []).length} symbols from Indodax`);
        
    } catch (error) {
        console.error('Error searching Indodax:', error);
        showError('Error: ' + error.message);
        
        const btn = document.getElementById('search-indodax-btn');
        btn.disabled = false;
        btn.innerHTML = '<span class="btn-icon">🔍</span> Search Indodax';
        
        updateStatus('Error searching Indodax');
    }
}

// Display search results
function displaySearchResults(symbols) {
    const resultsList = document.getElementById('results-list');
    const searchResults = document.getElementById('search-results');
    
    if (!symbols || symbols.length === 0) {
        resultsList.innerHTML = '<p style="text-align: center; color: var(--text-muted);">No symbols found</p>';
        searchResults.classList.remove('search-results-hidden');
        return;
    }
    
    resultsList.innerHTML = symbols.map(sym => `
        <div class="result-item">
            <div class="result-info">
                <div class="result-symbol">${sym.symbol}</div>
                <div class="result-base">Base: ${sym.base} | Quote: ${sym.quote}</div>
                <div class="result-desc">${(sym.description || '').substring(0, 200)}</div>
            </div>
            <button type="button" class="btn-add-result" onclick="addFromIndodax('${sym.symbol}', '${sym.base}', event)" aria-label="Add ${sym.symbol} to watchlist">
                Add
            </button>
        </div>
    `).join('');
    
    searchResults.classList.remove('search-results-hidden');
}

// Close search results
function closeSearchResults() {
    document.getElementById('search-results').classList.add('search-results-hidden');
}

// Add crypto from Indodax search result
async function addFromIndodax(symbol, base, event) {
    event.preventDefault();
    event.stopPropagation();
    
    try {
        // Pre-fill the add form
        document.getElementById('crypto-symbol').value = symbol;
        document.getElementById('crypto-base').value = base;
        document.getElementById('crypto-name').value = base; // default to base
        
        // Close search results
        closeSearchResults();
        
        // Clear search
        document.getElementById('indodax-search').value = '';
        
        showNotification(`✅ Form pre-filled with ${symbol}. Edit name if needed and click Add Cryptocurrency.`, 'info');
        updateStatus(`Ready to add ${symbol}`);
        
        // Scroll to form
        document.getElementById('add-crypto-btn').scrollIntoView({ behavior: 'smooth' });
        
    } catch (error) {
        console.error('Error pre-filling form:', error);
        showError('Error: ' + error.message);
    }
}

// Auto-refresh every 2 minutes
setInterval(() => {
    if (document.visibilityState === 'visible') {
        loadOpportunities();
    }
}, 120000);

// Refresh when page becomes visible
document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        loadOpportunities();
    }
});