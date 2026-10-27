# Relecture de séance — plan d’implémentation

**Objectif :** faciliter la vérification du compte rendu face à la transcription, dans l’identité visuelle REUNItool et en s’inspirant de la consultation par moments de tl;dv.

**Périmètre :** activer la relecture bicolonne quand la source existe, filtrer les extraits correctement, associer les repères temporels à l’audio seulement s’il est disponible et si le temps est valide ; conserver une transcription brute sans inventer de locuteur. Afficher la version réellement reçue. Aucun changement de modèle métier ni de droits.

**Vérifications :** tests de conversion des temps et de filtrage, TypeScript, suite complète, build et recette navigateur en clair/sombre et mobile. Vérifier notamment transcription absente/brute, filtre sans résultat, temps invalide et absence d’audio. Conserver le verrouillage des comptes rendus validés.

**Référence UX :** [tl;dv — enregistrements et transcription](https://tldv.io/features/meeting-recordings-transcriptions/) met en avant la recherche dans les échanges et l’accès aux moments clés. Cette passe reprend ces principes avec les données réellement disponibles, sans promettre d’extraits vidéo ou d’identification de voix non fournis par REUNItool.

**Résultat et preuves :** le dossier présente la transcription en regard du projet lorsque la source existe. Recherche textuelle et filtre d’intervenant visibles, repères non interactifs sans audio ou avec temps invalide, version serveur initialisée correctement. Tests ciblés 6/6 ; suite 72/73 avec intégration PostgreSQL ignorée faute de base dédiée ; `npm run lint`, `npm run build:all` et revue indépendante passent. Recette locale sur ordinateur, mobile 375 px et thème sombre ; vérification sans audio et filtre sans résultat. L’audio réel et le workflow n8n restent à qualifier avec leur environnement.
