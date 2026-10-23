# Audit et évolution de l’espace de travail

20 octobre 2026. Référence visuelle : DESIGN.md, landing publique déjà acceptée. Public prioritaire : cabinets et institutions publiques. Les captures remplies utilisent exclusivement des fixtures signalées comme fictives ; les chiffres affichés ne constituent aucune preuve d’usage.

## Constats vérifiés avant modification

| Constat | Conséquence | Traitement |
|---|---|---|
| Sidebar fixe de 256 px sur écran de 375 px | 119 px pour travailler | Drawer à 900 px, Escape, focus piégé et restitué, fond inert |
| Interface violette et polices différentes | Rupture à la connexion | Marque commune, tokens papier/encre/vert, Public Sans et Instrument Serif |
| Dashboard dense sans prochain geste | Difficile de reprendre une séance | Relecture prioritaire, dossiers récents et métriques navigables |
| Pages calculées à partir de l’index et documents dits certifiés | Métadonnées et assurance inventées | Suppression ; date de séance et statut canonique réels |
| CR verrouillé même après erreur réseau/HTTP | Faux succès, risque de perte de travail | Acceptation serveur obligatoire, erreur visible, éditeur conservé |
| Actions déplacées avant confirmation sans retour d’erreur | État visuel différent du serveur | Mutation confirmée et aucun déplacement en cas d’échec |
| Préférences sans effet et garantie RLS statique | Réglages trompeurs | Suppression des contrôles sans consommateur et des affirmations invérifiées |
| Objet liste incomplet et identifiant externe utilisés dans le détail | Validation perdue à la réouverture, erreurs d’enregistrement | Hydratation GET détail, identifiant interne et projection canonique |

## Direction appliquée

Le dossier de séance guide l’interface. Le titre porte le sujet, les outils restent secondaires et les étapes de relecture et de suivi conservent leur contexte. Les couleurs d’état gardent une fonction sémantique ; le vert de marque ne transforme pas une erreur en réussite. Aucun WebGL ou visuel généré n’a été ajouté : le document et le lien source/décision expliquent directement le produit.

La démonstration publique propose un document modifiable, une version enregistrée, une confirmation de validation, deux actions avec responsable/échéance/état et un historique local. La visite guidée démarre sur demande et s’interrompt à la prise en main. Le hero permet de consulter l’échange qui explique la décision et renvoie vers ce dossier.

## Limites conservées explicitement

L’éditeur connecté reste un textarea, sans les fonctions de mise en forme WYSIWYG prévues au cahier des charges. Le Drive de secours n’est pas configuré. La recette du workflow n8n et des services documentaires doit employer le déploiement réel. Cette passe ne constitue ni une certification d’accessibilité exhaustive ni un déploiement de production.
