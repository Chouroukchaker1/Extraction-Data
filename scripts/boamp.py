#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Scraper BOAMP pour Tunipages
Extrait les annonces BOAMP et les formate pour appeloffres.net
"""

import requests
import json
import sys
from datetime import datetime

# ============================================================
# CONFIGURATION APPELOFFRES.NET
# ============================================================

# Source ID pour BOAMP sur appeloffres.net
SOURCE_ID_BOAMP = 1674

# URLs de base pour les PDFs BOAMP (2 formats selon le schéma)
# Schéma 3.x (PIAMP): https://www.boamp.fr/telechargements/FILES/PDF/{YEAR}/{MONTH}/{IDWEB}.pdf
# Autres schémas: https://www.boamp.fr/telechargements/PDF/{YEAR}/{FILENAME}/{IDWEB}.pdf
BOAMP_PDF_BASE_URL_PIAMP = "https://www.boamp.fr/telechargements/FILES/PDF"
BOAMP_PDF_BASE_URL_LEGACY = "https://www.boamp.fr/telechargements/PDF"

# Avis IDs
AVIS_ID_APPEL_OFFRES = 1      # Appel d'offres (avec date limite)
AVIS_ID_AVIS_ATTRIBUTION = 8  # Avis d'attribution (sans date limite)

# Country ID (70 = France)
COUNTRY_ID_FRANCE = 70


def format_date(date_str):
    """Formate une date au format ISO"""
    if not date_str:
        return None
    try:
        if "T" in str(date_str):
            return date_str
        return f"{date_str}T00:00:00.000Z"
    except:
        return None


def format_date_with_time(date_str):
    """Formate une date limite avec l'heure"""
    if not date_str:
        return None
    try:
        date_str = str(date_str)
        if "T" in date_str:
            return date_str
        return f"{date_str}T12:00:00.000Z"
    except:
        return None


def get_date_limite(record):
    """Extrait la date limite depuis le record BOAMP"""
    date_limite_fields = [
        "datelimitereponse",
        "datelimitereponsemapa",
        "datefindiffusion",
        "datelimiteremisecandidatures",
        "datelimiteremiseoffres"
    ]

    for field in date_limite_fields:
        if record.get(field):
            return record.get(field)

    return None


def transform_to_offre(record):
    """
    Transforme un enregistrement BOAMP vers le format appeloffres.net
    """
    # Type et nature
    nature_boamp = record.get("nature", "")
    offre_type = "international" if "international" in str(nature_boamp).lower() else "national"

    type_marche = record.get("typemarche", "")
    offre_nature = "prive" if "prive" in str(type_marche).lower() else "public"

    # Objet/titre
    objet = record.get("objet", "") or "Sans titre"
    title = objet[:250] if len(objet) > 250 else objet

    # Construire le batch (avec activitiesIds obligatoire)
    batches = [{
        "title": title,
        "deposit": "0",
        "activitiesIds": [461]  # Activité par défaut
    }]

    # Adresses au format appeloffres.net (countryId: "70" = France, pas de regionId)
    # countryId doit être une string
    addresses = [{
        "countryId": str(COUNTRY_ID_FRANCE)
    }]

    # Images (obligatoire)
    images = ["default.jpg"]

    # Dates
    publication_date = format_date(record.get("dateparution"))

    # Date limite
    date_limite = get_date_limite(record)
    expiration_date = format_date_with_time(date_limite)

    # Déterminer avisId selon la présence de date limite
    # 2 = Appel d'offres (avec date limite)
    # 8 = Avis d'attribution (sans date limite)
    avis_id = AVIS_ID_APPEL_OFFRES if date_limite else AVIS_ID_AVIS_ATTRIBUTION

    # URL
    id_web = record.get("idweb", "")
    url_detail = f"https://www.boamp.fr/avis/detail/{id_web}" if id_web else ""

    # Source ID unique (référence BOAMP)
    source_id = str(id_web) if id_web else str(int(datetime.now().timestamp()))

    # URL du PDF BOAMP - selon le schéma source
    # Schéma 3.x (PIAMP): /FILES/PDF/{YEAR}/{MONTH}/{IDWEB}.pdf
    # Autres schémas: /PDF/{YEAR}/{FILENAME}/{IDWEB}.pdf
    pdf_url = None
    if id_web:
        source_schema = record.get("source_schema", "")
        date_parution = record.get("dateparution", "")

        if date_parution:
            parts = date_parution.split("-")
            year = parts[0] if len(parts) >= 1 else ""
            month = parts[1] if len(parts) >= 2 else ""

            if year:
                # Schéma 3.x utilise le format PIAMP
                if source_schema and source_schema.startswith("3"):
                    if month:
                        pdf_url = f"{BOAMP_PDF_BASE_URL_PIAMP}/{year}/{month}/{id_web}.pdf"
                else:
                    # Ancien format avec filename
                    filename = record.get("filename", "")
                    if filename:
                        pdf_url = f"{BOAMP_PDF_BASE_URL_LEGACY}/{year}/{filename}/{id_web}.pdf"

    return {
        # Champ unique pour la BDD (pas de duplication)
        "source_id": source_id,
        "source_type": "BOAMP",

        # IDs appeloffres.net
        "avis_id": avis_id,
        "api_source_id": SOURCE_ID_BOAMP,
        # Pas de currency_id

        # Données de l'offre
        "title": title,
        "description": record.get("descripteurslibelles", "") or objet,
        "publication_date": publication_date,
        "start_bidding_date": publication_date,
        "expiration_date": expiration_date,
        "opening_bids_date": expiration_date,
        "type": offre_type,
        "nature": offre_nature,
        "is_enabled": True,
        "is_multi_currency": False,
        "specifications_price": "0",
        "specifications_receiving_address": "En ligne",
        "offer_validity_periode": 30,
        "funding_source_type": "national",
        "funding_source": record.get("nomacheteur", "") or "Budget national",

        # Données structurées (pas d'activitiesIds, pas de regionId)
        "images": images,
        "batches": batches,
        "addresses": addresses,
        "url": url_detail,

        # URL du PDF à télécharger et envoyer à appeloffres.net
        "pdf_url": pdf_url,

        # Nom de l'acheteur BOAMP (pour créer le promoteur)
        "promoter_name": record.get("nomacheteur", "") or "Acheteur BOAMP"
    }


def scrape_boamp(date_debut, date_fin):
    """
    Scrape les annonces BOAMP entre deux dates
    Évite les duplications en utilisant un set de source_ids
    """
    all_results = []
    seen_source_ids = set()  # Pour éviter les duplications
    offset = 0
    limit = 100

    base_url = "https://www.boamp.fr/api/explore/v2.1/catalog/datasets/boamp/records"

    print(f"Scraping BOAMP du {date_debut} au {date_fin}...", file=sys.stderr)

    while True:
        params = {
            "where": f"dateparution >= '{date_debut}' AND dateparution <= '{date_fin}'",
            "limit": limit,
            "offset": offset
        }

        try:
            response = requests.get(base_url, params=params, timeout=60)
            response.raise_for_status()

            data = response.json()

            if "results" not in data or len(data["results"]) == 0:
                break

            for record in data["results"]:
                offre = transform_to_offre(record)

                # Éviter les duplications
                if offre["source_id"] not in seen_source_ids:
                    seen_source_ids.add(offre["source_id"])
                    all_results.append(offre)

            print(f"Recupere {len(all_results)} annonces uniques...", file=sys.stderr)

            if len(data["results"]) < limit:
                break

            offset += limit

        except requests.exceptions.RequestException as e:
            print(f"Erreur lors du scraping: {e}", file=sys.stderr)
            return {"error": str(e), "results": []}

    print(f"Total: {len(all_results)} annonces uniques trouvees", file=sys.stderr)

    return {
        "date_debut": date_debut,
        "date_fin": date_fin,
        "total": len(all_results),
        "results": all_results
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(json.dumps({"error": "Usage: python boamp.py <date_debut> <date_fin>"}))
        sys.exit(1)

    date_debut = sys.argv[1]
    date_fin = sys.argv[2]

    result = scrape_boamp(date_debut, date_fin)
    print(json.dumps(result, ensure_ascii=False))
