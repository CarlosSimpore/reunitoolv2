# Confrontation au cahier des charges v2.5

Source : PDF fourni par l’utilisateur, huit pages, octobre 2026. Extraction complète et contrôle visuel de la page 6 (table multipart et callback). Les prescriptions du document servent de référence de contrat ; son affirmation « prêt pour la production » ne remplace pas une recette du code et de l’hébergement.

| Référence | État de cette passe | Preuve / suite |
|---|---|---|
| §2 PostgreSQL et isolation | Correctifs rôle runtime non-superuser, FORCE RLS, authentification et callback avec contexte approprié | Test PostgreSQL jetable, tenants distincts, confidentialité et audit immuable |
| §3 Captation, photos, sauvegarde locale | Fonctions préexistantes, pas de recette appareil réelle dans cette passe | À valider navigateur/appareil, micro/caméra, interruption et restauration |
| §4 Extension double flux | Build extension vérifié ; UI d’installation clarifiée | Recette réelle onglet+micro et distribution de l’extension à terminer |
| §5.1 Intake multipart | session UUID, nom de l’organisation réelle, audio et photos lus depuis le stockage S3 | Régression HTTP avec stockage S3 simulé et octets vérifiés ; n8n réel non invoqué |
| §5.2 Callback secret, SUCCESS/data | Contrat conservé, résolution session canonique, tenant retrouvé avant mutation/audit | Tests HTTP et PostgreSQL ; recette du workflow fournisseur à effectuer |
| §6 Relecture/validation | Erreurs explicites, versions serveur, verrou réel après validation, projection liste/détail cohérente | Régressions des mutations, verrou PostgreSQL et fallback |
| §6 WYSIWYG | Écart restant : textarea | Prochain lot éditeur structuré, modèle de données et exports sans perte |
| §6 Documents et Kanban | Suppression des données inventées ; mutations réelles confirmées ; démo séparée | Google Docs/Word/PDF à qualifier avec le workflow et le stockage réels |
| §7 Drive de secours | Aucun dossier ni lien réel fourni | Configurer puis tester le chemin de secours, sans lien fictif |

Avant ouverture à des données institutionnelles : renseigner et vérifier domaine/TLS, secrets, stockage, workflow n8n et prestataires ; effectuer un parcours réel captation → transcription → document → validation → action → export et une restauration de sauvegarde. Le script de rétention historique nécessite un audit séparé avant programmation (contexte tenant, critères et gestion des erreurs stockage).
