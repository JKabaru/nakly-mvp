-- Nakly MVP Database Schema (Corrected)
-- Based on GlobalPulse specification with production-ready optimizations

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users table (integrated with Clerk)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clerk_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    role VARCHAR(50) DEFAULT 'viewer' CHECK (role IN ('admin', 'curator', 'evaluator', 'viewer')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- API Keys storage (encrypted)
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    service VARCHAR(100) NOT NULL, -- 'trading_economics', 'openai', 'anthropic', etc.
    encrypted_key TEXT NOT NULL,
    key_name VARCHAR(100), -- User-friendly name
    is_valid BOOLEAN DEFAULT TRUE,
    last_used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, service)
);

-- Data sources registry
CREATE TABLE sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    domain VARCHAR(255),
    tier VARCHAR(10) CHECK (tier IN ('A', 'B', 'C')), -- A=Official, B=Multilateral, C=Aggregator
    license VARCHAR(100),
    terms_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Countries registry
CREATE TABLE countries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(3) UNIQUE NOT NULL, -- ISO 3-letter code
    name VARCHAR(100) NOT NULL,
    region VARCHAR(100),
    income_group VARCHAR(50),
    is_supported BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indicators registry with taxonomy mapping
CREATE TABLE indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(100) NOT NULL, -- Trading Economics symbol
    name VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('Growth', 'Prices', 'Money', 'Trade', 'Sentiment')),
    unit_canonical VARCHAR(50),
    frequency VARCHAR(20) CHECK (frequency IN ('Annual', 'Quarterly', 'Monthly', 'Weekly', 'Daily')),
    primary_rank INTEGER DEFAULT 0, -- 0=primary, 1=fallback1, etc.
    aliases JSONB DEFAULT '[]', -- Array of alternative names
    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(symbol, category)
);

-- Historical time series data (partitioned by country and year)
CREATE TABLE series_raw (
    id UUID NOT NULL,
    country_code VARCHAR(3) NOT NULL REFERENCES countries(code),
    indicator_id UUID NOT NULL REFERENCES indicators(id),
    date DATE NOT NULL,
    value_raw DECIMAL(20,6),
    unit_raw VARCHAR(50),
    source_id UUID REFERENCES sources(id),
    source_url TEXT,
    release_date DATE,
    vintage_date DATE NOT NULL, -- When this data point was first available
    ingestion_ts TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    hash VARCHAR(64), -- SHA-256 of raw data
    PRIMARY KEY (id, country_code), -- CORRECTED: Primary key must include partitioning column
    UNIQUE(country_code, indicator_id, date, vintage_date)
) PARTITION BY HASH(country_code);

-- Create partitions for series_raw (example for major countries)
CREATE TABLE series_raw_0 PARTITION OF series_raw FOR VALUES WITH (modulus 4, remainder 0);
CREATE TABLE series_raw_1 PARTITION OF series_raw FOR VALUES WITH (modulus 4, remainder 1);
CREATE TABLE series_raw_2 PARTITION OF series_raw FOR VALUES WITH (modulus 4, remainder 2);
CREATE TABLE series_raw_3 PARTITION OF series_raw FOR VALUES WITH (modulus 4, remainder 3);

-- Normalized series data
CREATE TABLE series_norm (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    series_raw_id UUID NOT NULL, -- Part of composite foreign key
    country_code VARCHAR(3) NOT NULL, -- Part of composite foreign key
    value DECIMAL(20,6),
    unit_canonical VARCHAR(50),
    quality_flag VARCHAR(50), -- 'good', 'interpolated', 'sparse', etc.
    transform_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    -- CORRECTED: Foreign key must reference the composite primary key
    FOREIGN KEY (series_raw_id, country_code) REFERENCES series_raw(id, country_code)
);

-- Taxonomy mapping decisions (country-specific)
CREATE TABLE taxonomy_mapping (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_code VARCHAR(3) NOT NULL,
    category VARCHAR(50) NOT NULL,
    primary_indicator_id UUID REFERENCES indicators(id),
    fallback_indicator_id UUID REFERENCES indicators(id),
    reason VARCHAR(200),
    coverage_ratio DECIMAL(5,4), -- 0.0 to 1.0
    decision_ts TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(country_code, category)
);

-- Models registry (LLMs and baselines)
CREATE TABLE models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    vendor VARCHAR(100),
    version VARCHAR(50),
    model_type VARCHAR(50) CHECK (model_type IN ('llm', 'baseline')),
    context_limit INTEGER,
    cost_per_token DECIMAL(10,8),
    notes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(name, version)
);

-- Backtesting run manifests
CREATE TABLE manifests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID REFERENCES users(id),
    name VARCHAR(200),
    description TEXT,
    config JSONB NOT NULL, -- Full configuration parameters
    code_commit_sha VARCHAR(40),
    input_hashes JSONB, -- Hashes of datasets, prompts, etc.
    vintage_mode VARCHAR(20) CHECK (vintage_mode IN ('first_release', 'latest')),
    status VARCHAR(20) DEFAULT 'created' CHECK (status IN ('created', 'running', 'completed', 'failed', 'cancelled')),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Forecast tasks within a backtest run
CREATE TABLE forecast_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    manifest_id UUID NOT NULL REFERENCES manifests(id),
    country_code VARCHAR(3) NOT NULL,
    category VARCHAR(50) NOT NULL,
    target_indicator_id UUID NOT NULL REFERENCES indicators(id),
    target_period DATE NOT NULL,
    cutoff_ts TIMESTAMP WITH TIME ZONE NOT NULL, -- No data after this timestamp
    context_data JSONB, -- Historical data provided to models
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(manifest_id, country_code, category, target_period)
);

-- Model predictions
CREATE TABLE predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES forecast_tasks(id),
    model_id UUID NOT NULL REFERENCES models(id),
    prediction_value DECIMAL(20,6),
    prediction_unit VARCHAR(50),
    confidence DECIMAL(5,4), -- 0.0 to 1.0
    reasoning TEXT,
    raw_response JSONB, -- Full LLM response
    issued_ts TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processing_time_ms INTEGER,
    cost_usd DECIMAL(10,6),
    UNIQUE(task_id, model_id)
);

-- Ground truth actuals
CREATE TABLE actuals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_code VARCHAR(3) NOT NULL,
    indicator_id UUID NOT NULL REFERENCES indicators(id),
    target_period DATE NOT NULL,
    value DECIMAL(20,6) NOT NULL,
    unit VARCHAR(50),
    release_date DATE,
    vintage_date DATE NOT NULL,
    source_id UUID REFERENCES sources(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(country_code, indicator_id, target_period, vintage_date)
);

-- Evaluation results
CREATE TABLE evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_id UUID NOT NULL REFERENCES predictions(id),
    actual_id UUID NOT NULL REFERENCES actuals(id),
    
    -- Numerical metrics
    mae DECIMAL(20,6),
    rmse DECIMAL(20,6),
    mape DECIMAL(10,6),
    smape DECIMAL(10,6),
    directional_acc DECIMAL(3,2), -- 0.00 to 1.00
    
    -- Qualitative metrics
    coherence_score DECIMAL(5,2), -- 0.00 to 100.00
    data_relevance DECIMAL(5,2),
    logical_structure DECIMAL(5,2),
    economic_plausibility DECIMAL(5,2),
    
    -- Composite score
    score_composite DECIMAL(5,2),
    
    -- Metadata
    vintage_mode VARCHAR(20),
    evaluated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(prediction_id, actual_id, vintage_mode)
);

-- Audit log for governance
CREATE TABLE audits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL,
    actor_id UUID REFERENCES users(id),
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Performance indexes
CREATE INDEX idx_series_raw_country_date ON series_raw(country_code, date DESC);
CREATE INDEX idx_series_raw_indicator_date ON series_raw(indicator_id, date DESC);
CREATE INDEX idx_series_norm_series_raw_id ON series_norm(series_raw_id);
CREATE INDEX idx_predictions_task_model ON predictions(task_id, model_id);
CREATE INDEX idx_evaluations_prediction_id ON evaluations(prediction_id);
CREATE INDEX idx_evaluations_composite_score ON evaluations(score_composite DESC);
CREATE INDEX idx_actuals_country_indicator_period ON actuals(country_code, indicator_id, target_period);
CREATE INDEX idx_manifests_status_created ON manifests(status, created_at DESC);
CREATE INDEX idx_forecast_tasks_manifest_status ON forecast_tasks(manifest_id, status);

-- GIN indexes for JSONB fields
CREATE INDEX idx_indicators_aliases ON indicators USING GIN(aliases);
CREATE INDEX idx_indicators_metadata ON indicators USING GIN(metadata);
CREATE INDEX idx_manifests_config ON manifests USING GIN(config);
CREATE INDEX idx_predictions_raw_response ON predictions USING GIN(raw_response);

-- Composite indexes for leaderboard queries
CREATE INDEX idx_evaluations_leaderboard ON evaluations(vintage_mode, score_composite DESC, prediction_id);
CREATE INDEX idx_predictions_model_task ON predictions(model_id, task_id);

-- Row Level Security (RLS) policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations ENABLE ROW LEVEL SECURITY;

-- Users can only see their own data
CREATE POLICY users_own_data ON users FOR ALL USING (clerk_id = auth.jwt() ->> 'sub');
CREATE POLICY api_keys_own_data ON api_keys FOR ALL USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'));
CREATE POLICY manifests_own_data ON manifests FOR ALL USING (created_by IN (SELECT id FROM users WHERE clerk_id = auth.jwt() ->> 'sub'));

-- Public read access for reference data
CREATE POLICY public_read_sources ON sources FOR SELECT USING (true);
CREATE POLICY public_read_countries ON countries FOR SELECT USING (true);
CREATE POLICY public_read_indicators ON indicators FOR SELECT USING (true);
CREATE POLICY public_read_models ON models FOR SELECT USING (true);

-- Public read access for completed evaluations (leaderboard)
CREATE POLICY public_read_completed_evaluations ON evaluations FOR SELECT USING (
    prediction_id IN (
        SELECT p.id FROM predictions p 
        JOIN forecast_tasks ft ON p.task_id = ft.id 
        JOIN manifests m ON ft.manifest_id = m.id 
        WHERE m.status = 'completed'
    )
);

-- Functions for data integrity and business logic
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language plpgsql;

-- Trigger to update updated_at column
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate composite score
CREATE OR REPLACE FUNCTION calculate_composite_score(
    p_directional_acc DECIMAL,
    p_smape DECIMAL,
    p_coherence_score DECIMAL
) RETURNS DECIMAL AS $$
DECLARE
    normalized_acc DECIMAL;
    normalized_smape DECIMAL;
    normalized_coherence DECIMAL;
    composite DECIMAL;
BEGIN
    -- Normalize directional accuracy (already 0-1)
    normalized_acc = COALESCE(p_directional_acc, 0) * 100;
    
    -- Normalize sMAPE (lower is better, convert to 0-100 scale)
    normalized_smape = GREATEST(0, 100 - COALESCE(p_smape, 100));
    
    -- Normalize coherence (already 0-100)
    normalized_coherence = COALESCE(p_coherence_score, 0);
    
    -- Calculate composite: 60% numerical, 40% coherence
    composite = (0.6 * ((normalized_acc + normalized_smape) / 2)) + (0.4 * normalized_coherence);
    
    RETURN ROUND(composite, 2);
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-calculate composite score on evaluation insert/update
CREATE OR REPLACE FUNCTION auto_calculate_composite_score()
RETURNS TRIGGER AS $$
BEGIN
    NEW.score_composite = calculate_composite_score(
        NEW.directional_acc,
        NEW.smape,
        NEW.coherence_score
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER auto_composite_score BEFORE INSERT OR UPDATE ON evaluations
    FOR EACH ROW EXECUTE FUNCTION auto_calculate_composite_score();

-- Seed data for initial setup
INSERT INTO sources (name, domain, tier, license, terms_url) VALUES
('Trading Economics', 'tradingeconomics.com', 'C', 'Commercial', 'https://tradingeconomics.com/terms'),
('World Bank', 'worldbank.org', 'B', 'CC BY 4.0', 'https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets'),
('IMF', 'imf.org', 'B', 'CC BY-NC-SA 3.0', 'https://www.imf.org/external/terms.htm');

INSERT INTO countries (code, name, region, income_group) VALUES
('USA', 'United States', 'North America', 'High income'),
('BRA', 'Brazil', 'Latin America & Caribbean', 'Upper middle income'),
('IND', 'India', 'South Asia', 'Lower middle income'),
('CHN', 'China', 'East Asia & Pacific', 'Upper middle income'),
('DEU', 'Germany', 'Europe & Central Asia', 'High income'),
('JPN', 'Japan', 'East Asia & Pacific', 'High income'),
('GBR', 'United Kingdom', 'Europe & Central Asia', 'High income'),
('ZAF', 'South Africa', 'Sub-Saharan Africa', 'Upper middle income'),
('MEX', 'Mexico', 'Latin America & Caribbean', 'Upper middle income'),
('NGA', 'Nigeria', 'Sub-Saharan Africa', 'Lower middle income');

INSERT INTO indicators (symbol, name, category, unit_canonical, frequency, primary_rank) VALUES
-- Growth indicators
('GDP', 'Gross Domestic Product Growth', 'Growth', '% y/y', 'Quarterly', 0),
('INDPRO', 'Industrial Production Growth', 'Growth', '% y/y', 'Monthly', 1),
('EMP', 'Employment Growth', 'Growth', '% y/y', 'Monthly', 2),

-- Price indicators
('CPI', 'Consumer Price Index Inflation', 'Prices', '% y/y', 'Monthly', 0),
('CORE_CPI', 'Core CPI Inflation', 'Prices', '% y/y', 'Monthly', 1),
('PPI', 'Producer Price Index Inflation', 'Prices', '% y/y', 'Monthly', 2),

-- Money indicators
('POLICY_RATE', 'Central Bank Policy Rate', 'Money', '%', 'Monthly', 0),
('INTERBANK_3M', '3-Month Interbank Rate', 'Money', '%', 'Monthly', 1),
('BOND_10Y', '10-Year Government Bond Yield', 'Money', '%', 'Monthly', 2),

-- Trade indicators
('TRADE_BAL', 'Trade Balance', 'Trade', 'USD millions', 'Monthly', 0),
('EXPORTS', 'Exports', 'Trade', 'USD millions', 'Monthly', 1),
('IMPORTS', 'Imports', 'Trade', 'USD millions', 'Monthly', 1),

-- Sentiment indicators
('CONF_CONSUMER', 'Consumer Confidence Index', 'Sentiment', 'index', 'Monthly', 0),
('CONF_BUSINESS', 'Business Confidence Index', 'Sentiment', 'index', 'Monthly', 1),
('PMI_COMP', 'PMI Composite', 'Sentiment', 'index', 'Monthly', 2);

INSERT INTO models (name, vendor, version, model_type, context_limit, cost_per_token) VALUES
('GPT-4', 'OpenAI', '4.0', 'llm', 128000, 0.00003),
('Claude-3.5-Sonnet', 'Anthropic', '3.5', 'llm', 200000, 0.000015),
('Gemini-Pro', 'Google', '1.5', 'llm', 1000000, 0.000001),
('ARIMA', 'baseline', '1.0', 'baseline', NULL, 0);

-- Create views for common queries
CREATE VIEW v_latest_actuals AS
SELECT DISTINCT ON (country_code, indicator_id, target_period)
    a.*
FROM actuals a
ORDER BY country_code, indicator_id, target_period, vintage_date DESC;

CREATE VIEW v_leaderboard AS
SELECT 
    m.name as model_name,
    m.vendor,
    COUNT(e.id) as total_predictions,
    ROUND(AVG(e.score_composite), 2) as avg_composite_score,
    ROUND(AVG(e.directional_acc) * 100, 1) as avg_directional_acc_pct,
    ROUND(AVG(e.smape), 2) as avg_smape,
    ROUND(AVG(e.coherence_score), 1) as avg_coherence_score,
    COUNT(CASE WHEN e.directional_acc = 1 THEN 1 END) as correct_direction_count
FROM evaluations e
JOIN predictions p ON e.prediction_id = p.id
JOIN models m ON p.model_id = m.id
JOIN forecast_tasks ft ON p.task_id = ft.id
JOIN manifests mn ON ft.manifest_id = mn.id
WHERE mn.status = 'completed'
    AND e.vintage_mode = 'first_release'
GROUP BY m.id, m.name, m.vendor
ORDER BY avg_composite_score DESC;

-- Comments for documentation
COMMENT ON TABLE series_raw IS 'Raw time series data with full provenance and vintage tracking';
COMMENT ON TABLE series_norm IS 'Normalized time series with unit conversions and quality flags';
COMMENT ON TABLE manifests IS 'Immutable backtesting run configurations with audit hashes';
COMMENT ON TABLE predictions IS 'LLM and baseline model forecasts with reasoning and metadata';
COMMENT ON TABLE evaluations IS 'Multi-dimensional scoring results for predictions vs actuals';
COMMENT ON COLUMN evaluations.score_composite IS 'Weighted composite score: 60% numerical accuracy + 40% coherence';
COMMENT ON VIEW v_leaderboard IS 'Global model performance ranking across all completed backtests';