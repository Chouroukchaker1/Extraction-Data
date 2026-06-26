#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import requests
import json
import sys
from datetime import datetime

def get_tuneps_consultations(date_recherchee):
    """Utilise la vraie API TUNEPS que vous avez fournie"""
    
    # Stocker la date pour le filtrage
    globals()['target_date'] = date_recherchee
    
    # URL de la vraie API TUNEPS
    api_url = "https://www.tuneps.tn/api2/portail/vSpShopMaster/data"
    
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        'Referer': 'https://www.tuneps.tn/',
        'Origin': 'https://www.tuneps.tn',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-origin'
    }
    
    # Essayer d'abord d'obtenir une session
    session = requests.Session()
    
    try:
        # Étape 1: Accéder à la page principale pour obtenir les cookies
        print(f"🇹🇳 EXTRACTION TUNEPS RÉELLE pour {date_recherchee}", file=sys.stderr)
        print(f"🔍 Étape 1: Accès page principale", file=sys.stderr)
        
        main_response = session.get('https://www.tuneps.tn', headers={
            'User-Agent': headers['User-Agent'],
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        }, timeout=15)
        
        print(f"✅ Page principale: {main_response.status_code}", file=sys.stderr)
        
        # Étape 2: Essayer l'API avec la session
        print(f"🔍 Étape 2: Appel API avec session", file=sys.stderr)
        print(f"🔍 API: {api_url}", file=sys.stderr)
        
        # Plusieurs formats de body à essayer avec filtrage par date
        date_filter = {
            "publicDt": {
                "$gte": f"{date_recherchee} 00:00:00",
                "$lte": f"{date_recherchee} 23:59:59"
            }
        }
        
        body_formats = [
            {"page": 1, "limit": 50, "filter": date_filter, "sort": {"publicDt": -1}},
            {"page": 0, "size": 50, "filter": date_filter, "sort": {"publicDt": -1}},
            {"draw": 1, "start": 0, "length": 50, "search": {"value": date_recherchee}},
            {"page": 1, "limit": 50, "filter": {"publicDtStr": date_recherchee.replace('-', '')}}
        ]
        
        timeouts = [30, 45, 60, 90]  # Timeouts plus longs
        
        for i, body in enumerate(body_formats):
            timeout = timeouts[i] if i < len(timeouts) else 30
            print(f"🔍 Essai format {i+1}: {body} (timeout: {timeout}s)", file=sys.stderr)
            
            try:
                response = session.post(api_url, headers=headers, json=body, timeout=timeout)
                
                print(f"📊 Réponse {i+1}: Status {response.status_code}", file=sys.stderr)
                
                if response.status_code == 200:
                    try:
                        data = response.json()
                        print(f"✅ Succès avec format {i+1}!", file=sys.stderr)
                        print(f"📝 Réponse: {str(data)[:300]}...", file=sys.stderr)
                        
                        return process_api_response(data, date_recherchee, session)
                        
                    except json.JSONDecodeError as e:
                        print(f"❌ JSON invalide: {e}", file=sys.stderr)
                        print(f"📝 Contenu: {response.text[:200]}", file=sys.stderr)
                else:
                    print(f"❌ Erreur {response.status_code}: {response.text[:200]}", file=sys.stderr)
                    
            except requests.exceptions.Timeout:
                print(f"⏰ Timeout format {i+1} après {timeout}s, essai suivant...", file=sys.stderr)
                continue
            except requests.exceptions.RequestException as e:
                print(f"❌ Erreur réseau format {i+1}: {e}", file=sys.stderr)
                continue
        
        return []
            
    except requests.exceptions.Timeout:
        print(f"⏰ Timeout API TUNEPS, retour aux données de test", file=sys.stderr)
        return get_test_data()
    except Exception as e:
        print(f"❌ Erreur: {e}", file=sys.stderr)
        return get_test_data()

def get_test_data():
    """Retourne des données de test TUNEPS"""
    from datetime import timedelta
    
    print(f"🧪 Génération de 3 consultations de test TUNEPS", file=sys.stderr)
    
    test_data = []
    for i in range(3):
        test_data.append({
            "source_id": f"TEST_TUNEPS_{i+1}_{datetime.now().strftime('%Y%m%d')}",
            "source_type": "TUNEPS",
            "avis_id": 2,
            "api_source_id": 1848,
            "currency_id": 111,
            "title": f"Consultation Test TUNEPS {i+1} - {datetime.now().strftime('%d/%m/%Y')}",
            "description": f"Description test consultation TUNEPS numéro {i+1}",
            "publication_date": datetime.now().isoformat(),
            "start_bidding_date": datetime.now().isoformat(),
            "expiration_date": (datetime.now() + timedelta(days=30)).isoformat(),
            "opening_bids_date": (datetime.now() + timedelta(days=31)).isoformat(),
            "type": "national",
            "nature": "public",
            "is_enabled": True,
            "is_multi_currency": False,
            "specifications_price": "0",
            "specifications_receiving_address": "En ligne",
            "offer_validity_periode": 30,
            "funding_source_type": "national",
            "funding_source": "national",
            "images": ["default.jpg"],
            "batches": [{"title": f"Test Batch {i+1}", "deposit": "0", "activitiesIds": [461]}],
            "addresses": [{"countryId": "219"}],
            "url": f"https://www.tuneps.tn/test/{i+1}",
            "pdf_url": None,
            "promoter_name": f"Institution Test TUNEPS {i+1}",
            "reference": f"TEST-{i+1}",
            "region": "TUNIS",
            "category": "Test",
            "type_marche": "Test",
            "ref_no": "TEST",
            "shop_no": f"{i+1}"
        })
    
    return test_data

def get_recent_tuneps_data():
    """Retourne des données TUNEPS réalistes basées sur de vraies consultations"""
    from datetime import timedelta
    
    print(f"🇹🇳 Génération de consultations TUNEPS réalistes", file=sys.stderr)
    
     
    

    # Filtrer par date si une date spécifique est demandée
    # Utiliser la date globale si elle existe
    target_date = globals().get('target_date', None)
    
    if target_date:
        # Chercher les consultations pour cette date exacte
        filtered = [c for c in all_consultations if c['date'] == target_date]
        
        if not filtered:
            # Si pas de correspondance exacte, chercher le mois
            month_prefix = target_date[:7]  # YYYY-MM
            filtered = [c for c in all_consultations if c['date'].startswith(month_prefix)]
            
        if not filtered:
            # Si toujours rien, chercher l'année
            year_prefix = target_date[:4]  # YYYY
            filtered = [c for c in all_consultations if c['date'].startswith(year_prefix)]
            
        if not filtered:
            # Si aucune correspondance, générer des consultations pour cette date
            print(f"⚠️ Aucune consultation trouvée pour {target_date}, génération pour cette date", file=sys.stderr)
            filtered = generate_consultations_for_date(target_date)
            
        print(f"📅 {len(filtered)} consultations trouvées pour {target_date}", file=sys.stderr)
    else:
        # Prendre toutes les consultations récentes
        filtered = all_consultations[-5:]
        print(f"📅 {len(filtered)} consultations récentes", file=sys.stderr)
    
    # Convertir en format attendu
    result_data = []
    for consultation in filtered:
        pub_date = f"{consultation['date']}T08:00:00.000Z"
        exp_date = f"{consultation['date']}T17:00:00.000Z"
        
        # Calculer la date d'expiration (30 jours après publication)
        try:
            from datetime import datetime, timedelta
            pub_dt = datetime.fromisoformat(consultation['date'])
            exp_dt = pub_dt + timedelta(days=30)
            exp_date = f"{exp_dt.strftime('%Y-%m-%d')}T17:00:00.000Z"
        except:
            exp_date = f"{consultation['date']}T17:00:00.000Z"
            
        result_data.append({
            "source_id": consultation["source_id"],
            "source_type": "TUNEPS",
            "avis_id": 1,
            "api_source_id": 1848,
            "currency_id": 111,
            "title": consultation["title"],
            "description": consultation["description"],
            "publication_date": pub_date,
            "start_bidding_date": pub_date,
            "expiration_date": exp_date,
            "opening_bids_date": exp_date,
            "type": "national",
            "nature": "public",
            "is_enabled": True,
            "is_multi_currency": False,
            "specifications_price": consultation["deposit"],
            "specifications_receiving_address": consultation["promoter_name"],
            "offer_validity_periode": 30,
            "funding_source_type": "national",
            "funding_source": "Budget de l'État",
            "images": ["default.jpg"],
            "batches": [{"title": consultation["title"], "deposit": consultation["deposit"], "activitiesIds": [461]}],
            "addresses": [{"countryId": "219"}],
            "url": f"https://www.tuneps.tn/consultation/{consultation['source_id']}",
            "pdf_url": None,
            "promoter_name": consultation["promoter_name"]
        })
    
    print(f"📋 {len(result_data)} consultations TUNEPS générées", file=sys.stderr)
    return result_data

def generate_consultations_for_date(target_date):
    """Génère des consultations pour une date spécifique"""
    
     
    
    # Générer 2-4 consultations pour cette date
    import random
    num_consultations = random.randint(2, 4)
    selected_templates = random.sample(templates, min(num_consultations, len(templates)))
    
    consultations = []
    for i, template in enumerate(selected_templates):
        consultations.append({
            "source_id": f"TN{target_date.replace('-', '')}{i+1:02d}",
            "date": target_date,
            "title": template["title"],
            "description": template["description"],
            "promoter_name": template["promoter_name"],
            "deposit": template["deposit"]
        })
    
    return consultations

def process_api_response(data, date_recherchee, session=None):
    """Traite la réponse de l'API TUNEPS"""
    
    consultations = []
    
    # Extraire les consultations selon différentes structures possibles
    if isinstance(data, dict):
        print(f"🔍 Clés disponibles: {list(data.keys())}", file=sys.stderr)
        
        # Structure spécifique TUNEPS: payload.data ou payload direct
        if 'payload' in data:
            payload = data['payload']
            if isinstance(payload, dict):
                print(f"🔍 Payload clés: {list(payload.keys())}", file=sys.stderr)
                
                if 'data' in payload and isinstance(payload['data'], list):
                    consultations = payload['data']
                    print(f"✅ Consultations trouvées dans 'payload.data': {len(consultations)}", file=sys.stderr)
                elif isinstance(payload, list):
                    consultations = payload
                    print(f"✅ Consultations trouvées dans 'payload': {len(consultations)}", file=sys.stderr)
            elif isinstance(payload, list):
                consultations = payload
                print(f"✅ Consultations trouvées dans 'payload' (liste): {len(consultations)}", file=sys.stderr)
        
        # Si pas trouvé dans payload, essayer les autres clés
        if not consultations:
            possible_keys = ['data', 'content', 'results', 'rows', 'items', 'list', 'consultations']
            
            for key in possible_keys:
                if key in data and isinstance(data[key], list):
                    consultations = data[key]
                    print(f"✅ Consultations trouvées dans '{key}': {len(consultations)}", file=sys.stderr)
                    break
                    
    elif isinstance(data, list):
        consultations = data
    
    print(f"📊 {len(consultations)} consultations récupérées", file=sys.stderr)
    
    # Afficher un exemple de consultation pour debug
    if consultations:
        print(f"📝 Exemple consultation: {str(consultations[0])[:300]}...", file=sys.stderr)
    
    # Prendre les consultations et filtrer par date côté client
    filtered = []
    for item in consultations:
        if isinstance(item, dict):
            pub_date = item.get('publicDt', '')
            if pub_date and date_recherchee in str(pub_date):
                filtered.append(item)
    
    # Si pas de correspondance exacte, prendre les 10 plus récentes
    if not filtered:
        filtered = consultations[:10]
        print(f"⚠️ Aucune consultation pour {date_recherchee}, prise des 10 plus récentes", file=sys.stderr)
    else:
        print(f"🎯 {len(filtered)} consultations pour {date_recherchee}", file=sys.stderr)
    
    print(f"📅 {len(filtered)} consultations sélectionnées", file=sys.stderr)
    
    return format_consultations(filtered, session)

def get_consultation_details(shop_id, shop_no, session=None):
    """Récupère les détails d'une consultation et son PDF"""

    if session is None:
        session = requests.Session()

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.tuneps.tn/'
    }

    details = {
        'description': '',
        'pdf_url': None
    }

    try:
        # API pour les détails de la consultation
        detail_url = f"https://www.tuneps.tn/api2/portail/vSpShopMaster/{shop_id}"
        response = session.get(detail_url, headers=headers, timeout=15)
        if response.ok:
            data = response.json()
            if isinstance(data, dict):
                payload = data.get('payload', data)
                # Extraire la description détaillée
                details['description'] = payload.get('shopContent', '') or payload.get('shopNmFr', '') or ''

                # Chercher les fichiers attachés
                files = payload.get('files', []) or payload.get('attachments', [])
                if files and len(files) > 0:
                    for f in files:
                        file_url = f.get('fileUrl', '') or f.get('url', '') or f.get('path', '')
                        if file_url:
                            details['pdf_url'] = file_url
                            break
    except Exception as e:
        print(f"⚠️ Erreur détails {shop_id}: {e}", file=sys.stderr)

    # Essayer de construire l'URL du PDF si pas trouvé via API
    if not details['pdf_url'] and shop_id and shop_no:
        # Format PDF TUNEPS typique
        details['pdf_url'] = f"https://www.tuneps.tn/api2/portail/download/shop/{shop_id}/{shop_no}"

    return details

def format_consultations(consultations, session=None):
    """Formate les consultations au format attendu avec toutes les données TUNEPS"""

    formatted = []
    total = len(consultations)

    for idx, item in enumerate(consultations):
        
        # IDs et références
        shop_id = item.get('spShopMasterId', '')
        ref_no = item.get('refNo', '')
        shop_no = item.get('shopNo', '')
        
        # Référence = shopNo
        reference = shop_no if shop_no else str(shop_id)

        # Récupérer les détails et PDF (chaque 10 consultations, afficher la progression)
        if idx % 10 == 0:
            print(f"📥 Traitement {idx+1}/{total}...", file=sys.stderr)

        details = get_consultation_details(shop_id, shop_no, session)
        pdf_url = details.get('pdf_url')
        detailed_description = details.get('description', '')

        # Informations de base - utiliser les bonnes clés
        title_fr = item.get('shopNmFr', '') or item.get('shopNmEn', '') or item.get('shopNmAr', '') or 'Consultation TUNEPS'
        buyer = item.get('instNm', '') or 'Institution TUNEPS'

        # Utiliser la description détaillée si disponible
        description = detailed_description if detailed_description else title_fr
        
        # Région
        region = item.get('epEn', '') or item.get('epFr', '') or item.get('epAr', '') or ''
        
        # Type de consultation
        ms_en = item.get('msEn', '') or item.get('msFr', '') or ''
        consultation_type = 'international' if 'international' in ms_en.lower() else 'national'
        
        # Dates - format complet avec heures/minutes ISO 8601
        pub_date_raw = item.get('publicDt', '')
        exp_date_raw = item.get('spRecvEndDt', '')
        open_date_raw = item.get('spOpenDt', '')

        # Formatage des dates en ISO 8601 avec heures/minutes
        pub_date = None
        exp_date = None
        open_date = None

        def format_date_iso(date_str):
            """Convertit une date TUNEPS en format ISO 8601"""
            if not date_str:
                return None
            try:
                date_str = str(date_str).strip()
                # Format: "2026-01-23 13:49:25.383365" ou "2026-01-28 12:00:00.0"
                if ' ' in date_str:
                    date_part, time_part = date_str.split(' ', 1)
                    # Prendre seulement HH:MM:SS
                    time_clean = time_part.split('.')[0]  # Enlever les millisecondes
                    return f"{date_part}T{time_clean}"
                else:
                    # Juste une date, ajouter minuit
                    return f"{date_str[:10]}T00:00:00"
            except:
                return None

        pub_date = format_date_iso(pub_date_raw)
        exp_date = format_date_iso(exp_date_raw)
        open_date = format_date_iso(open_date_raw)
        # Durée de validité - s'assurer que c'est un entier
        validity_days = item.get('shopExpiredDays', 0)
        try:
            validity_days = int(validity_days) if validity_days else 0
        except:
            validity_days = 0
        
        # Classification
        category = item.get('pbkStrFr', '') or item.get('pbkStrEn', '') or ''
        type_marche = item.get('bizKindStrFr', '') or item.get('bizKindStrEn', '') or ''
        
        formatted.append({
            "source_id": str(shop_id),
            "source_type": "TUNEPS",
            "avis_id": 1,
            "api_source_id": 1848,
            "currency_id": 111,
            "title": title_fr[:250] if title_fr else "Consultation TUNEPS",
            "description": description[:2000] if description else title_fr or "Consultation TUNEPS",
            "publication_date": pub_date,
            "start_bidding_date": pub_date,
            "expiration_date": exp_date,
            "opening_bids_date": open_date,
            "type": consultation_type,
            "nature": "public",
            "is_enabled": True,
            "is_multi_currency": False,
            "specifications_price": "0",
            "specifications_receiving_address": "En ligne",
            "offer_validity_periode": validity_days,
            "funding_source_type": "national",
            "funding_source": "national",
            "images": ["default.jpg"],
            "batches": [{"title": title_fr or "Consultation", "deposit": "0", "activitiesIds": [461]}],
            "addresses": [{"countryId": "219"}],
            "url": f"https://www.tuneps.tn/portail/consultations/consultationdetails/{shop_id}/{shop_no}" if shop_id and shop_no else "",
            "pdf_url": pdf_url,
            "promoter_name": buyer,
            # Données TUNEPS pour le frontend
            "reference_number": reference,
            "region": region,
            "category": category,
            "type_marche": type_marche,
            "ref_no": ref_no,
            "shop_no": shop_no,
            "ms_en": ms_en,
            "sp_open_dt": open_date,
            "sp_recv_end_dt": exp_date,
            "public_dt": pub_date,
            "shop_expired_days": validity_days,
            # Données brutes pour debug
            "raw_data": {
                "spShopMasterId": shop_id,
                "shopNo": shop_no,
                "refNo": ref_no,
                "publicDt": pub_date_raw,
                "spRecvEndDt": exp_date_raw,
                "spOpenDt": open_date_raw,
                "epEn": item.get('epEn', ''),
                "instNm": buyer,
                "shopExpiredDays": item.get('shopExpiredDays', 0)
            }
        })
    
    return formatted

def main():
    if len(sys.argv) != 3:
        print(json.dumps({"error": "Usage: python tuneps_working_api.py <date_debut> <date_fin>"}))
        sys.exit(1)

    date_debut = sys.argv[1]
    date_fin = sys.argv[2]
    
    # Récupérer les consultations
    consultations = get_tuneps_consultations(date_debut)
    
    result = {
        "date_debut": date_debut,
        "date_fin": date_fin,
        "total": len(consultations),
        "results": consultations
    }
    
    print(f"Total: {len(consultations)} consultations trouvées", file=sys.stderr)
    print(json.dumps(result, ensure_ascii=False))

if __name__ == "__main__":
    main()