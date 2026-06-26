-- Table users pour LOGIN (authentification)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table comptes pour ASSIGNATION (destinataires des offres avec credentials API externe)
CREATE TABLE IF NOT EXISTS comptes (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    description TEXT,
    actif BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table offres avec tous les IDs appeloffres.net
CREATE TABLE IF NOT EXISTS offres (
    id SERIAL PRIMARY KEY,
    source_id VARCHAR(100) UNIQUE NOT NULL,
    source_type VARCHAR(50),

    -- IDs appeloffres.net (depuis Python)
    avis_id INTEGER,
    api_source_id INTEGER,
    currency_id INTEGER,

    -- Données de l'offre
    title TEXT,
    description TEXT,
    publication_date TIMESTAMP,
    start_bidding_date TIMESTAMP,
    expiration_date TIMESTAMP,
    opening_bids_date TIMESTAMP,
    type VARCHAR(50),
    nature VARCHAR(50),
    is_enabled BOOLEAN,
    is_multi_currency BOOLEAN,
    specifications_price VARCHAR(50),
    specifications_receiving_address TEXT,
    offer_validity_periode INTEGER,
    cost_estimate_min DECIMAL,
    cost_estimate_max DECIMAL,
    funding_source_type VARCHAR(100),
    funding_source TEXT,

    -- Données structurées JSONB
    images JSONB,
    batches JSONB,
    addresses JSONB,
    url TEXT,
    pdf_url TEXT,
    promoter_name TEXT,
    reference_number VARCHAR(100),
    region VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index pour ameliorer les performances
CREATE INDEX IF NOT EXISTS idx_offres_publication_date ON offres(publication_date);
CREATE INDEX IF NOT EXISTS idx_offres_expiration_date ON offres(expiration_date);
CREATE INDEX IF NOT EXISTS idx_offres_type ON offres(type);

-- Table offres_validees pour stocker les offres envoyées avec succès
CREATE TABLE IF NOT EXISTS offres_validees (
    id SERIAL PRIMARY KEY,
    source_id VARCHAR(100) UNIQUE NOT NULL,
    source_type VARCHAR(50),
    title TEXT,
    promoter_name TEXT,
    reference_number VARCHAR(100),
    region VARCHAR(255),
    tender_id INTEGER,
    compte_id INTEGER REFERENCES comptes(id),
    compte_nom VARCHAR(255),
    validated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_offres_validees_source_id ON offres_validees(source_id);

-- Inserer l'administrateur pour LOGIN
INSERT INTO users (email, password, role) VALUES
('admin@tunipages.tn', 'Admin123', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Inserer les comptes pour ASSIGNATION avec credentials API externe
INSERT INTO comptes (nom, email, password, description) VALUES
('Oumayma Dahmani', 'oumayma.dahmani@tunipages.tn', 'Ah0F553KKu0A', 'Commercial'),
('Maryam Marmouch', 'maryam.marmouch@tunipages.tn', 'Marmouch2345!@', 'Commercial'),
('Marwa Aidoudi', 'marwa.aidoudi@tunipages.tn', 'lopMP@!#', 'Commercial'),
('Rabeb Gaaloul', 'rabeb.gaaloul@tunipages.tn', '8\J&k4ed8#', 'Commercial'),
('Rania Fathallah', 'rania.fathallah@tunipages.tn', '2F90WJZ7AN7g', 'Commercial'),
('Boutheina Maatallah', 'boutheina.maatallah@gmail.com', 'bouJAM84', 'Commercial'),
('Mariem Bousalem', 'mariem.bousalem@tunipages.tn', 'L96BhA6ODugl', 'Commercial')
ON CONFLICT (email) DO NOTHING;
