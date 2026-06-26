const express = require('express');
const { exec } = require('child_process');
const path = require('path');
const pool = require('../db');
const router = express.Router();

// Route pour extraire les données Tuneps
router.post('/extract', async (req, res) => {
  try {
    const { date } = req.body;
    
    if (!date) {
      return res.status(400).json({ error: 'Date requise (format: YYYY-MM-DD)' });
    }

    console.log(`🚀 Extraction Tuneps pour le ${date}...`);

    // Utiliser directement le script qui fonctionne
    const scriptPath = path.join(__dirname, '../scripts/tuneps_working_api.py');
    const command = `python3 "${scriptPath}" ${date} ${date}`;
    
    exec(command, { cwd: path.dirname(scriptPath) }, async (error, stdout, stderr) => {
      console.log('Command executed:', command);
      console.log('Stdout:', stdout);
      console.log('Stderr:', stderr);
      
      if (error) {
        console.error('Erreur exec:', error);
        return res.status(500).json({ 
          error: 'Erreur lors de l\'extraction',
          details: error.message 
        });
      }

      try {
        // Parser la sortie JSON du script Python
        const result = JSON.parse(stdout);
        const consultations = result.results || [];
        
        console.log(`📊 ${consultations.length} consultations extraites (SIMPLE)`);
        
        // Supprimer les anciennes offres TUNEPS avant d'ajouter les nouvelles
        await pool.query('DELETE FROM offres WHERE source_type = $1', ['TUNEPS']);
        console.log('🗑️ Anciennes offres TUNEPS supprimées');
        
        // Sauvegarder dans la base de données
        let saved = 0;
        for (const consultation of consultations) {
          try {
            await pool.query(`
              INSERT INTO offres (
                source_id, source_type, avis_id, api_source_id, currency_id,
                title, description, publication_date, start_bidding_date,
                expiration_date, opening_bids_date, type, nature, is_enabled,
                is_multi_currency, specifications_price, specifications_receiving_address,
                offer_validity_periode, funding_source_type, funding_source,
                images, batches, addresses, url, promoter_name, reference_number, region
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27)
              ON CONFLICT (source_id) DO UPDATE SET
                title = EXCLUDED.title,
                description = EXCLUDED.description,
                publication_date = EXCLUDED.publication_date,
                expiration_date = EXCLUDED.expiration_date,
                opening_bids_date = EXCLUDED.opening_bids_date,
                offer_validity_periode = EXCLUDED.offer_validity_periode,
                promoter_name = EXCLUDED.promoter_name,
                reference_number = EXCLUDED.reference_number,
                region = EXCLUDED.region
            `, [
              consultation.source_id,
              'TUNEPS',
              consultation.avis_id,
              consultation.api_source_id,
              consultation.currency_id,
              consultation.title,
              consultation.description,
              consultation.publication_date || null,
              consultation.start_bidding_date || null,
              consultation.expiration_date || null,
              consultation.opening_bids_date || null,
              consultation.type,
              consultation.nature,
              consultation.is_enabled,
              consultation.is_multi_currency,
              consultation.specifications_price,
              consultation.specifications_receiving_address,
              consultation.offer_validity_periode,
              consultation.funding_source_type,
              consultation.funding_source,
              JSON.stringify(consultation.images),
              JSON.stringify(consultation.batches),
              JSON.stringify(consultation.addresses),
              consultation.url,
              consultation.promoter_name,
              consultation.reference_number || '',
              consultation.region || ''
            ]);
            saved++;
          } catch (dbError) {
            console.error('Erreur insertion offre:', dbError.message);
          }
        }

        console.log(`💾 ${saved} offres TUNEPS sauvegardées en BDD`);

        res.json({
          success: true,
          message: `${saved} consultations extraites et sauvegardées`,
          total: consultations.length,
          date: date
        });

      } catch (parseError) {
        console.error('Erreur parsing:', parseError);
        console.error('Output reçu:', stdout);
        res.status(500).json({ 
          error: 'Erreur lors du traitement des données',
          details: parseError.message,
          output: stdout
        });
      }
    });

  } catch (error) {
    console.error('Erreur extraction:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;