# Implementation Plan - Configuration des Horaires et Gestion des Retards

Ce document détaille les étapes pour implémenter la gestion des horaires et des retards dans KidySafe.

## 1. Base de Données (PostgreSQL)
- **Migration SQL** :
    - Ajouter le champ `time_status` à la table `daily_logs`.
    - Initialiser les configurations par défaut pour les écoles existantes.

## 2. Backend (Node.js/Express)
- **Routes & Contrôleurs** :
    - `PUT /api/school/settings` : Mise à jour du JSON `config` dans la table `schools`.
    - `GET /api/school/settings` : Récupération de la configuration actuelle.
- **Logique de Scan (`scanController.js`)** :
    - Lors d'un scan `C3` (Entrée École) :
        - Récupérer `debut_cours` depuis la config de l'école.
        - Comparer l'heure actuelle avec `debut_cours`.
        - Assigner `time_status = LATE` si l'élève est en retard.
    - Lors d'un scan `C4` (Sortie École) :
        - Comparer avec `fin_cours` pour détecter un éventuellement `EARLY_LEAVE`.
- **Services** :
    - Modifier `notificationService.js` pour inclure la mention "Retard" dans les notifications push.

## 3. Frontend Web (Admin Dashboard - React/Tailwind)
- **Composant Paramètres** : 
    - Créer un formulaire de configuration des horaires.
    - Gérer les états de chargement et de sauvegarde.
- **Liste des Activités** :
    - Modifier le tableau ou la liste pour afficher un badge orange `Retard` si `time_status === 'LATE'`.

## 4. Frontend Mobile (PWA/Scanner - React/Tailwind)
- **Retour Visuel du Scan** :
    - Adapter la couleur du bandeau de confirmation (Vert -> Orange) en cas de retard.
    - Mettre à jour le message de succès.

## 5. Vérification & Tests
- Vérifier la sauvegarde de la configuration.
- Simuler un scan après l'heure limite et vérifier le statut en DB.
- Vérifier l'affichage du badge sur le dashboard admin.
