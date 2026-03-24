---
description: Plan de travail - KidySafe Module Établissement & Transport (B2B) v2.0
---

# 🏗️ Plan de Travail — KidySafe School Module v2.0

**Date :** 18 Février 2026  
**Plateforme :** PWA Mobile First + Dashboard Desktop  
**Stack :** React + Tailwind CSS + Node.js + PostgreSQL

---

## 📋 Vue d'Ensemble des Phases

| Phase | Titre | Durée Estimée | Priorité |
|-------|-------|---------------|----------|
| 0 | Initialisation & Architecture | 1 jour | 🔴 Critique |
| 1 | Base de Données & Migrations SQL | 1 jour | 🔴 Critique |
| 2 | Backend API (Node.js) | 3 jours | 🔴 Critique |
| 3 | Scanner Universel (PWA Mobile) | 2 jours | 🔴 Critique |
| 4 | Dashboard Admin (Desktop) | 2 jours | 🟠 Haute |
| 5 | Logique Métier & Cas Flexibles | 1 jour | 🟠 Haute |
| 6 | Notifications Push | 1 jour | 🟡 Moyenne |
| 7 | Tests & Intégration | 2 jours | 🟠 Haute |
| 8 | Déploiement & Documentation | 1 jour | 🟡 Moyenne |

**Durée totale estimée : ~14 jours ouvrés**

---

## PHASE 0 — Initialisation & Architecture du Projet

### Objectif
Mettre en place la structure du projet, les outils de développement, et l'architecture des dossiers.

### Étapes

**0.1. Initialisation du projet React (Vite)**
```bash
npx create-vite@latest . --template react
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install react-router-dom axios react-qr-reader leaflet react-leaflet
npm install lucide-react
```

**0.2. Structure des dossiers**
```
kidysafe-school/
├── src/
│   ├── api/              # Appels API (axios)
│   ├── components/       # Composants réutilisables
│   │   ├── ui/           # Boutons, Cards, Badges
│   │   ├── scanner/      # Composants du scanner QR
│   │   └── dashboard/    # Composants du tableau de bord
│   ├── pages/
│   │   ├── admin/        # Dashboard Admin Desktop
│   │   ├── scanner/      # Scanner Mobile PWA
│   │   └── auth/         # Login
│   ├── hooks/            # Custom React hooks
│   ├── context/          # Auth context, Scanner context
│   └── utils/            # Helpers, constantes
├── backend/
│   ├── routes/           # Routes Express
│   ├── controllers/      # Logique métier
│   ├── middleware/        # Auth, validation
│   ├── db/               # Connexion DB, migrations
│   └── services/         # Notifications, Core API
└── database/
    └── migrations/       # Scripts SQL
```

**0.3. Configuration Tailwind CSS**
- Configurer la palette : blue-600 (primaire), green-500 (succès), red-500 (alerte), slate-50 (fond)
- Configurer les breakpoints mobile-first
- Ajouter les animations personnalisées (scan border pulse, slide-up)

**0.4. Configuration PWA**
```bash
npm install vite-plugin-pwa
```
- Configurer le manifest.json (icône, nom, couleur thème blue-600)
- Configurer le Service Worker pour le mode offline partiel

---

## PHASE 1 — Base de Données & Migrations SQL

### Objectif
Créer les nouvelles tables du Module École sans toucher à la base Core.

### Étapes

**1.1. Script de migration — Nouvelles tables**

```sql
-- migration_001_school_module.sql

-- Table des établissements
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  address TEXT,
  config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table du personnel
CREATE TABLE school_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('ADMIN', 'CHAUFFEUR', 'GARDIEN')),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table de liaison Enfant ↔ École (ZERO duplication d'identité)
CREATE TABLE school_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  child_uuid UUID NOT NULL,  -- Clé étrangère virtuelle vers Core DB
  class_name VARCHAR(100),
  transport_mode VARCHAR(20) CHECK (transport_mode IN ('BUS', 'PARENT', 'MIXTE')),
  bus_route_id UUID,
  is_active BOOLEAN DEFAULT TRUE,
  enrolled_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table des lignes de bus
CREATE TABLE bus_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  driver_staff_id UUID REFERENCES school_staff(id)
);

-- Table des événements de scan (Journal de traçabilité)
CREATE TABLE daily_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID REFERENCES school_enrollments(id),
  scan_type VARCHAR(5) NOT NULL CHECK (scan_type IN ('C1','C2','C3','C4','C5','C6')),
  scanned_by UUID REFERENCES school_staff(id),
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  gps_lat DECIMAL(10, 8),
  gps_lon DECIMAL(11, 8),
  notes TEXT
);

-- Index pour les performances
CREATE INDEX idx_daily_logs_enrollment_date ON daily_logs(enrollment_id, timestamp::date);
CREATE INDEX idx_enrollments_child ON school_enrollments(child_uuid);
CREATE INDEX idx_enrollments_school ON school_enrollments(school_id);
```

**1.2. Connexion dual-database**
- Configurer la connexion à la **Base Core** (lecture seule)
- Configurer la connexion à la **Base École** (lecture/écriture)
- Utiliser des pools de connexion séparés (pg-pool)

---

## PHASE 2 — Backend API (Node.js / Express)

### Objectif
Développer les 3 endpoints principaux + l'authentification.

### Étapes

**2.1. Authentification du Personnel**
- `POST /api/auth/login` → JWT token (rôle inclus dans le payload)
- Middleware de vérification du rôle (Admin / Chauffeur / Gardien)

**2.2. Endpoint : Enrôlement d'un enfant**
```
POST /api/school/link-child
Payload : { qr_token, class_name, transport_mode, bus_route_id }

Logique :
1. Interroger la Base Core avec qr_token → récupérer child_uuid, nom, photo
2. Vérifier que l'enfant n'est pas déjà enrôlé dans cette école
3. Créer l'entrée dans school_enrollments
4. Retourner : { success: true, child: { name, photo } }
```

**2.3. Endpoint : Événement de Scan (Le plus critique)**
```
POST /api/scan/event
Payload : { qr_token, event_type (C1-C6), gps_lat, gps_lon }

Logique complète :
1. Trouver enrollment_id via qr_token (Core DB → child_uuid → Local DB)
2. Vérifier les règles métier :
   a. Règle Sécurité Sortie : C4 ou C6 → vérifier C3 ou C5 existe ce jour
   b. Règle Dépose Parent : C3 sans C1/C2 → marquer comme "déposé par parent"
   c. Règle Bus : Mode BUS → vérifier inscription sur la ligne
3. Enregistrer dans daily_logs
4. Déclencher la notification push (Firebase/OneSignal)
5. Retourner : { status: 'OK'|'ALERT'|'BLOCKED', child: {...}, message: '...' }
```

**2.4. Endpoint : Rapport Journalier**
```
GET /api/school/daily-report?date=YYYY-MM-DD

Retourne :
{
  summary: { present: 42, absent: 8, in_transit: 5 },
  children: [
    { name, photo, class, transport_mode, last_scan, current_status }
  ]
}
```

**2.5. Endpoints Complémentaires**
- `GET /api/school/enrollments` → Liste des élèves enrôlés
- `GET /api/bus-routes` → Liste des lignes de bus
- `GET /api/school/staff` → Gestion du personnel (Admin only)

---

## PHASE 3 — Scanner Universel (PWA Mobile)

### Objectif
Construire l'interface mobile du scanner QR pour chauffeurs et gardiens.

### Composants à développer

**3.1. Page Scanner (`/scanner`)**

```
Layout :
┌─────────────────────────────┐
│  [🚌 BUS]  [🏫 ÉCOLE]  Switch │  ← Header bg-blue-600
├─────────────────────────────┤
│                             │
│   ┌─────────────────────┐   │
│   │                     │   │
│   │   [VIEWFINDER QR]   │   │  ← Bordures animées (pulse)
│   │                     │   │
│   └─────────────────────┘   │
│                             │
│   Point de contrôle actif   │
│   [C3 - Entrée École 🏫]    │
│                             │
└─────────────────────────────┘
         ↓ Après scan ↓
┌─────────────────────────────┐
│  FEEDBACK (Slide-up)        │
│  ┌──┐  Jean DUPONT          │
│  │📷│  CM2 • Bus Ligne A    │  ← Photo rounded-full
│  └──┘  ✅ Entrée Validée    │
│         07:55               │
└─────────────────────────────┘
```

**3.2. Composants Scanner**
- `QRViewfinder.jsx` — Caméra + détection QR (react-qr-reader)
- `ModeSwitch.jsx` — Toggle Bus / École
- `CheckpointSelector.jsx` — Sélecteur C1-C6 selon le mode
- `ScanFeedback.jsx` — Panneau slide-up avec photo + statut
- `AlertBanner.jsx` — Bannière rouge pour erreurs bloquantes

**3.3. États du feedback**
- ✅ **Succès** (bg-green-500) : "Bienvenue Jean - Entrée Validée 07:55"
- ⚠️ **Alerte** (bg-yellow-500) : "Élève non inscrit sur cette ligne"
- 🚫 **Bloqué** (bg-red-500) : "Entrée manquante - Sortie impossible"
- ❓ **Inconnu** (bg-gray-500) : "QR Code non reconnu"

---

## PHASE 4 — Dashboard Admin (Desktop)

### Objectif
Construire l'interface de supervision pour les administrateurs d'école.

### Composants à développer

**4.1. Layout Principal**
```
┌──────────┬────────────────────────────────────┐
│          │  Header : KidySafe School Admin     │
│ SIDEBAR  ├────────────────────────────────────┤
│ w-64     │                                    │
│ bg-slate │   [CONTENU PRINCIPAL]              │
│ -900     │                                    │
│          │                                    │
│ • Dashboard                                   │
│ • Élèves │                                    │
│ • Bus    │                                    │
│ • Staff  │                                    │
│ • Logs   │                                    │
└──────────┴────────────────────────────────────┘
```

**4.2. Page Dashboard (`/admin`)**
- **Compteurs en temps réel** : Présents / Absents / En Transit
- **Live Map** : Carte Leaflet avec marqueurs de position des bus (basé sur GPS des derniers scans)
- **Liste des élèves** : Filtrable par Classe / Bus / Statut
- **Timeline des scans** : Flux en temps réel des événements

**4.3. Page Enrôlement (`/admin/enroll`)**
- Scanner QR ou saisie manuelle du code
- Affichage des infos de l'enfant (depuis Core API)
- Formulaire : Classe + Mode Transport + Ligne de Bus
- Confirmation et création dans School_Enrollments

**4.4. Page Gestion du Personnel (`/admin/staff`)**
- Création de comptes (Admin / Chauffeur / Gardien)
- Attribution des lignes de bus aux chauffeurs

**4.5. Page Rapports (`/admin/reports`)**
- Rapport journalier exportable (PDF/CSV)
- Historique des scans par enfant

---

## PHASE 5 — Logique Métier & Cas Flexibles

### Objectif
Implémenter les règles de gestion intelligente des scans manquants.

### Règles à implémenter (dans le backend)

**5.1. Règle "Dépose Parent"**
```javascript
// Dans le controller scan/event
if (event_type === 'C3') {
  const todayLogs = await getTodayLogs(enrollment_id);
  const hasC1orC2 = todayLogs.some(l => ['C1','C2'].includes(l.scan_type));
  
  if (!hasC1orC2 && enrollment.transport_mode === 'BUS') {
    // Valider l'entrée MAIS marquer comme "déposé par parent"
    log.notes = 'DEPOSE_PARENT';
    notification.message = `${childName} est arrivé à l'école (Déposé par parent)`;
    // NE PAS générer d'alerte "Manqué au bus"
  }
}
```

**5.2. Règle "Sécurité Sortie"**
```javascript
if (['C4', 'C6'].includes(event_type)) {
  const requiredEntry = event_type === 'C4' ? 'C3' : 'C5';
  const hasEntry = await checkTodayEntry(enrollment_id, requiredEntry);
  
  if (!hasEntry) {
    return { status: 'BLOCKED', message: 'Entrée manquante - Sortie impossible' };
  }
}
```

**5.3. Règle "Vérification Ligne de Bus"**
```javascript
if (mode === 'BUS' && ['C1','C2','C5','C6'].includes(event_type)) {
  const isOnRoute = await checkBusRoute(enrollment_id, current_route_id);
  if (!isOnRoute) {
    return { status: 'ALERT', message: '⚠️ Élève non inscrit sur cette ligne' };
  }
}
```

---

## PHASE 6 — Notifications Push

### Objectif
Intégrer Firebase Cloud Messaging (ou OneSignal) pour les notifications parents.

### Étapes

**6.1. Configuration Firebase**
- Créer le projet Firebase
- Configurer FCM pour les notifications push
- Stocker les tokens push parents dans la Base Core (lecture)

**6.2. Service de Notification**
```javascript
// services/notificationService.js
const NOTIFICATION_TEMPLATES = {
  C1: (name) => `🚍 ${name} a été récupéré par le bus scolaire.`,
  C2: null, // Silencieux
  C3: (name) => `🏫 ${name} est bien arrivé dans l'enceinte de l'école.`,
  C4: (name) => `👋 ${name} a quitté l'école.`,
  C5: (name) => `🚌 ${name} descend du bus - Arrivée imminente.`,
  C6: (name) => `✅ ${name} est bien rentré à la maison.`,
  C3_PARENT_DROP: (name) => `🏫 ${name} est arrivé à l'école (Déposé par parent).`,
};
```

**6.3. Déclenchement**
- Après chaque scan validé → récupérer le push_token du parent depuis Core DB
- Envoyer la notification via FCM API
- Logger le succès/échec de la notification

---

## PHASE 7 — Tests & Intégration

### Objectif
Valider le bon fonctionnement de l'ensemble du système.

### Plan de Tests

**7.1. Tests Unitaires Backend**
- Test de chaque endpoint API (Jest + Supertest)
- Test des règles métier (Dépose Parent, Sécurité Sortie, Vérification Bus)
- Test de la connexion dual-database

**7.2. Tests d'Intégration**
- Scénario complet : Enrôlement → C1 → C2 → C3 → C4 → C5 → C6
- Scénario Dépose Parent : C3 direct sans C1/C2
- Scénario Erreur : Tentative C4 sans C3

**7.3. Tests UI/UX**
- Test du scanner QR sur mobile (Chrome Android / Safari iOS)
- Test du dashboard sur desktop (Chrome, Firefox, Edge)
- Test PWA : Installation sur écran d'accueil, mode offline

**7.4. Tests de Performance**
- Temps de réponse de l'API scan (< 500ms)
- Charge simultanée (simulation de 50 scans en même temps)

---

## PHASE 8 — Déploiement & Documentation

### Objectif
Mettre en production et documenter le système.

### Étapes

**8.1. Configuration de Production**
- Variables d'environnement (DB URLs, JWT Secret, Firebase Keys)
- Build de production React (`npm run build`)
- Configuration NGINX / Reverse Proxy

**8.2. Documentation**
- README.md : Installation et configuration
- API Documentation (Swagger/OpenAPI)
- Guide Utilisateur : Scanner (pour chauffeurs/gardiens)
- Guide Admin : Enrôlement et gestion

**8.3. Déploiement**
- Backend : Node.js sur serveur (PM2 pour la gestion des processus)
- Frontend : Build statique servi par NGINX
- Base de données : PostgreSQL avec sauvegardes automatiques

---

## 📊 Récapitulatif des Livrables

| Livrable | Fichier/Dossier | Phase |
|----------|-----------------|-------|
| Scripts SQL de migration | `database/migrations/` | Phase 1 |
| API Backend (Node.js) | `backend/` | Phase 2 |
| Scanner PWA Mobile | `src/pages/scanner/` | Phase 3 |
| Dashboard Admin Desktop | `src/pages/admin/` | Phase 4 |
| Logique métier (règles) | `backend/controllers/` | Phase 5 |
| Service Notifications | `backend/services/` | Phase 6 |
| Tests automatisés | `tests/` | Phase 7 |
| Documentation | `docs/` | Phase 8 |

---

## 🚦 Ordre de Développement Recommandé

```
Semaine 1 :
  Lun → Phase 0 : Init projet + structure
  Mar → Phase 1 : Base de données + migrations SQL
  Mer-Ven → Phase 2 : Backend API (auth + 3 endpoints principaux)

Semaine 2 :
  Lun-Mar → Phase 3 : Scanner Mobile PWA
  Mer-Jeu → Phase 4 : Dashboard Admin Desktop
  Ven → Phase 5 : Logique métier (règles flexibles)

Semaine 3 :
  Lun → Phase 6 : Notifications Push
  Mar-Mer → Phase 7 : Tests & Intégration
  Jeu-Ven → Phase 8 : Déploiement & Documentation
```

---

## ⚠️ Points d'Attention Critiques

1. **Zéro duplication** : Ne JAMAIS stocker Nom/Prénom/Photo dans la Base École. Toujours interroger la Base Core via `child_uuid`.
2. **Dual DB** : Gérer les erreurs de connexion à la Base Core séparément (fallback gracieux).
3. **Sécurité** : Les chauffeurs ne voient QUE leur ligne de bus. Les gardiens voient TOUTE l'école.
4. **PWA Offline** : Le scanner doit fonctionner même avec une connexion instable (queue locale + sync).
5. **GPS** : Toujours capturer les coordonnées GPS lors des scans C1, C2, C5, C6 (scans en extérieur).
