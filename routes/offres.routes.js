const express = require('express');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const pool = require('../db');
const fetch = require('node-fetch');
const FormData = require('form-data');

const router = express.Router();

// API endpoints
const FILES_ENDPOINT = 'https://be.appeloffres.net/api/files/tender';

// Fichier Excel pour stocker les promoteurs
const PROMOTERS_FILE = path.join(__dirname, '..', 'data', 'promoters.json');

// Helper pour parser JSON
function safeJsonParse(value, defaultValue = []) {
  if (!value) return defaultValue;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return defaultValue;
  }
}

// Helper pour mettre la première lettre en majuscule
function capitalizeFirstLetter(text) {
  if (!text || typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (trimmed.length === 0) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

// Helper pour capitaliser le premier caractère et garder le reste tel quel
function capitalizeFirst(text) {
  if (!text || typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (trimmed.length === 0) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

// Charger les promoteurs depuis le fichier
function loadPromoters() {
  try {
    if (fs.existsSync(PROMOTERS_FILE)) {
      const data = fs.readFileSync(PROMOTERS_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('[PROMOTERS] Erreur lecture fichier:', e.message);
  }
  return {};
}

// Sauvegarder les promoteurs dans le fichier
function savePromoters(promoters) {
  try {
    const dir = path.dirname(PROMOTERS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(PROMOTERS_FILE, JSON.stringify(promoters, null, 2));
    console.log('[PROMOTERS] Fichier sauvegardé:', PROMOTERS_FILE);
  } catch (e) {
    console.error('[PROMOTERS] Erreur sauvegarde:', e.message);
  }
}

// ========================================
// FONCTION: Télécharger PDF et uploader à appeloffres.net
// Retourne l'URL S3 ou null si échec
// ========================================
async function uploadPdfToApi(pdfUrl, reference, accessToken) {
  try {
    if (!pdfUrl) {
      console.log(`[PDF] Pas d'URL PDF pour ${reference}`);
      return null;
    }

    console.log(`[PDF] Téléchargement: ${pdfUrl}`);

    // 1. Télécharger le PDF depuis BOAMP
    const pdfResponse = await fetch(pdfUrl, { timeout: 30000 });

    if (!pdfResponse.ok) {
      console.error(`[PDF] Échec téléchargement: ${pdfResponse.status}`);
      return null;
    }

    const pdfBuffer = await pdfResponse.buffer();
    console.log(`[PDF] Téléchargé: ${pdfBuffer.length} bytes`);

    // 2. Créer le FormData pour l'upload
    const formData = new FormData();
    formData.append('file', pdfBuffer, {
      filename: `${reference}.pdf`,
      contentType: 'application/pdf'
    });

    // 3. Envoyer à /files/tender
    console.log(`[PDF] Upload vers: ${FILES_ENDPOINT}`);

    const uploadResponse = await fetch(FILES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        ...formData.getHeaders()
      },
      body: formData
    });

    const uploadText = await uploadResponse.text();
    console.log(`[PDF] Upload status: ${uploadResponse.status}`);
    console.log(`[PDF] Upload response: ${uploadText}`);

    if (uploadResponse.ok) {
      const uploadResult = JSON.parse(uploadText);
      // L'API retourne l'URL S3 complète
      const s3FullUrl = uploadResult.url || uploadResult.fileUrl || uploadResult.path || uploadResult.filename;
      console.log(`[PDF] URL S3 complète: ${s3FullUrl}`);

      // Extraire le chemin "26/01/073003-e9470b.pdf" de l'URL S3
      // URL: https://s3.../tender-s3-prod/26/01/073003-e9470b.pdf?params...
      let s3Path = s3FullUrl;

      // Enlever les query params (?...)
      if (s3Path.includes('?')) {
        s3Path = s3Path.split('?')[0];
      }

      // Extraire le chemin après "tender-s3-prod/"
      if (s3Path.includes('tender-s3-prod/')) {
        s3Path = s3Path.split('tender-s3-prod/')[1];
      }

      console.log(`[PDF] Chemin image: ${s3Path}`);
      return s3Path;
    }

    console.error(`[PDF] Échec upload: ${uploadText}`);
    return null;

  } catch (error) {
    console.error(`[PDF] Erreur:`, error.message);
    return null;
  }
}

// Route pour lancer le scraping BOAMP
router.post('/scrape', async (req, res) => {
  const { dateDebut, dateFin } = req.body;

  if (!dateDebut || !dateFin) {
    return res.status(400).json({ error: 'Les dates de debut et fin sont requises' });
  }

  const scriptPath = path.join(__dirname, '..', 'scripts', 'boamp.py');
  const python = spawn('python3', [scriptPath, dateDebut, dateFin]);

  let dataString = '';
  let errorString = '';

  python.stdout.on('data', (data) => {
    dataString += data.toString();
  });

  python.stderr.on('data', (data) => {
    errorString += data.toString();
    console.log('BOAMP:', data.toString());
  });

  python.on('close', async (code) => {
    if (code !== 0) {
      return res.status(500).json({
        error: 'Erreur lors du scraping',
        details: errorString
      });
    }

    try {
      const result = JSON.parse(dataString);
      const savedCount = await saveOffresToDB(result.results);
      console.log(`${savedCount} offres sauvegardees en BDD`);

      res.json({
        ...result,
        savedCount
      });
    } catch (e) {
      res.status(500).json({
        error: 'Erreur de parsing des resultats',
        raw: dataString
      });
    }
  });
});

// Route pour lancer le scraping TUNEPS
router.post('/scrape-tuneps', async (req, res) => {
  const { dateDebut, dateFin } = req.body;

  if (!dateDebut || !dateFin) {
    return res.status(400).json({ error: 'Les dates de debut et fin sont requises' });
  }

  const scriptPath = path.join(__dirname, '..', 'scripts', 'tuneps_consulation.py');
  const python = spawn('python3', [scriptPath, dateDebut, dateFin]);

  let dataString = '';
  let errorString = '';

  python.stdout.on('data', (data) => {
    dataString += data.toString();
  });

  python.stderr.on('data', (data) => {
    errorString += data.toString();
    console.log('TUNEPS:', data.toString());
  });

  python.on('close', async (code) => {
    if (code !== 0) {
      return res.status(500).json({
        error: 'Erreur lors du scraping TUNEPS',
        details: errorString
      });
    }

    try {
      const result = JSON.parse(dataString);
      const savedCount = await saveOffresToDB(result.results);
      console.log(`${savedCount} offres TUNEPS sauvegardees en BDD`);

      res.json({
        ...result,
        savedCount
      });
    } catch (e) {
      res.status(500).json({
        error: 'Erreur de parsing des resultats TUNEPS',
        raw: dataString
      });
    }
  });
});

// Route pour recuperer les offres avec pagination
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const source = req.query.source; // Filtrage par source

    let countQuery = 'SELECT COUNT(*) FROM offres';
    let selectQuery = 'SELECT * FROM offres';
    let queryParams = [];
    
    // Ajouter le filtrage par source si spécifié
    if (source) {
      countQuery += ' WHERE source_type = $1';
      selectQuery += ' WHERE source_type = $1';
      queryParams.push(source);
    }
    
    selectQuery += ' ORDER BY publication_date DESC LIMIT $' + (queryParams.length + 1) + ' OFFSET $' + (queryParams.length + 2);
    queryParams.push(limit, offset);

    const countResult = await pool.query(countQuery, source ? [source] : []);
    const total = parseInt(countResult.rows[0].count);

    const result = await pool.query(selectQuery, queryParams);

    res.json({
      offres: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Erreur recuperation offres:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour recuperer les offres validees avec pagination
router.get('/validees', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const source = req.query.source; // Filtrage par source

    let countQuery = 'SELECT COUNT(*) FROM offres_validees';
    let selectQuery = 'SELECT * FROM offres_validees';
    let queryParams = [];
    
    // Ajouter le filtrage par source si spécifié
    if (source) {
      countQuery += ' WHERE source_type = $1';
      selectQuery += ' WHERE source_type = $1';
      queryParams.push(source);
    }
    
    selectQuery += ' ORDER BY validated_at DESC LIMIT $' + (queryParams.length + 1) + ' OFFSET $' + (queryParams.length + 2);
    queryParams.push(limit, offset);

    const countResult = await pool.query(countQuery, source ? [source] : []);
    const total = parseInt(countResult.rows[0].count);

    const result = await pool.query(selectQuery, queryParams);

    res.json({
      offres: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Erreur recuperation offres validees:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour recuperer les comptes
router.get('/comptes', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, nom, email, description FROM comptes WHERE actif = true ORDER BY nom');
    res.json(result.rows);
  } catch (error) {
    console.error('Erreur recuperation comptes:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour assigner des offres
router.post('/assign', async (req, res) => {
  try {
    const { offreIds, userId } = req.body;

    if (!offreIds || !offreIds.length || !userId) {
      return res.status(400).json({ error: 'offreIds et userId sont requis' });
    }

    // Récupérer le compte
    const compteResult = await pool.query(
      'SELECT id, nom, email, password, description FROM comptes WHERE id = $1 AND actif = true',
      [userId]
    );

    if (compteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Compte non trouvé' });
    }

    const compte = compteResult.rows[0];

    // ========================================
    // AUTHENTIFICATION (token réutilisé pour tout)
    // ========================================
    console.log(`[LOGIN] Authentification avec: ${compte.email}`);

    const authResponse = await fetch('https://be.appeloffres.net/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: compte.email,
        password: compte.password
      })
    });

    if (!authResponse.ok) {
      const authError = await authResponse.text();
      console.error(`[LOGIN] Échec pour ${compte.email}:`, authError);
      return res.status(401).json({
        error: `Échec authentification API externe pour ${compte.nom}`,
        details: authError
      });
    }

    const authData = await authResponse.json();
    const accessToken = authData.token || authData.accessToken || authData.access_token;

    if (!accessToken) {
      return res.status(401).json({
        error: 'Token non reçu de l\'API externe',
        response: authData
      });
    }

    console.log(`[LOGIN] Authentification réussie pour ${compte.nom}`);

    // ========================================
    // ENVOI DES OFFRES (réutilisation du même token)
    // ========================================
    const offresResult = await pool.query(
      'SELECT * FROM offres WHERE id = ANY($1)',
      [offreIds]
    );

    const assignmentResults = [];

    for (const offre of offresResult.rows) {
      try {
        console.log(`[TENDER] Traitement: ${offre.title}`);

        // ========================================
        // PROMOTEUR (acheteur BOAMP - charger ou créer)
        // ========================================
        const rawPromoterName = offre.promoter_name || 'Acheteur BOAMP';
        const promoterName = capitalizeFirst(rawPromoterName);
        const promoterId = await getOrCreatePromoter(promoterName, accessToken);
        if (!promoterId) {
          console.error(`[TENDER] Impossible de créer le promoteur pour: ${promoterName}`);
          assignmentResults.push({
            offre: offre.title,
            status: 'error',
            error: 'Impossible de créer le promoteur'
          });
          continue;
        }

        // Formater les dates en ISO string
        const formatDate = (date) => {
          if (!date) return null;
          if (typeof date === 'string') return date;
          if (date instanceof Date) return date.toISOString();
          return null;
        };

        // ========================================
        // UPLOAD PDF SI DISPONIBLE
        // ========================================
        let imageToUse = 'default.jpg';

        if (offre.pdf_url) {
          console.log(`[TENDER] PDF URL trouvée: ${offre.pdf_url}`);
          const s3Path = await uploadPdfToApi(offre.pdf_url, offre.source_id, accessToken);
          if (s3Path) {
            // Utiliser le chemin complet retourné (ex: "26/01/073003-e9470b.pdf")
            imageToUse = s3Path;
            console.log(`[TENDER] Image à utiliser: ${imageToUse}`);
          }
        }

        const parsedImages = [imageToUse];
        const parsedBatches = safeJsonParse(offre.batches, []);
        const parsedAddresses = safeJsonParse(offre.addresses, []);

        // Dates
        const publicationDate = formatDate(offre.publication_date);
        const expirationDate = formatDate(offre.expiration_date);
        const startBiddingDate = formatDate(offre.start_bidding_date) || publicationDate;

        // Si pas de date limite (avis_id = 8 attribution), ne pas mettre de dates limites
        const hasExpiration = !!offre.expiration_date;
        const openingBidsDate = hasExpiration ? (formatDate(offre.opening_bids_date) || expirationDate) : null;

        // Description (sans URL)
        const descriptionText = capitalizeFirst(offre.description || '');

        // Retrait du cahier des charges = URL BOAMP
        const specsAddress = offre.url || 'En ligne';

        // Log pour debug
        console.log(`[TENDER] Date limite trouvée: ${hasExpiration}, avis_id: ${offre.avis_id}`);

        // Déterminer le currencyId selon la source
        // BOAMP (France) = 4 (Euro), TUNEPS (Tunisie) = 111 (Dinar Tunisien)
        const isTuneps = offre.source_type === 'TUNEPS';
        const currencyId = isTuneps ? 111 : 4;
        const countryId = isTuneps ? "219" : "70";

        // Construire le tender (IDs depuis la BDD - définis par Python)
        const tenderData = {
          title: capitalizeFirst(offre.title),
          description: descriptionText,
          publicationDate: publicationDate,
          startBiddingDate: startBiddingDate,
          expirationDate: hasExpiration ? expirationDate : null,
          openingBidsDate: openingBidsDate,

          // IDs depuis la BDD
          reference: offre.source_id,
          avisId: offre.avis_id,
          sourceId: offre.api_source_id,
          promoterId: parseInt(promoterId),
          currencyId: currencyId,

          // Paramètres
          type: offre.type,
          nature: offre.nature,
          isEnabled: offre.is_enabled !== false,
          isMultiCurrency: offre.is_multi_currency || false,

          // Prix et validité
          specificationsPrice: offre.specifications_price || '0',
          offerValidityPeriode: 0,

          // Sources
          specificationsReceivingAddress: specsAddress,
          fundingSourceType: 'national',
          fundingSource: 'national',

          // Données structurées
          images: parsedImages,
          batches: parsedBatches,
          addresses: parsedAddresses
        };

        console.log(`[TENDER] Envoi: sourceId=${tenderData.sourceId}, avisId=${tenderData.avisId}, promoterId=${tenderData.promoterId}`);
        console.log(`[TENDER] Data:`, JSON.stringify(tenderData, null, 2));

        // Envoi avec le MÊME token
        const tenderResponse = await fetch('https://be.appeloffres.net/api/tender', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify(tenderData)
        });

        const responseText = await tenderResponse.text();
        console.log(`[TENDER] Response status: ${tenderResponse.status}`);
        console.log(`[TENDER] Response body: ${responseText}`);

        if (tenderResponse.ok) {
          const result = JSON.parse(responseText);

          // Sauvegarder dans offres_validees
          await pool.query(
            `INSERT INTO offres_validees (source_id, source_type, title, promoter_name, reference_number, region, tender_id, compte_id, compte_nom)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (source_id) DO UPDATE SET
               source_type = EXCLUDED.source_type,
               reference_number = EXCLUDED.reference_number,
               region = EXCLUDED.region,
               tender_id = EXCLUDED.tender_id,
               compte_id = EXCLUDED.compte_id,
               compte_nom = EXCLUDED.compte_nom,
               validated_at = CURRENT_TIMESTAMP`,
            [offre.source_id, offre.source_type, offre.title, offre.promoter_name, offre.reference_number, offre.region, result.id, compte.id, compte.nom]
          );

          // Supprimer de la table offres (en attente)
          await pool.query('DELETE FROM offres WHERE source_id = $1', [offre.source_id]);

          console.log(`[TENDER] Validé et déplacé vers offres_validees: ${offre.source_id}`);

          assignmentResults.push({
            offre: offre.title,
            status: 'success',
            tenderId: result.id
          });
        } else {
          console.error(`[TENDER] Erreur pour ${offre.title}:`, responseText);
          assignmentResults.push({
            offre: offre.title,
            status: 'error',
            error: responseText
          });
        }

      } catch (apiError) {
        console.error(`[ERROR] ${offre.title}:`, apiError.message);
        assignmentResults.push({
          offre: offre.title,
          status: 'error',
          error: apiError.message
        });
      }
    }

    const successCount = assignmentResults.filter(r => r.status === 'success').length;

    console.log(`[RESULTAT] ${successCount}/${offresResult.rows.length} offres envoyées via ${compte.nom}`);

    res.json({
      success: true,
      message: `${successCount}/${offresResult.rows.length} offres envoyées via ${compte.nom}`,
      recipient: compte.email,
      results: assignmentResults
    });

  } catch (error) {
    console.error('[ERROR] Erreur envoi offres:', error);
    res.status(500).json({ error: 'Erreur serveur', details: error.message });
  }
});

// Route pour supprimer toutes les offres
router.delete('/', async (req, res) => {
  try {
    await pool.query('DELETE FROM offres');
    res.json({ message: 'Toutes les offres ont ete supprimees' });
  } catch (error) {
    console.error('Erreur suppression offres:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour obtenir une offre par ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM offres WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Offre non trouvee' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erreur recuperation offre:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour voir les promoteurs enregistrés
router.get('/promoters/list', async (req, res) => {
  const promoters = loadPromoters();
  res.json(promoters);
});

// ========================================
// FONCTION: Sauvegarder les offres en BDD
// ========================================
async function saveOffresToDB(offres) {
  let savedCount = 0;

  for (const offre of offres) {
    try {
      await pool.query(
        `INSERT INTO offres (
          source_id, source_type, avis_id, api_source_id,
          title, description, publication_date, start_bidding_date,
          expiration_date, opening_bids_date, type, nature, is_enabled,
          is_multi_currency, specifications_price, specifications_receiving_address,
          offer_validity_periode, funding_source_type, funding_source,
          images, batches, addresses, url, pdf_url, promoter_name,
          reference_number, region
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27)
        ON CONFLICT (source_id) DO UPDATE SET
          source_type = EXCLUDED.source_type,
          avis_id = EXCLUDED.avis_id,
          api_source_id = EXCLUDED.api_source_id,
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          publication_date = EXCLUDED.publication_date,
          start_bidding_date = EXCLUDED.start_bidding_date,
          expiration_date = EXCLUDED.expiration_date,
          opening_bids_date = EXCLUDED.opening_bids_date,
          type = EXCLUDED.type,
          nature = EXCLUDED.nature,
          is_enabled = EXCLUDED.is_enabled,
          is_multi_currency = EXCLUDED.is_multi_currency,
          specifications_price = EXCLUDED.specifications_price,
          specifications_receiving_address = EXCLUDED.specifications_receiving_address,
          offer_validity_periode = EXCLUDED.offer_validity_periode,
          funding_source_type = EXCLUDED.funding_source_type,
          funding_source = EXCLUDED.funding_source,
          images = EXCLUDED.images,
          batches = EXCLUDED.batches,
          addresses = EXCLUDED.addresses,
          url = EXCLUDED.url,
          pdf_url = EXCLUDED.pdf_url,
          promoter_name = EXCLUDED.promoter_name,
          reference_number = EXCLUDED.reference_number,
          region = EXCLUDED.region`,
        [
          offre.source_id,
          offre.source_type || 'BOAMP',
          offre.avis_id,
          offre.api_source_id,
          offre.title,
          offre.description,
          offre.publication_date || null,
          offre.start_bidding_date || null,
          offre.expiration_date || null,
          offre.opening_bids_date || null,
          offre.type,
          offre.nature,
          offre.is_enabled,
          offre.is_multi_currency,
          offre.specifications_price || '0',
          offre.specifications_receiving_address || 'En ligne',
          offre.offer_validity_periode || 30,
          offre.funding_source_type,
          offre.funding_source,
          JSON.stringify(offre.images || ['default.jpg']),
          JSON.stringify(offre.batches || []),
          JSON.stringify(offre.addresses || []),
          offre.url || null,
          offre.pdf_url || null,
          offre.promoter_name || 'Acheteur BOAMP',
          offre.reference_number || null,
          offre.region || null
        ]
      );
      savedCount++;
    } catch (dbError) {
      console.error('Erreur insertion offre:', dbError.message);
    }
  }

  return savedCount;
}

// ========================================
// FONCTION: Obtenir ou créer un promoteur (acheteur BOAMP)
// Charge depuis fichier, crée si pas trouvé, sauvegarde l'ID
// ========================================
async function getOrCreatePromoter(promoterName, accessToken) {
  try {
    // Charger les promoteurs existants
    const promoters = loadPromoters();

    // Clé unique basée sur le nom de l'acheteur (normalisé)
    const promoterKey = promoterName.toLowerCase().trim().replace(/\s+/g, '_');

    // Vérifier si le promoteur existe déjà
    if (promoters[promoterKey]) {
      console.log(`[PROMOTER] Trouvé dans le fichier: ${promoterName} (ID: ${promoters[promoterKey].id})`);
      return promoters[promoterKey].id;
    }

    // Créer un nouveau promoteur
    console.log(`[PROMOTER] Création promoteur pour: ${promoterName}`);

    const uniqueEmail = `boamp_${Date.now()}@appeloffres.net`;

    const createData = {
      name: promoterName,
      companyName: promoterName,
      email: uniqueEmail,
      phone: '+33000000000',
      address: {
        countryId: "70"  // France (string)
      },
      isActive: true
    };

    console.log(`[PROMOTER] Création avec email unique: ${uniqueEmail}`);

    const createResponse = await fetch('https://be.appeloffres.net/api/promoter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(createData)
    });

    const createText = await createResponse.text();
    console.log(`[PROMOTER] POST status: ${createResponse.status}`);
    console.log(`[PROMOTER] POST response: ${createText}`);

    if (createResponse.ok) {
      const newPromoter = JSON.parse(createText);
      console.log(`[PROMOTER] Créé avec ID: ${newPromoter.id}`);

      // Sauvegarder dans le fichier avec le nom de l'acheteur comme clé
      promoters[promoterKey] = {
        id: newPromoter.id,
        name: promoterName,
        promoterEmail: uniqueEmail,
        createdAt: new Date().toISOString()
      };
      savePromoters(promoters);

      return newPromoter.id;
    }

    console.error(`[PROMOTER] Échec création: ${createText}`);
    return null;
  } catch (error) {
    console.error(`[PROMOTER] Erreur:`, error.message);
    return null;
  }
}

module.exports = router;
