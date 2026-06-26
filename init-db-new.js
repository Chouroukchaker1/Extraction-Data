const pool = require('./db');

async function initDatabase() {
  try {
    // Supprimer les tables existantes
    await pool.query('DROP TABLE IF EXISTS comptes CASCADE');
    await pool.query('DROP TABLE IF EXISTS users CASCADE');
    await pool.query('DROP TABLE IF EXISTS offres CASCADE');
    
    console.log('Tables supprimées');
    // Créer la table users avec rôles
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Créer la table comptes pour l'assignation
    await pool.query(`
      CREATE TABLE IF NOT EXISTS comptes (
        id SERIAL PRIMARY KEY,
        nom VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        country_id INTEGER,
        departement VARCHAR(100),
        ville VARCHAR(100),
        description TEXT,
        actif BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Créer la table offres
    await pool.query(`
      CREATE TABLE IF NOT EXISTS offres (
        id SERIAL PRIMARY KEY,
        source_id VARCHAR(255) UNIQUE NOT NULL,
        source_type VARCHAR(50),
        avis_id VARCHAR(255),
        api_source_id VARCHAR(255),
        currency_id INTEGER,
        title VARCHAR(500),
        description TEXT,
        publication_date TIMESTAMP,
        start_bidding_date TIMESTAMP,
        expiration_date TIMESTAMP,
        opening_bids_date TIMESTAMP,
        type VARCHAR(50),
        nature VARCHAR(50),
        is_enabled BOOLEAN DEFAULT true,
        is_multi_currency BOOLEAN DEFAULT false,
        specifications_price VARCHAR(100),
        specifications_receiving_address TEXT,
        offer_validity_periode INTEGER,
        funding_source_type VARCHAR(100),
        funding_source VARCHAR(255),
        images JSONB,
        batches JSONB,
        addresses JSONB,
        url VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Insérer le super admin
    await pool.query(`
      INSERT INTO users (email, password, role) 
      VALUES ('chourouk.chaker@tunipages.tn', 'Admin123', 'admin') 
      ON CONFLICT (email) DO UPDATE SET role = 'admin'
    `);

    // Insérer les comptes d'assignation dans la table users
    const users = [
      { email: 'oumayma.dahmani@tunipages.tn', password: 'Ah0F553KKu0A' },
      { email: 'maryam.marmouch@tunipages.tn', password: 'Marmouch2345!@' },
      { email: 'marwa.aidoudi@tunipages.tn', password: 'lopMP@!#' },
      { email: 'rabeb.gaaloul@tunipages.tn', password: '8\\J&k4ed8#' },
      { email: 'rania.fathallah@tunipages.tn', password: '2F90WJZ7AN7g' },
      { email: 'boutheina.maatallah@gmail.com', password: 'bouJAM84' },
      { email: 'mariem.bousalem@tunipages.tn', password: 'L96BhA6ODugl' }
    ];

    for (const user of users) {
      await pool.query(
        'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING',
        [user.email, user.password, 'user']
      );
    }

    // Insérer les comptes dans la table comptes
    const comptes = [
      { nom: 'Oumayma Dahmani', email: 'oumayma.dahmani@tunipages.tn', password: 'Ah0F553KKu0A', description: 'Responsable projets' },
      { nom: 'Maryam Marmouch', email: 'maryam.marmouch@tunipages.tn', password: 'Marmouch2345!@', description: 'Chargée d\'affaires' },
      { nom: 'Marwa Aidoudi', email: 'marwa.aidoudi@tunipages.tn', password: 'lopMP@!#', description: 'Consultante' },
      { nom: 'Rabeb Gaaloul', email: 'rabeb.gaaloul@tunipages.tn', password: '8\\J&k4ed8#', description: 'Analyste' },
      { nom: 'Rania Fathallah', email: 'rania.fathallah@tunipages.tn', password: '2F90WJZ7AN7g', description: 'Coordinatrice' },
      { nom: 'Boutheina Maatallah', email: 'boutheina.maatallah@gmail.com', password: 'bouJAM84', description: 'Spécialiste' },
      { nom: 'Mariem Bousalem', email: 'mariem.bousalem@tunipages.tn', password: 'L96BhA6ODugl', description: 'Gestionnaire' }
    ];

    for (const compte of comptes) {
      await pool.query(
        'INSERT INTO comptes (nom, email, password, description) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING',
        [compte.nom, compte.email, compte.password, compte.description]
      );
    }

    console.log('Base de données initialisée avec succès');
    console.log('- Table users créée avec super admin et utilisateurs');
    console.log('- Table comptes créée avec les comptes d\'assignation');
    console.log('- Table offres créée pour les appels d\'offres');
    process.exit(0);
  } catch (error) {
    console.error('Erreur lors de l\'initialisation:', error);
    process.exit(1);
  }
}

initDatabase();