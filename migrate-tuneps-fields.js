const pool = require('./db');

async function addTunepsFields() {
  try {
    console.log('🔄 Ajout des nouveaux champs TUNEPS...');
    
    // Ajouter les nouvelles colonnes
    const alterQueries = [
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS reference_number VARCHAR(255)',
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS region VARCHAR(255)',
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS category VARCHAR(255)',
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS type_marche VARCHAR(255)',
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS ref_no VARCHAR(100)',
      'ALTER TABLE offres ADD COLUMN IF NOT EXISTS shop_no VARCHAR(100)',
      
      // Même chose pour offres_validees
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS reference_number VARCHAR(255)',
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS region VARCHAR(255)',
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS category VARCHAR(255)',
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS type_marche VARCHAR(255)',
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS ref_no VARCHAR(100)',
      'ALTER TABLE offres_validees ADD COLUMN IF NOT EXISTS shop_no VARCHAR(100)'
    ];
    
    for (const query of alterQueries) {
      await pool.query(query);
      console.log('✅', query);
    }
    
    console.log('🎉 Migration terminée avec succès !');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Erreur migration:', error);
    process.exit(1);
  }
}

addTunepsFields();