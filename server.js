const express = require('express');
const path = require('path');
const ccxt = require('ccxt');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3001;

// MongoDB connection (configure with MONGODB_URI environment variable)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cryptoapp';
mongoose.connect(MONGODB_URI, {
    // these options are defaults in mongoose 6+, but kept for clarity
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => {
    console.log('✅ Connected to MongoDB');
    // Seed database after successful connection
    seedDatabase();
}).catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
});

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Enable CORS
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    next();
});

// Pre-flight requests
app.options('*', (req, res) => {
    res.sendStatus(200);
});

// Debug middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Available cryptocurrencies
const CRYPTO_SYMBOLS = [
    { symbol: 'BTC/IDR', name: 'Bitcoin', base: 'BTC' },
    { symbol: 'ETH/IDR', name: 'Ethereum', base: 'ETH' },
    { symbol: 'BNB/IDR', name: 'Binance Coin', base: 'BNB' },
    { symbol: 'ADA/IDR', name: 'Cardano', base: 'ADA' },
    { symbol: 'DOT/IDR', name: 'Polkadot', base: 'DOT' },
    { symbol: 'LUNC/IDR', name: 'Terra Classic', base: 'LUNC' },
    { symbol: 'LTC/IDR', name: 'Litecoin', base: 'LTC' },
    { symbol: 'PEPE/IDR', name: 'Pepe', base: 'PEPE' },
    { symbol: 'XRP/IDR', name: 'Ripple', base: 'XRP' },
    { symbol: 'SOL/IDR', name: 'Solana', base: 'SOL' },
    { symbol: 'TRX/IDR', name: 'Tron', base: 'TRX' },
    { symbol: 'AVAX/IDR', name: 'Avalanche', base: 'AVAX' },
    { symbol: 'DOGE/IDR', name: 'Dogecoin', base: 'DOGE' },
    { symbol: 'UMA/IDR', name: 'UMA', base: 'UMA' },
    { symbol: 'CAKE/IDR', name: 'PancakeSwap', base: 'CAKE' },
	{ symbol: 'RSR/IDR', name: 'Reserve Right', base: 'RSR' },
	{ symbol: 'ATOM/IDR', name: 'Cosmos', base: 'ATOM' },
	{ symbol: 'VELO/IDR', name: 'Velo', base: 'VELO' }
];

// Mongoose schema & model for saved cryptos
const cryptoSchema = new mongoose.Schema({
    symbol: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    base: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const CryptoModel = mongoose.models.Crypto || mongoose.model('Crypto', cryptoSchema);

// Auto-seed database with default cryptos on startup
async function seedDatabase() {
    try {
        const count = await CryptoModel.countDocuments();
        if (count === 0) {
            console.log('📊 Database is empty. Seeding with default cryptocurrencies...');
            await CryptoModel.insertMany(CRYPTO_SYMBOLS);
            console.log(`✅ Successfully seeded ${CRYPTO_SYMBOLS.length} cryptocurrencies into MongoDB`);
        } else {
            console.log(`ℹ️  Database already has ${count} cryptocurrencies. Skipping seed.`);
        }
    } catch (err) {
        console.error('❌ Error seeding database:', err.message);
    }
}

// Helper: get available cryptos from DB, fallback to in-memory list
async function getAvailableCryptos() {
    try {
        const docs = await CryptoModel.find().sort({ createdAt: 1 }).lean();
        if (docs && docs.length > 0) {
            // Normalize to same shape as CRYPTO_SYMBOLS
            return docs.map(d => ({ symbol: d.symbol, name: d.name, base: d.base }));
        }
    } catch (err) {
        console.error('Error fetching cryptos from DB:', err.message);
    }
    // Fallback
    return CRYPTO_SYMBOLS;
}

// Routes
app.get('/', (req, res) => {
    res.render('index');
});

// Di dalam endpoint /api/opportunities, pastikan selalu ada property message
app.get('/api/opportunities', async (req, res) => {
    try {
        console.log('🔍 Analyzing trading opportunities...');
        
        const opportunities = [];
        
        // Ambil daftar crypto dari DB (fallback ke in-memory)
        const availableCryptos = await getAvailableCryptos();

        // Analisis semua cryptocurrency secara parallel
        const analysisPromises = availableCryptos.map(async (crypto) => {
            try {
                const opportunity = await analyzeTradingOpportunity(crypto);
                return opportunity;
            } catch (error) {
                console.error(`Error analyzing ${crypto.symbol}:`, error.message);
                return null;
            }
        });
        
        const results = await Promise.allSettled(analysisPromises);
        
        // Filter hasil yang sukses
        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                opportunities.push(result.value);
            }
        });
        
        // Urutkan berdasarkan score tertinggi
        opportunities.sort((a, b) => b.opportunityScore - a.opportunityScore);
        
        console.log(`✅ Found ${opportunities.length} trading opportunities`);
        res.json({
            success: true,
            opportunities: opportunities,
            lastUpdated: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('Error in /api/opportunities:', error.message);
        // Fallback ke data dummy (DB may be unreachable)
        const dummyOpportunities = await generateDummyOpportunities();
        res.json({
            success: false,
            opportunities: dummyOpportunities,
            lastUpdated: new Date().toISOString(),
            message: 'Using simulated data'
        });
    }
});

// API untuk detail cryptocurrency
app.get('/api/crypto/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        console.log(`Fetching detailed analysis for: ${symbol}`);
        // Try to find the crypto in DB first, fallback to in-memory list
        let crypto = null;
        try {
            crypto = await CryptoModel.findOne({ symbol }).lean();
            if (crypto) crypto = { symbol: crypto.symbol, name: crypto.name, base: crypto.base };
        } catch (dbErr) {
            console.error('DB lookup error for /api/crypto/:symbol:', dbErr.message);
        }

        if (!crypto) {
            // fallback to in-memory list
            crypto = CRYPTO_SYMBOLS.find(c => c.symbol === symbol);
        }

        if (!crypto) {
            return res.status(404).json({ 
                success: false,
                error: 'Cryptocurrency not found' 
            });
        }

        let priceData;
        try {
            priceData = await getPriceData(symbol);
        } catch (error) {
            console.log(`Using dummy data for ${symbol}`);
            priceData = generateDummyPriceData(symbol);
        }

        const technicals = calculateAllTechnicals(priceData);
        const analysis = analyzeSingleCrypto(priceData, technicals, crypto);
        
        res.json({
            success: true,
            crypto: crypto,
            priceData: priceData.slice(-50),
            technicals: technicals,
            analysis: analysis,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Error in /api/crypto:', error.message);
        res.status(500).json({ 
            success: false,
            error: 'Failed to fetch crypto data',
            details: error.message
        });
    }
});

    // Debug endpoint: return raw technical arrays and scoring breakdown
    app.get('/api/technical-debug/:symbol', async (req, res) => {
        try {
            const { symbol } = req.params;
            if (!symbol) return res.status(400).json({ success: false, message: 'symbol required' });

            let priceData;
            try {
                priceData = await getPriceData(symbol);
            } catch (e) {
                priceData = generateDummyPriceData(symbol);
            }

            const technicals = calculateAllTechnicals(priceData);

            // Extract latest values for analysis helpers
            const latestRSI = technicals.rsi[technicals.rsi.length - 1] || 50;
            const latestMACD = technicals.macd || { macdLine: [], signalLine: [], histogram: [] };
            const latestBoll = technicals.bollinger || [];

            const signals = analyzeSignals(latestRSI, latestMACD, latestBoll[latestBoll.length - 1] || null, priceData[priceData.length - 1].close, technicals.ichimoku, priceData);
            const opportunityScore = calculateOpportunityScore(signals, calculatePriceChange(priceData));
            const categoryInfo = mapOpportunityScoreToCategory(opportunityScore);

            return res.json({
                success: true,
                symbol,
                technicals,
                signals,
                opportunityScore,
                category: categoryInfo,
                priceData: priceData.slice(-200)
            });
        } catch (error) {
            console.error('Error in /api/technical-debug:', error.message);
            res.status(500).json({ success: false, message: 'Failed to produce debug data', details: error.message });
        }
    });

// Create / save a new cryptocurrency to MongoDB
app.post('/api/crypto', async (req, res) => {
    try {
        const { symbol, name, base } = req.body;
        if (!symbol || !name || !base) {
            return res.status(400).json({ success: false, message: 'symbol, name and base are required' });
        }

        // Prevent duplicates in DB
        const existing = await CryptoModel.findOne({ symbol });
        if (existing) {
            return res.status(409).json({ success: false, message: 'Cryptocurrency already exists' });
        }

        const saved = new CryptoModel({ symbol, name, base });
        await saved.save();

        // Also add to in-memory CRYPTO_SYMBOLS list so UI can immediately use it
        if (!CRYPTO_SYMBOLS.find(c => c.symbol === symbol)) {
            CRYPTO_SYMBOLS.push({ symbol, name, base });
        }

        res.json({ success: true, crypto: saved, message: 'Cryptocurrency saved' });
    } catch (error) {
        console.error('Error in POST /api/crypto:', error.message);
        res.status(500).json({ success: false, message: 'Failed to save cryptocurrency', details: error.message });
    }
});

// List saved cryptos from MongoDB
app.get('/api/cryptos', async (req, res) => {
    try {
        const docs = await CryptoModel.find().sort({ createdAt: -1 }).lean();
        res.json({ success: true, cryptos: docs });
    } catch (error) {
        console.error('Error in GET /api/cryptos:', error.message);
        res.status(500).json({ success: false, message: 'Failed to fetch saved cryptos', details: error.message });
    }
});

// Search and fetch available symbols from Indodax
app.get('/api/indodax/symbols', async (req, res) => {
    try {
        const { query } = req.query;
        
        const exchange = new ccxt.indodax({
            'enableRateLimit': true,
            'timeout': 30000
        });
        
        await exchange.loadMarkets();

        // exchange.symbols is an array; exchange.markets contains market objects keyed by symbol
        const marketKeys = Object.keys(exchange.markets || {});
        console.log(`Fetched ${marketKeys} symbols from Indodax`);
        // Filter for IDR pairs and optional query search
        let filtered = marketKeys.filter(s => s.includes('IDR'));

        if (query) {
            const q = query.toLowerCase();
            filtered = filtered.filter(s => {
                const market = exchange.markets[s] || {};
                const base = (market.base || '').toLowerCase();
                return s.toLowerCase().includes(q) || base.includes(q) || (market.info && JSON.stringify(market.info).toLowerCase().includes(q));
            });
        }

        // Limit results to 50
        filtered = filtered.slice(0, 50);

        // Parse symbol data (including description when available)
        const data = filtered.map(symbol => {
            const market = exchange.markets[symbol] || {};
            const info = market.info || {};
            const description = info.name || info.title || info.description || info.market_name || info.pair || '';
            return {
                symbol: symbol,
                base: market.base || symbol.split('/')[0],
                quote: market.quote || symbol.split('/')[1],
                description: description
            };
        });

        res.json({ success: true, symbols: data, total: data.length });
        
    } catch (error) {
        console.error('Error in /api/indodax/symbols:', error.message);
        // Fallback: use in-memory CRYPTO_SYMBOLS and filter by query
        try {
            const q = (req.query.query || '').toLowerCase();
            let fallback = CRYPTO_SYMBOLS.filter(c => c.symbol.includes('/IDR'));
            if (q) {
                fallback = fallback.filter(c => c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.base.toLowerCase().includes(q));
            }
            const data = fallback.slice(0, 50).map(c => ({ symbol: c.symbol, base: c.base, quote: 'IDR', description: c.name }));
            return res.json({ success: true, symbols: data, total: data.length, message: 'Using fallback data due to Indodax fetch error' });
        } catch (fbErr) {
            console.error('Fallback error in /api/indodax/symbols:', fbErr.message);
            return res.status(500).json({ success: false, message: 'Failed to fetch Indodax symbols', details: error.message });
        }
    }
});

// Delete a cryptocurrency from MongoDB
app.delete('/api/crypto/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        if (!symbol) {
            return res.status(400).json({ success: false, message: 'symbol is required' });
        }

        const deleted = await CryptoModel.findOneAndDelete({ symbol });
        
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Cryptocurrency not found' });
        }

        // Also remove from in-memory CRYPTO_SYMBOLS list
        const index = CRYPTO_SYMBOLS.findIndex(c => c.symbol === symbol);
        if (index > -1) {
            CRYPTO_SYMBOLS.splice(index, 1);
        }

        res.json({ success: true, message: `Cryptocurrency ${symbol} deleted`, crypto: deleted });
    } catch (error) {
        console.error('Error in DELETE /api/crypto:', error.message);
        res.status(500).json({ success: false, message: 'Failed to delete cryptocurrency', details: error.message });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        message: 'Crypto Opportunities API is running',
        version: '1.0.0'
    });
});

// Test endpoint
app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: 'API test successful',
        data: {
            server: 'Running',
            timestamp: new Date().toISOString(),
            endpoints: ['/api/opportunities', '/api/crypto/:symbol', '/api/health']
        }
    });
});

// Fungsi analisis peluang trading
async function analyzeTradingOpportunity(crypto) {
    try {
        const priceData = await getPriceData(crypto.symbol);
        const technicals = calculateAllTechnicals(priceData);
        const analysis = analyzeSingleCrypto(priceData, technicals, crypto);
        analysis.isDummy = false;
        return analysis;
    } catch (error) {
        console.error(`Error in analyzeTradingOpportunity for ${crypto.symbol}:`, error.message);
        // Fallback ke analisis dummy
        const dummyAnalysis = generateDummyAnalysis(crypto);
        dummyAnalysis.isDummy = true;
        return dummyAnalysis;
    }
}

function analyzeSingleCrypto(priceData, technicals, crypto) {
    const currentPrice = priceData[priceData.length - 1].close;
    const priceChange24h = calculatePriceChange(priceData);
    
    const latestRSI = technicals.rsi[technicals.rsi.length - 1] || 50;
    const latestMACD = technicals.macd;
    const latestBollinger = technicals.bollinger[technicals.bollinger.length - 1];
    const ichimoku = technicals.ichimoku;
    
    const signals = analyzeSignals(latestRSI, latestMACD, latestBollinger, currentPrice, ichimoku, priceData);
    const opportunityScore = calculateOpportunityScore(signals, priceChange24h);
    const recommendation = generateRecommendation(signals, opportunityScore);
    const categoryInfo = mapOpportunityScoreToCategory(opportunityScore);
    
    return {
        symbol: crypto.symbol,
        name: crypto.name,
        base: crypto.base,
        currentPrice: currentPrice,
        priceChange24h: priceChange24h,
        signals: signals,
        opportunityScore: opportunityScore,
        opportunityCategory: categoryInfo.category,
        opportunityCategoryLabel: categoryInfo.label,
        recommendation: recommendation,
        confidence: calculateConfidence(signals),
        timestamp: new Date().toISOString()
    };
}

// Fungsi bantuan untuk analisis sinyal
function analyzeSignals(rsi, macd, bollinger, currentPrice, ichimoku, prices) {
    const signals = {
        rsi: analyzeRSI(rsi),
        macd: analyzeMACD(macd),
        bollinger: analyzeBollingerBands(bollinger, currentPrice),
        trend: analyzeTrend(macd, currentPrice, bollinger)
    };

    try {
        const ichiSignal = analyzeIchimoku(ichimoku, prices);
        signals.ichimoku = ichiSignal;
    } catch (e) {
        console.error('Error analyzing Ichimoku:', e.message);
        signals.ichimoku = { type: 'NEUTRAL', strength: 1, message: 'Ichimoku analysis failed' };
    }

    return signals;
}

// Analyze Ichimoku Cloud and return a signal object { type, strength, message }
function analyzeIchimoku(ichimoku, prices) {
    if (!ichimoku || !prices || prices.length === 0) {
        return { type: 'NEUTRAL', strength: 1, message: 'Insufficient Ichimoku data' };
    }

    const len = prices.length;
    const currentPrice = prices[len - 1].close;

    const tenkan = ichimoku.tenkan[len - 1];
    const kijun = ichimoku.kijun[len - 1];
    const senkouA = ichimoku.senkouA[len - 1];
    const senkouB = ichimoku.senkouB[len - 1];

    // Determine cloud relationship
    let cloudRelation = 0; // +1 price above cloud, -1 below, 0 inside
    if (senkouA != null && senkouB != null) {
        const top = Math.max(senkouA, senkouB);
        const bottom = Math.min(senkouA, senkouB);
        if (currentPrice > top) cloudRelation = 1;
        else if (currentPrice < bottom) cloudRelation = -1;
        else cloudRelation = 0;
    }

    // Tenkan/Kijun relationship
    let tkRelation = 0; // +1 tenkan above kijun, -1 below, 0 equal/na
    if (tenkan != null && kijun != null) {
        if (tenkan > kijun) tkRelation = 1;
        else if (tenkan < kijun) tkRelation = -1;
    }

    // Cloud twist (senkouA vs senkouB)
    let cloudTrend = 0; // +1 bullish, -1 bearish, 0 neutral
    if (senkouA != null && senkouB != null) {
        cloudTrend = senkouA > senkouB ? 1 : (senkouA < senkouB ? -1 : 0);
    }

    // Aggregate strength
    let strength = 0;
    strength += cloudRelation === 1 ? 1 : 0;
    strength += cloudRelation === -1 ? 1 : 0;
    strength += tkRelation === 1 ? 1 : 0;
    strength += tkRelation === -1 ? 1 : 0;
    strength += cloudTrend === 1 ? 1 : 0;
    strength += cloudTrend === -1 ? 1 : 0;

    // Normalize strength to 0..3
    // If indicators are mixed, reduce effective strength
    let finalStrength = 1;
    if (cloudRelation === 1 && tkRelation === 1 && cloudTrend === 1) finalStrength = 3;
    else if ((cloudRelation === 1 && tkRelation === 1) || (tkRelation === 1 && cloudTrend === 1) || (cloudRelation === 1 && cloudTrend === 1)) finalStrength = 2;
    else if (cloudRelation === -1 && tkRelation === -1 && cloudTrend === -1) finalStrength = 3;
    else if ((cloudRelation === -1 && tkRelation === -1) || (tkRelation === -1 && cloudTrend === -1) || (cloudRelation === -1 && cloudTrend === -1)) finalStrength = 2;
    else if (cloudRelation === 0 && tkRelation === 0 && cloudTrend === 0) finalStrength = 1;
    else finalStrength = Math.min(3, Math.max(1, Math.round(strength / 2)));

    // Determine overall type
    if (cloudRelation === 1 && (tkRelation === 1 || cloudTrend === 1)) {
        return { type: 'BUY', strength: finalStrength, message: 'Price above cloud; Tenkan > Kijun; bullish cloud' };
    }
    if (cloudRelation === -1 && (tkRelation === -1 || cloudTrend === -1)) {
        return { type: 'SELL', strength: finalStrength, message: 'Price below cloud; Tenkan < Kijun; bearish cloud' };
    }

    // Mixed signals -> neutral
    return { type: 'NEUTRAL', strength: Math.max(1, Math.min(2, finalStrength)), message: 'Mixed Ichimoku signals' };
}

function analyzeRSI(rsi) {
    if (rsi < 30) return { type: 'BUY', strength: 3, message: 'Oversold - Strong Buy Signal' };
    if (rsi < 40) return { type: 'BUY', strength: 2, message: 'Near Oversold - Buy Opportunity' };
    if (rsi > 70) return { type: 'SELL', strength: 3, message: 'Overbought - Strong Sell Signal' };
    if (rsi > 60) return { type: 'SELL', strength: 2, message: 'Near Overbought - Sell Opportunity' };
    return { type: 'NEUTRAL', strength: 1, message: 'RSI in Neutral Territory' };
}

function analyzeMACD(macd) {
    const hist = macd.histogram[macd.histogram.length - 1] || 0;
    const macdLine = macd.macdLine[macd.macdLine.length - 1] || 0;
    const signal = macd.signalLine[macd.signalLine.length - 1] || 0;
    
    if (macdLine > signal && hist > 0) {
        return { type: 'BUY', strength: 2, message: 'MACD Bullish Crossover' };
    }
    if (macdLine < signal && hist < 0) {
        return { type: 'SELL', strength: 2, message: 'MACD Bearish Crossover' };
    }
    return { type: 'NEUTRAL', strength: 1, message: 'MACD Neutral' };
}

function analyzeBollingerBands(bollinger, currentPrice) {
    if (!bollinger) return { type: 'NEUTRAL', strength: 1, message: 'Insufficient Data' };
    
    const { upper, lower } = bollinger;
    
    if (currentPrice <= lower) {
        return { type: 'BUY', strength: 3, message: 'Price at Lower Bollinger Band - Strong Buy' };
    }
    if (currentPrice >= upper) {
        return { type: 'SELL', strength: 3, message: 'Price at Upper Bollinger Band - Strong Sell' };
    }
    if (currentPrice < (upper + lower) / 2) {
        return { type: 'BUY', strength: 1, message: 'Price Below Middle Band - Mild Buy' };
    }
    return { type: 'NEUTRAL', strength: 1, message: 'Price in Middle Range' };
}

function analyzeTrend(macd, currentPrice, bollinger) {
    const macdHist = macd.histogram[macd.histogram.length - 1] || 0;
    
    if (macdHist > 0) {
        return { type: 'BULLISH', strength: 2, message: 'Uptrend Detected' };
    }
    if (macdHist < 0) {
        return { type: 'BEARISH', strength: 2, message: 'Downtrend Detected' };
    }
    return { type: 'SIDEWAYS', strength: 1, message: 'Sideways Movement' };
}

function calculateOpportunityScore(signals, priceChange24h) {
    let score = 0;
    
    const signalWeights = {
        'BUY': 1, 'SELL': -1, 'NEUTRAL': 0,
        'BULLISH': 0.5, 'BEARISH': -0.5, 'SIDEWAYS': 0
    };
    
    Object.entries(signals).forEach(([key, signal]) => {
        const baseWeight = signalWeights[signal.type] || 0;
        // Give Ichimoku slightly higher influence
        const multiplier = (key === 'ichimoku') ? 2.0 : 1.0;
        score += baseWeight * (signal.strength || 1) * multiplier;
    });
    
    if (priceChange24h > 5) score -= 1;
    if (priceChange24h < -5) score += 1;
    
    return Math.max(-10, Math.min(10, score));
}

// Map numeric opportunity score (-10..10) to categorical rating (1..7)
function mapOpportunityScoreToCategory(score) {
    // Categories (1 = Very Strong Buy ... 7 = Very Strong Sell)
    if (score >= 7) return { category: 1, label: 'Very Strong Buy' };
    if (score >= 3) return { category: 2, label: 'Strong Buy' };
    if (score >= 1) return { category: 3, label: 'Buy' };
    if (score > -1 && score < 1) return { category: 4, label: 'Hold' };
    if (score <= -1 && score > -4) return { category: 5, label: 'Sell' };
    if (score <= -4 && score > -7) return { category: 6, label: 'Strong Sell' };
    return { category: 7, label: 'Very Strong Sell' };
}

function generateRecommendation(signals, opportunityScore) {
    if (opportunityScore >= 6) {
        return {
            action: 'STRONG_BUY',
            confidence: 'HIGH',
            message: 'Multiple strong buy signals detected'
        };
    }
    if (opportunityScore >= 3) {
        return {
            action: 'BUY',
            confidence: 'MEDIUM',
            message: 'Good buying opportunity'
        };
    }
    if (opportunityScore <= -6) {
        return {
            action: 'STRONG_SELL',
            confidence: 'HIGH',
            message: 'Multiple strong sell signals detected'
        };
    }
    if (opportunityScore <= -3) {
        return {
            action: 'SELL',
            confidence: 'MEDIUM',
            message: 'Consider taking profits'
        };
    }
    
    return {
        action: 'HOLD',
        confidence: 'LOW',
        message: 'No clear trading signal'
    };
}

function calculateConfidence(signals) {
    const strongSignals = Object.values(signals).filter(s => s.strength >= 2).length;
    return Math.min(100, 50 + (strongSignals * 20));
}

function calculatePriceChange(priceData) {
    if (priceData.length < 24) return 0;
    const currentPrice = priceData[priceData.length - 1].close;
    const price24hAgo = priceData[priceData.length - 24].close;
    return ((currentPrice - price24hAgo) / price24hAgo) * 100;
}

// Data functions
async function getPriceData(symbol) {
    try {
        const exchange = new ccxt.indodax({
            'enableRateLimit': true,
            'timeout': 30000
        });
        
        await exchange.loadMarkets();
        const ohlcv = await exchange.fetchOHLCV(symbol, '1h', undefined, 300);
        //console.log(`Fetched OHLCV data for ${symbol}:`, ohlcv);
        return ohlcv.map(data => ({
            timestamp: data[0],
            open: parseFloat(data[1]),
            high: parseFloat(data[2]),
            low: parseFloat(data[3]),
            close: parseFloat(data[4]),
            volume: parseFloat(data[5])
        }));
    } catch (error) {
        console.error(`Error in getPriceData for ${symbol}:`, error.message);
        throw error;
    }
}

function generateDummyPriceData(symbol) {
    const basePrices = {
        'BTC/USDT': 50000, 'ETH/USDT': 3000, 'BNB/USDT': 600,
        'ADA/USDT': 0.5, 'DOT/USDT': 7, 'LINK/USDT': 15,
        'LTC/USDT': 70, 'PEPE/USDT': 0.01, 'XRP/USDT': 0.6, 'SOL/USDT': 100
    };
    
    let price = basePrices[symbol] || 100;
    const data = [];
    const baseTime = Date.now() - 100 * 60 * 60 * 1000;
    
    for (let i = 0; i < 100; i++) {
        const change = (Math.random() - 0.5) * (price * 0.02);
        price += change;
        const volatility = price * 0.01;
        
        data.push({
            timestamp: baseTime + i * 60 * 60 * 1000,
            open: price - volatility + Math.random() * volatility * 2,
            high: price + Math.random() * volatility,
            low: price - Math.random() * volatility,
            close: price,
            volume: 1000 + Math.random() * 5000
        });
    }
    
    return data;
}

function calculateAllTechnicals(prices) {
    return {
        sma: calculateSMA(prices, 20),
        ema: calculateEMA(prices, 20),
        rsi: calculateRSI(prices, 14),
        macd: calculateMACD(prices),
        bollinger: calculateBollingerBands(prices, 20),
        ichimoku: calculateIchimoku(prices)
    };
}

// Technical indicator functions
function calculateSMA(prices, period) {
    if (prices.length < period) return new Array(prices.length).fill(prices[0]?.close || 0);
    const sma = [];
    for (let i = period - 1; i < prices.length; i++) {
        const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b.close, 0);
        sma.push(parseFloat((sum / period).toFixed(4)));
    }
    return sma;
}

function calculateEMA(prices, period) {
    if (prices.length < period) return prices.map(p => p.close);
    const k = 2 / (period + 1);
    let ema = [prices[0].close];
    for (let i = 1; i < prices.length; i++) {
        const newEma = prices[i].close * k + ema[i - 1] * (1 - k);
        ema.push(parseFloat(newEma.toFixed(4)));
    }
    return ema;
}

function calculateRSI(prices, period) {
    if (prices.length < period + 1) return new Array(prices.length).fill(50);
    const gains = []; const losses = [];
    for (let i = 1; i < prices.length; i++) {
        const change = prices[i].close - prices[i - 1].close;
        gains.push(change > 0 ? change : 0);
        losses.push(change < 0 ? Math.abs(change) : 0);
    }
    const rsi = [];
    let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let firstRSI = avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));
    rsi.push(parseFloat(firstRSI.toFixed(2)));
    for (let i = period; i < gains.length; i++) {
        avgGain = ((avgGain * (period - 1)) + gains[i]) / period;
        avgLoss = ((avgLoss * (period - 1)) + losses[i]) / period;
        let currentRSI = avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));
        rsi.push(parseFloat(currentRSI.toFixed(2)));
    }
    return rsi;
}

function calculateMACD(prices) {
    const ema12 = calculateEMA(prices, 12);
    const ema26 = calculateEMA(prices, 26);
    const minLength = Math.min(ema12.length, ema26.length);
    const adjustedEma12 = ema12.slice(ema12.length - minLength);
    const adjustedEma26 = ema26.slice(ema26.length - minLength);
    const macdLine = adjustedEma12.map((ema, i) => parseFloat((ema - adjustedEma26[i]).toFixed(4)));
    const macdPrices = macdLine.map(value => ({ close: value }));
    const signalLine = calculateEMA(macdPrices, 9);
    const histMacdLine = macdLine.slice(macdLine.length - signalLine.length);
    const histogram = histMacdLine.map((macd, i) => parseFloat((macd - signalLine[i]).toFixed(4)));
    return { 
        macdLine: macdLine.slice(macdLine.length - histogram.length),
        signalLine: signalLine,
        histogram: histogram
    };
}

function calculateBollingerBands(prices, period) {
    if (prices.length < period) return new Array(prices.length).fill({ upper: 0, middle: 0, lower: 0 });
    const sma = calculateSMA(prices, period);
    const bands = [];
    for (let i = period - 1; i < prices.length; i++) {
        const slice = prices.slice(i - period + 1, i + 1);
        const mean = sma[i - period + 1];
        const variance = slice.reduce((sum, price) => sum + Math.pow(price.close - mean, 2), 0) / period;
        const stdDev = Math.sqrt(variance);
        bands.push({
            upper: parseFloat((mean + (stdDev * 2)).toFixed(4)),
            middle: parseFloat(mean.toFixed(4)),
            lower: parseFloat((mean - (stdDev * 2)).toFixed(4))
        });
    }
    return bands;
}

// Ichimoku Cloud calculation
function calculateIchimoku(prices, conversion = 9, base = 26, span = 52, displacement = 26) {
    const len = prices.length;
    if (len === 0) return { tenkan: [], kijun: [], senkouA: [], senkouB: [], chikou: [] };

    const tenkan = new Array(len).fill(null);
    const kijun = new Array(len).fill(null);
    const senkouA = new Array(len).fill(null);
    const senkouB = new Array(len).fill(null);
    const chikou = new Array(len).fill(null);

    // Helper to compute highest high and lowest low over a window ending at index i
    const highLowAvg = (endIndex, periodLen) => {
        const start = endIndex - periodLen + 1;
        if (start < 0) return null;
        let high = -Infinity;
        let low = Infinity;
        for (let j = start; j <= endIndex; j++) {
            const p = prices[j];
            if (!p) return null;
            if (p.high > high) high = p.high;
            if (p.low < low) low = p.low;
        }
        return (high + low) / 2;
    };

    // Tenkan-sen (conversion line)
    for (let i = conversion - 1; i < len; i++) {
        const avg = highLowAvg(i, conversion);
        tenkan[i] = avg !== null ? parseFloat(avg.toFixed(4)) : null;
    }

    // Kijun-sen (base line)
    for (let i = base - 1; i < len; i++) {
        const avg = highLowAvg(i, base);
        kijun[i] = avg !== null ? parseFloat(avg.toFixed(4)) : null;
    }

    // Senkou Span A: (Tenkan + Kijun)/2 shifted forward by displacement
    for (let i = 0; i < len; i++) {
        if (tenkan[i] !== null && kijun[i] !== null) {
            const value = parseFloat(((tenkan[i] + kijun[i]) / 2).toFixed(4));
            const idx = i + displacement;
            if (idx < len) senkouA[idx] = value;
        }
    }

    // Senkou Span B: (highest high + lowest low)/2 over span period shifted forward
    for (let i = span - 1; i < len; i++) {
        const avg = highLowAvg(i, span);
        if (avg !== null) {
            const value = parseFloat(avg.toFixed(4));
            const idx = i + displacement;
            if (idx < len) senkouB[idx] = value;
        }
    }

    // Chikou Span (lagging): close shifted backwards by displacement
    // We'll represent chikou[i] as the close value from i + displacement (if available)
    for (let i = 0; i < len; i++) {
        const srcIdx = i + displacement;
        if (srcIdx < len && prices[srcIdx]) {
            chikou[i] = parseFloat(prices[srcIdx].close.toFixed(4));
        } else {
            chikou[i] = null;
        }
    }

    return { tenkan, kijun, senkouA, senkouB, chikou };
}

async function generateDummyOpportunities() {
    const symbols = await getAvailableCryptos();
    return symbols.map(crypto => generateDummyAnalysis(crypto));
}

function generateDummyAnalysis(crypto) {
    const actions = ['STRONG_BUY', 'BUY', 'HOLD', 'SELL', 'STRONG_SELL'];
    const randomAction = actions[Math.floor(Math.random() * actions.length)];
    
    const oppScore = (Math.random() - 0.5) * 20;
    const categoryInfo = mapOpportunityScoreToCategory(oppScore);

    return {
        symbol: crypto.symbol,
        name: crypto.name,
        base: crypto.base,
        currentPrice: Math.random() * 100000,
        priceChange24h: (Math.random() - 0.5) * 20,
        signals: {
            rsi: { type: 'BUY', strength: 2, message: 'RSI Signal' },
            macd: { type: 'BUY', strength: 2, message: 'MACD Signal' },
            bollinger: { type: 'BUY', strength: 1, message: 'Bollinger Signal' },
            trend: { type: 'BULLISH', strength: 2, message: 'Trend Signal' }
        },
        opportunityScore: oppScore,
        opportunityCategory: categoryInfo.category,
        opportunityCategoryLabel: categoryInfo.label,
        recommendation: {
            action: randomAction,
            confidence: 'MEDIUM',
            message: 'Analysis based on technical indicators'
        },
        confidence: 60 + Math.random() * 40,
        timestamp: new Date().toISOString(),
        isDummy: true
    };
}

// Error handling
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({ 
        success: false,
        error: 'Internal server error',
        details: error.message 
    });
});

// 404 handler
app.use('*', (req, res) => {
    console.log(`404 - Route not found: ${req.originalUrl}`);
    res.status(404).json({ 
        success: false,
        error: 'Endpoint not found',
        requestedUrl: req.originalUrl
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Crypto Opportunities App running on port ${PORT}`);
    console.log(`📊 Access the app at: http://localhost:${PORT}`);
    console.log(`❤️  Health check: http://localhost:${PORT}/api/health`);
    console.log(`🔧 Test endpoint: http://localhost:${PORT}/api/test`);
    console.log(`📈 Opportunities: http://localhost:${PORT}/api/opportunities`);
});