import { Meeting, UpcomingMeeting, GeneratedDocument } from '../types/meeting';

export const INITIAL_MEETINGS: Meeting[] = [
  {
    id: 'meet-001',
    session_id: 'sess-cd-2026-w40',
    external_meeting_id: 'ext-meet-google-884920',
    title: 'CODIR Hebdomadaire — Stratégie Q4, Arbitrages Budgétaires & Expansion EMEA',
    date: '2026-10-05',
    time: '09:00',
    duration_minutes: 58,
    channel: 'Direction Générale',
    platform: 'google_meet',
    organizer: 'Carlos Simpore (DG)',
    president: 'Carlos Simpore',
    secretary: 'Éléonore Vance (Secrétaire Générale)',
    location: 'Salle du Conseil & Google Meet',
    participants: [
      'Carlos Simpore',
      'Éléonore Vance',
      'Marc Kaboré (CFO)',
      'Amina Diallo (VP Product)',
      'Thomas Leroy (Head of Engineering)',
      'Sophie Moreau (DRH)'
    ],
    summary: 'Validation unanime de l\'enveloppe budgétaire Q4 orientée automatisation et IA souveraine. Arbitrage favorable pour l\'accélération du déploiement Reunitool auprès de 350 cadres. Gel temporaire des recrutements non techniques jusqu\'à fin novembre.',
    executive_summary: `La séance du Comité de Direction a examiné l'atterrissage prévisionnel du 3ème trimestre et arrêté les priorités d'investissement pour le dernier trimestre 2026.

Le directeur général Carlos Simpore a réaffirmé la priorité accordée à la modernisation des processus de gouvernance et à la réduction des temps de formalisation des comptes rendus exécutifs.

Points majeurs actés :
1. Validation de l'allocation budgétaire de 280 k€ pour l'industrialisation des pipelines n8n et le déploiement de l'extension de capture Reunitool.
2. Élargissement du périmètre d'expérimentation aux comités de filiales au Burkina Faso et en Côte d'Ivoire.
3. Adoption des règles de conformité RGPD et de rétention stricte des enregistrements audio (archivage 60 jours, suppression post-génération).`,
    transcript: `[00:00:15] Carlos Simpore: Bonjour à tous. Ordre du jour chargé ce matin avec trois points cruciaux : l'atterrissage budgétaire Q3, les arbitrages d'investissement pour Q4 et la généralisation du projet Reunitool pour nos séances de comités.

[00:02:40] Marc Kaboré: Merci Carlos. Côté finance, nous terminons Q3 avec une marge brute conforme aux prévisions à 68%. Concernant l'enveloppe Q4, j'ai modélisé un redéploiement de 280 000 euros vers les projets d'efficacité opérationnelle, sous réserve d'un gel sur les postes administratifs secondaires.

[00:08:15] Amina Diallo: Du côté produit, l'adoption pilote de Reunitool est exemplaire : 94% des participants au premier batch confirment un gain de temps de plus de 3 heures par semaine sur la rédaction des comptes rendus. Les équipes réclament l'extension Chrome sur Google Meet pour éviter toute manipulation manuelle.

[00:15:30] Thomas Leroy: Techniquement, nous avons validé le raccordement direct aux webhooks n8n. Le traitement asynchrone permet de générer la transcription et le Google Doc en moins de 4 minutes après la fin de la séance. Aucune clé API n'est exposée sur les postes clients.

[00:27:00] Éléonore Vance: Sur le volet juridique et confidentialité, le statut "Confidentiel" doit automatiquement restreindre les droits d'accès aux seuls membres nominatifs du CODIR avec traçabilité des consultations.

[00:41:20] Carlos Simpore: Nous sommes d'accord. Je mets aux voix l'allocation de 280 k€ et le protocole de déploiement progressif. Adopté à l'unanimité.`,
    transcript_segments: [
      {
        speaker: 'Carlos Simpore',
        time: '00:15',
        timestampSeconds: 15,
        text: 'Bonjour à tous. Ordre du jour chargé ce matin avec trois points cruciaux : l\'atterrissage budgétaire Q3, les arbitrages d\'investissement pour Q4 et la généralisation du projet Reunitool pour nos séances de comités.'
      },
      {
        speaker: 'Marc Kaboré',
        time: '02:40',
        timestampSeconds: 160,
        text: 'Merci Carlos. Côté finance, nous terminons Q3 avec une marge brute conforme aux prévisions à 68%. Concernant l\'enveloppe Q4, j\'ai modélisé un redéploiement de 280 000 euros vers les projets d\'efficacité opérationnelle, sous réserve d\'un gel sur les postes administratifs secondaires.'
      },
      {
        speaker: 'Amina Diallo',
        time: '08:15',
        timestampSeconds: 495,
        text: 'Du côté produit, l\'adoption pilote de Reunitool est exemplaire : 94% des participants au premier batch confirment un gain de temps de plus de 3 heures par semaine sur la rédaction des comptes rendus. Les équipes réclament l\'extension Chrome sur Google Meet pour éviter toute manipulation manuelle.'
      },
      {
        speaker: 'Thomas Leroy',
        time: '15:30',
        timestampSeconds: 930,
        text: 'Techniquement, nous avons validé le raccordement direct aux webhooks n8n. Le traitement asynchrone permet de générer la transcription et le Google Doc en moins de 4 minutes après la fin de la séance. Aucune clé API n\'est exposée sur les postes clients.'
      },
      {
        speaker: 'Éléonore Vance',
        time: '27:00',
        timestampSeconds: 1620,
        text: 'Sur le volet juridique et confidentialité, le statut "Confidentiel" doit automatiquement restreindre les droits d\'accès aux seuls membres nominatifs du CODIR avec traçabilité des consultations.'
      },
      {
        speaker: 'Carlos Simpore',
        time: '41:20',
        timestampSeconds: 2480,
        text: "Nous sommes d'accord. Je mets aux voix l'allocation de 280 k€ et le protocole de déploiement progressif. Adopté à l'unanimité."
      }
    ],
    decisions: [
      {
        id: 'dec-1',
        theme: 'Budget & Finance',
        decision: 'Validation de l\'enveloppe d\'investissement de 280 k€ dédiée aux plateformes d\'automatisation n8n et Reunitool.',
        impact: 'Déblocage des fonds immédiat sur le code analytique IT-2026-Q4.'
      },
      {
        id: 'dec-2',
        theme: 'Ressources Humaines',
        decision: 'Gel préventif des ouvertures de postes administratifs hors ingénierie jusqu\'au 30 novembre 2026.',
        impact: 'Maintien de la masse salariale sous le plafond voté en AG.'
      },
      {
        id: 'dec-3',
        theme: 'Gouvernance & Sécurité',
        decision: 'Politique de confidentialité stricte : tout enregistrement étiqueté "Confidentiel" bénéficie d\'une purge de l\'audio brut sous 48h post-validation du procès-verbal.',
        impact: 'Conformité RGPD auditée par le DPO.'
      }
    ],
    recommendations: [
      {
        id: 'rec-1',
        responsible: 'Marc Kaboré',
        recommendation: 'Finaliser l\'amendement à la convention budgétaire interne et notifier les directeurs de pôles.',
        due_date: '2026-10-12',
        priority: 'P1',
        status: 'todo'
      },
      {
        id: 'rec-2',
        responsible: 'Thomas Leroy',
        recommendation: 'Activer la signature HMAC sur tous les webhooks n8n en production et vérifier la rotation des clés.',
        due_date: '2026-10-09',
        priority: 'P1',
        status: 'done'
      },
      {
        id: 'rec-3',
        responsible: 'Amina Diallo',
        recommendation: 'Préparer le kit de déploiement de l\'extension Chrome Reunitool pour le département juridique.',
        due_date: '2026-10-16',
        priority: 'P2',
        status: 'todo'
      },
      {
        id: 'rec-4',
        responsible: 'Éléonore Vance',
        recommendation: 'Mettre à jour le registre des traitements DPO pour intégrer le flux de transcription n8n.',
        due_date: '2026-10-23',
        priority: 'P3',
        status: 'todo'
      }
    ],
    amendments: [
      {
        number: 1,
        category: 'Gouvernance des données',
        issue: 'Durée maximale de conservation des fichiers audios temporaires dans le bucket n8n.',
        decision: 'Réduction de 90 jours à 48 heures ouvrées.',
        impact: 'Minimisation stricte des données stockées.',
        responsible: 'Éléonore Vance',
        priority: 'P1'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1XyZ-codir-pv-solennel-2026-q4/edit',
    document_type: 'CASEM_SOLENNEL',
    confidential: true,
    status: 'completed',
    created_at: '2026-10-05T09:58:30Z'
  },
  {
    id: 'meet-002',
    session_id: 'sess-erp-2026-042',
    external_meeting_id: 'ext-zoom-94102934',
    title: 'Comité Projet — Déploiement SAP & Refonte ERP Finance',
    date: '2026-10-04',
    time: '14:30',
    duration_minutes: 42,
    channel: 'Transformation SI',
    platform: 'zoom',
    organizer: 'Julien Delmas (Directeur de Projet)',
    president: 'Julien Delmas',
    secretary: 'Claire Benali (PMO)',
    location: 'Zoom Web Client',
    participants: [
      'Julien Delmas',
      'Claire Benali',
      'Marc Kaboré',
      'Stéphane Garnier (Intégrateur SAP)',
      'Lucie Bertin (Lead Comptabilité)'
    ],
    summary: 'Point d\'étape sur la recette fonctionnelle du module FI-CO. Les tests unitaires sont validés à 91%. Le basculement vers la phase d\'UAT (User Acceptance Testing) est programmé pour le 18 octobre. Deux points d\'attention subsistent sur l\'interface bancaire SEPA.',
    executive_summary: `Le comité a passé en revue l'avancement du jalon J-15 avant recette finale. L'intégrateur confirme la tenue du calendrier malgré un décalage mineur sur les flux bancaires.

Décisions clés :
- Validation de l'entrée en UAT pour les équipes comptables le 18 octobre.
- Organisation d'ateliers de double saisie du 20 au 24 octobre.
- Demande d'un patch d'optimisation sur l'export des écritures analytiques vers NocoDB.`,
    transcript: `[00:00:10] Julien Delmas: Merci à tous d'être connectés sur Zoom. Nous faisons le point sur la recette du module Finance avant la bascule en production de début novembre.

[00:05:22] Stéphane Garnier: Côté technique, 142 cas de tests sur 156 ont été validés avec succès. Les 14 anomalies restantes sont de sévérité 3, principalement des libellés de TVA sur les avoirs fournisseurs.

[00:18:40] Lucie Bertin: Pour nos gestionnaires comptables, l'ergonomie est satisfaisante. En revanche, le délai de génération des fichiers de prélèvement SEPA doit être fiabilisé avant le 15 octobre.

[00:33:10] Marc Kaboré: J'exige une validation écrite de la banque partenaire avant de signer le bon à tirer. Nous ne prendrons aucun risque sur les flux de trésorerie du mois prochain.`,
    transcript_segments: [
      {
        speaker: 'Julien Delmas',
        time: '00:10',
        timestampSeconds: 10,
        text: 'Merci à tous d\'être connectés sur Zoom. Nous faisons le point sur la recette du module Finance avant la bascule en production de début novembre.'
      },
      {
        speaker: 'Stéphane Garnier',
        time: '05:22',
        timestampSeconds: 322,
        text: 'Côté technique, 142 cas de tests sur 156 ont été validés avec succès. Les 14 anomalies restantes sont de sévérité 3, principalement des libellés de TVA sur les avoirs fournisseurs.'
      },
      {
        speaker: 'Lucie Bertin',
        time: '18:40',
        timestampSeconds: 1120,
        text: 'Pour nos gestionnaires comptables, l\'ergonomie est satisfaisante. En revanche, le délai de génération des fichiers de prélèvement SEPA doit être fiabilisé avant le 15 octobre.'
      },
      {
        speaker: 'Marc Kaboré',
        time: '33:10',
        timestampSeconds: 1990,
        text: 'J\'exige une validation écrite de la banque partenaire avant de signer le bon à tirer. Nous ne prendrons aucun risque sur les flux de trésorerie du mois prochain.'
      }
    ],
    decisions: [
      {
        id: 'dec-201',
        theme: 'Jalon Projet',
        decision: 'Autorisation formelle de passage en phase UAT à compter du lundi 18 octobre.',
        impact: 'Mobilisation de 8 utilisateurs clés à 50% de leur temps.'
      },
      {
        id: 'dec-202',
        theme: 'Sécurité Bancaire',
        decision: 'Condition suspensive du Go-Live subordonnée à la double signature de certification des flux SEPA.',
        impact: 'Aucun paiement automatisé sans acquittement bancaire formel.'
      }
    ],
    recommendations: [
      {
        id: 'rec-201',
        responsible: 'Stéphane Garnier',
        recommendation: 'Livrer le correctif sur les 14 anomalies de niveau 3 sur l\'environnement de pré-recette.',
        due_date: '2026-10-11',
        priority: 'P1',
        status: 'todo'
      },
      {
        id: 'rec-202',
        responsible: 'Claire Benali',
        recommendation: 'Publier le planning détaillé des sessions de formation des utilisateurs comptables.',
        due_date: '2026-10-14',
        priority: 'P2',
        status: 'todo'
      },
      {
        id: 'rec-203',
        responsible: 'Lucie Bertin',
        recommendation: 'Transmettre le jeu de données d\'échantillonnage pour la simulation de clôture comptable.',
        due_date: '2026-10-15',
        priority: 'P2',
        status: 'done'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1B-sap-cr-projet-octobre-2026/edit',
    document_type: 'REUNION_STANDARD',
    confidential: false,
    status: 'completed',
    created_at: '2026-10-04T15:15:00Z'
  },
  {
    id: 'meet-003',
    session_id: 'sess-part-2026-089',
    external_meeting_id: 'ext-teams-39201948',
    title: 'Négociations Partenariat Stratégique Cloud & IA Souveraine',
    date: '2026-10-03',
    time: '11:00',
    duration_minutes: 50,
    channel: 'Alliances & Partenariats',
    platform: 'teams',
    organizer: 'Carlos Simpore',
    president: 'Carlos Simpore',
    secretary: 'Amina Diallo',
    location: 'Microsoft Teams Web',
    participants: [
      'Carlos Simpore',
      'Amina Diallo',
      'David Cohen (VP Cloud EMEA)',
      'Hélène Dupuis (Directrice Grands Comptes)',
      'Nicolas Faure (Conseil Juridique Externe)'
    ],
    summary: 'Discussion confidentielle autour de l\'accord cadre triennal d\'hébergement sécurisé des modèles de traitement de réunions. Accord de principe sur une remise de volume de 22% et garantie d\'isolation stricte des données sans entraînement sur les données clients.',
    executive_summary: `Réunion de cadrage contractuel bilatérale avec le fournisseur d'infrastructure cloud européen. 

Les exigences de Reunitool relatives à l'hébergement hermétique et au respect des certifications ISO 27001 / HDS ont été formellement acceptées par le prestataire.

Les engagements financiers prévoient un palier garanti avec clause de réversibilité complète sous 30 jours sans pénalité.`,
    transcript: `[00:00:20] Carlos Simpore: Bienvenue David et Hélène. Nous avons des critères non négociables : étanchéité absolue de nos flux audio, hébergement exclusivement en Europe et aucune conservation des transcriptions pour des fins d'apprentissage.

[00:03:50] David Cohen: Nous vous confirmons par écrit que vos instances de traitement n8n et vos bases de métadonnées s'exécutent dans nos clusters certifiés SecNumCloud sans accès tiers.

[00:16:15] Nicolas Faure: Très bien, nous insérons une clause d'audit annuel indépendant sans préavis ainsi qu'une astreinte de 10 000 euros par jour de retard en cas de demande d'extraction de données.

[00:31:00] Hélène Dupuis: Nous validons ces termes et vous appliquons la grille tarifaire Grand Compte avec un engagement de 3 ans et 22% de remise pérenne.`,
    transcript_segments: [
      {
        speaker: 'Carlos Simpore',
        time: '00:20',
        timestampSeconds: 20,
        text: 'Bienvenue David et Hélène. Nous avons des critères non négociables : étanchéité absolue de nos flux audio, hébergement exclusivement en Europe et aucune conservation des transcriptions pour des fins d\'apprentissage.'
      },
      {
        speaker: 'David Cohen',
        time: '03:50',
        timestampSeconds: 230,
        text: 'Nous vous confirmons par écrit que vos instances de traitement n8n et vos bases de métadonnées s\'exécutent dans nos clusters certifiés SecNumCloud sans accès tiers.'
      },
      {
        speaker: 'Nicolas Faure',
        time: '16:15',
        timestampSeconds: 975,
        text: 'Très bien, nous insérons une clause d\'audit annuel indépendant sans préavis ainsi qu\'une astreinte de 10 000 euros par jour de retard en cas de demande d\'extraction de données.'
      },
      {
        speaker: 'Hélène Dupuis',
        time: '31:00',
        timestampSeconds: 1860,
        text: 'Nous validons ces termes et vous appliquons la grille tarifaire Grand Compte avec un engagement de 3 ans et 22% de remise pérenne.'
      }
    ],
    decisions: [
      {
        id: 'dec-301',
        theme: 'Sécurité Juridique',
        decision: 'Intégration formelle de la clause de réversibilité sans frais et certification SecNumCloud dans l\'annexe technique.',
        impact: 'Sécurité garantie pour les clients bancaires et institutionnels.'
      },
      {
        id: 'dec-302',
        theme: 'Tarification',
        decision: 'Signature d\'un contrat cadre de 3 ans avec 22% d\'abattement sur le coût unitaire des vCPU.',
        impact: 'Économie annuelle projetée de 48 000 euros.'
      }
    ],
    recommendations: [
      {
        id: 'rec-301',
        responsible: 'Nicolas Faure',
        recommendation: 'Rédiger l\'avenant contractuel final intégrant les clauses de pénalités et d\'audit inopiné.',
        due_date: '2026-10-10',
        priority: 'P1',
        status: 'todo'
      },
      {
        id: 'rec-302',
        responsible: 'Thomas Leroy',
        recommendation: 'Procéder au benchmark de latence réseau sur les nouvelles instances Francfort et Paris.',
        due_date: '2026-10-18',
        priority: 'P2',
        status: 'todo'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1C-cloud-partenariat-accord-2026/edit',
    document_type: 'REUNION_STANDARD',
    confidential: true,
    status: 'completed',
    created_at: '2026-10-03T11:55:00Z'
  },
  {
    id: 'meet-004',
    session_id: 'sess-tech-2026-102',
    external_meeting_id: 'ext-upload-arch-7721',
    title: 'Atelier Technique Architecture — Automatisation n8n & Data Pipeline',
    date: '2026-10-02',
    time: '16:00',
    duration_minutes: 65,
    channel: 'Ingénierie & DevOps',
    platform: 'uploaded_audio',
    organizer: 'Thomas Leroy',
    president: 'Thomas Leroy',
    secretary: 'Alexandre Roux (DevOps Lead)',
    location: 'Enregistrement audio salle de conférence',
    participants: [
      'Thomas Leroy',
      'Alexandre Roux',
      'Amina Diallo',
      'Sarah Mansour (Full-Stack Engineer)',
      'Kevin Ouedraogo (Data Engineer)'
    ],
    summary: 'Revue complète du workflow n8n de production : capture webhook, découpage audio, appel Whisper optimisé, structuration par template JSON, push dans NocoDB et génération du compte rendu Google Docs. Latence moyenne actuelle : 3 min 40 s.',
    executive_summary: `L'atelier a permis d'aligner l'équipe d'ingénierie sur l'architecture modulaire V1 de Reunitool.

Points forts constatés :
- Aucune logique de transcription ni de génération lourde n'est dévolue à l'application web ou à l'extension Chrome.
- Le webhook n8n agit en frontal sécurisé unique avec contrôle d'intégrité du payload multipart.
- Traitement de files d'attente résilient aux coupures avec reprise automatique en cas de timeout.`,
    transcript: `[00:01:05] Thomas Leroy: L'objectif de cet atelier est de valider le contrat d'interface entre l'extension Reunitool, notre proxy Express et le workflow n8n.

[00:08:45] Kevin Ouedraogo: Le webhook n8n reçoit soit l'événement 'meeting.recording.ready' avec le fichier audio au format audio/webm opus, soit 'meeting.transcript.ready'. Dès réception, un ID de corrélation unique est renvoyé en 150 millisecondes au client pour confirmation immédiate.

[00:19:30] Sarah Mansour: Dans l'UI web Reunitool, nous interrogeons simplement l'état via GET /api/meetings/:id. Dès que n8n met à jour le statut dans NocoDB (analyzing -> generating_document -> completed), l'utilisateur voit sa page passer à l'état complet en temps réel.

[00:37:10] Alexandre Roux: Nous avons implémenté des retries automatiques sur les appels Google Drive API pour éviter que les quotas transitoires n'interrompent la publication du document.`,
    transcript_segments: [
      {
        speaker: 'Thomas Leroy',
        time: '01:05',
        timestampSeconds: 65,
        text: 'L\'objectif de cet atelier est de valider le contrat d\'interface entre l\'extension Reunitool, notre proxy Express et le workflow n8n.'
      },
      {
        speaker: 'Kevin Ouedraogo',
        time: '08:45',
        timestampSeconds: 525,
        text: 'Le webhook n8n reçoit soit l\'événement "meeting.recording.ready" avec le fichier audio au format audio/webm opus, soit "meeting.transcript.ready". Dès réception, un ID de corrélation unique est renvoyé en 150 millisecondes au client pour confirmation immédiate.'
      },
      {
        speaker: 'Sarah Mansour',
        time: '19:30',
        timestampSeconds: 1170,
        text: 'Dans l\'UI web Reunitool, nous interrogeons simplement l\'état via GET /api/meetings/:id. Dès que n8n met à jour le statut dans NocoDB, l\'utilisateur voit sa page passer à l\'état complet sans rechargement.'
      },
      {
        speaker: 'Alexandre Roux',
        time: '37:10',
        timestampSeconds: 2230,
        text: 'Nous avons implémenté des retries automatiques sur les appels Google Drive API pour éviter que les quotas transitoires n\'interrompent la publication du document.'
      }
    ],
    decisions: [
      {
        id: 'dec-401',
        theme: 'Protocole API',
        decision: 'Standardisation du format audio de capture extension sur Opus 64 kbps (économie de 70% de bande passante par rapport au PCM).',
        impact: 'Uploads ultra-rapides même sur connexion mobile 4G instable.'
      },
      {
        id: 'dec-402',
        theme: 'Sécurité Réseau',
        decision: 'Rejet de tout appel direct du navigateur vers n8n : toutes les requêtes transitent obligatoirement par le proxy serveur Reunitool.',
        impact: 'Zéro token ou secret exposé dans le bundle JavaScript public.'
      }
    ],
    recommendations: [
      {
        id: 'rec-401',
        responsible: 'Kevin Ouedraogo',
        recommendation: 'Ajouter une sonnerie de notification navigateur lorsque le compte rendu Google Docs est prêt.',
        due_date: '2026-10-08',
        priority: 'P3',
        status: 'todo'
      },
      {
        id: 'rec-402',
        responsible: 'Sarah Mansour',
        recommendation: 'Intégrer le visualiseur d\'amendements pour les procès-verbaux de type CASEM.',
        due_date: '2026-10-09',
        priority: 'P2',
        status: 'done'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1D-tech-n8n-pipeline-architecture/edit',
    document_type: 'REUNION_STANDARD',
    confidential: false,
    status: 'completed',
    created_at: '2026-10-02T17:10:00Z'
  },
  {
    id: 'meet-005',
    session_id: 'sess-casem-2026-001',
    external_meeting_id: 'ext-casem-solennel-1002',
    title: 'Séance Solennelle CASEM — Bilan Annuel & Amendements Réglementaires',
    date: '2026-10-01',
    time: '10:00',
    duration_minutes: 110,
    channel: 'Assemblée Générale & Conseil',
    platform: 'physical',
    organizer: 'Secrétariat Général',
    president: 'Dr. Ousmane Traoré (Président de séance)',
    secretary: 'Éléonore Vance (Rapporteure)',
    location: 'Grand Amphithéâtre des Congrès & Capture Audio',
    participants: [
      'Dr. Ousmane Traoré',
      'Carlos Simpore',
      'Éléonore Vance',
      'Marc Kaboré',
      'Mme. Mariam Sawadogo (Représentante Ministérielle)',
      '18 Délégués Régionaux'
    ],
    summary: 'Tenue de la première session ordinaire du Conseil d\'Administration et de Sécurité Élargie aux Membres (CASEM). Adoption après délibération de 5 amendements statutaires majeurs et approbation solennelle du compte rendu d\'exercice précédent.',
    executive_summary: `La séance solennelle a réuni l'ensemble des délégations régionales sous la présidence effective du Dr. Ousmane Traoré.

L'ordre du jour a porté sur l'adoption des amendements relatifs à la dématérialisation obligatoire des actes administratifs, au renforcement des contrôles de conformité et à l'accréditation des solutions de capture numérique homologuées.

Le rapport d'amendements a été consigné dans le registre légal sous le sceau officiel de l'organisation.`,
    transcript: `[00:00:45] Dr. Ousmane Traoré: Honorables délégués, la séance solennelle du Conseil est ouverte. Nous procédons à l'examen article par article des amendements soumis par la commission de modernisation.

[00:14:20] Éléonore Vance: Amendement numéro 1 : inscription de l'outil Reunitool comme dispositif de référence pour l'enregistrement et l'élaboration automatisée des procès-verbaux de comités techniques.

[00:29:10] Mariam Sawadogo: Le ministère soutient cet amendement sous réserve que les comptes rendus finaux fassent l'objet d'un visa manuscrit ou électronique certifié par le secrétaire de séance avant toute diffusion publique.

[00:45:00] Dr. Ousmane Traoré: L'amendement 1 est adopté avec la mention du visa obligatoire. Nous passons à l'amendement numéro 2 relatif aux délais de convocation électronique...`,
    transcript_segments: [
      {
        speaker: 'Dr. Ousmane Traoré',
        time: '00:45',
        timestampSeconds: 45,
        text: 'Honorables délégués, la séance solennelle du Conseil est ouverte. Nous procédons à l\'examen article par article des amendements soumis par la commission de modernisation.'
      },
      {
        speaker: 'Éléonore Vance',
        time: '14:20',
        timestampSeconds: 860,
        text: 'Amendement numéro 1 : inscription de l\'outil Reunitool comme dispositif de référence pour l\'enregistrement et l\'élaboration automatisée des procès-verbaux de comités techniques.'
      },
      {
        speaker: 'Mariam Sawadogo',
        time: '29:10',
        timestampSeconds: 1750,
        text: 'Le ministère soutient cet amendement sous réserve que les comptes rendus finaux fassent l\'objet d\'un visa manuscrit ou électronique certifié par le secrétaire de séance avant toute diffusion publique.'
      },
      {
        speaker: 'Dr. Ousmane Traoré',
        time: '45:00',
        timestampSeconds: 2700,
        text: 'L\'amendement 1 est adopté avec la mention du visa obligatoire. Nous passons à l\'amendement numéro 2 relatif aux délais de convocation électronique...'
      }
    ],
    decisions: [
      {
        id: 'dec-501',
        theme: 'Délibération Statutaire',
        decision: 'Adoption intégrale du nouveau règlement intérieur dématérialisé (Décret 2026-CASEM-04).',
        impact: 'Application obligatoire à compter du 1er janvier 2027.'
      },
      {
        id: 'dec-502',
        theme: 'Homologation Numérique',
        decision: 'Reconnaissance de Reunitool comme canal officiel de capture et synthèse certifiée pour tous les conseils régionaux.',
        impact: 'Déploiement étendu à 12 délégations territoriales.'
      }
    ],
    recommendations: [
      {
        id: 'rec-501',
        responsible: 'Éléonore Vance',
        recommendation: 'Notifier le procès-verbal certifié au Journal Officiel et déposer les actes au greffe.',
        due_date: '2026-10-15',
        priority: 'P1',
        status: 'todo'
      },
      {
        id: 'rec-502',
        responsible: 'Carlos Simpore',
        recommendation: 'Présenter la feuille de route opérationnelle lors de la prochaine conférence des ministres de tutelle.',
        due_date: '2026-11-02',
        priority: 'P2',
        status: 'todo'
      }
    ],
    amendments: [
      {
        number: 1,
        category: 'Transformation Digitale',
        issue: 'Reconnaissance légale des procès-verbaux transcrits via pipeline automatisé.',
        decision: 'Validé avec obligation d\'émargement du secrétaire de séance.',
        impact: 'Réduction de 2 semaines à 4 heures pour la promulgation des décisions.',
        responsible: 'Éléonore Vance',
        priority: 'P1'
      },
      {
        number: 2,
        category: 'Délais de convocation',
        issue: 'Réduction du préavis de convocation d\'AG de 15 à 7 jours par notification numérique.',
        decision: 'Adopté à la majorité qualifiée (84%).',
        impact: 'Agilité renforcée lors des délibérations d\'urgence.',
        responsible: 'Secrétariat Général',
        priority: 'P2'
      },
      {
        number: 3,
        category: 'Contrôle des comptes',
        issue: 'Nomination d\'un commissaire aux comptes adjoint spécialisé en audits numériques.',
        decision: 'Adopté à l\'unanimité.',
        impact: 'Renforcement de la gouvernance financière.',
        responsible: 'Marc Kaboré',
        priority: 'P1'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1E-casem-solennel-rapport-amendements-2026/edit',
    document_type: 'RAPPORT_AMENDEMENTS',
    confidential: false,
    status: 'completed',
    created_at: '2026-10-01T12:30:00Z'
  },
  {
    id: 'meet-006',
    session_id: 'sess-sync-2026-119',
    external_meeting_id: 'ext-meet-google-9921',
    title: 'Daily Standup — Produit Reunitool & Sprint 24 Review',
    date: '2026-10-05',
    time: '11:30',
    duration_minutes: 18,
    channel: 'Core Product Squad',
    platform: 'google_meet',
    organizer: 'Amina Diallo',
    president: 'Amina Diallo',
    secretary: 'Sarah Mansour',
    location: 'Google Meet (Extension Capture)',
    participants: [
      'Amina Diallo',
      'Sarah Mansour',
      'Thomas Leroy',
      'Kevin Ouedraogo'
    ],
    summary: 'Point rapide de synchronisation d\'équipe. Analyse en cours sur le pipeline n8n pour générer la synthèse et le document Google Docs...',
    executive_summary: 'Enregistrement reçu avec succès depuis l\'extension Chrome Reunitool. Transcription audio Whisper terminée, analyse des points d\'action en cours de finalisation par le workflow n8n.',
    transcript: `[00:00:10] Amina Diallo: Bonjour l'équipe. Sprint Review rapide : Sarah, où en sommes-nous sur l'affichage des filtres par plateforme dans la vue réunions ?

[00:01:25] Sarah Mansour: C'est terminé et mergé sur la branche principale. Les filtres Google Meet, Zoom, Teams et Upload sont parfaitement réactifs avec recherche instantanée.

[00:03:00] Kevin Ouedraogo: De mon côté, le mappage NocoDB est validé. Les colonnes Titre, Date_Seance, Synthese, Decisions, statut et lien_docs sont automatiquement sérialisées.

[00:06:40] Thomas Leroy: Superbe. Dès la fin de ce standup, l'extension enverra l'audio au webhook n8n pour générer notre compte rendu automatique.`,
    transcript_segments: [
      {
        speaker: 'Amina Diallo',
        time: '00:10',
        timestampSeconds: 10,
        text: 'Bonjour l\'équipe. Sprint Review rapide : Sarah, où en sommes-nous sur l\'affichage des filtres par plateforme dans la vue réunions ?'
      },
      {
        speaker: 'Sarah Mansour',
        time: '01:25',
        timestampSeconds: 85,
        text: 'C\'est terminé et mergé sur la branche principale. Les filtres Google Meet, Zoom, Teams et Upload sont parfaitement réactifs avec recherche instantanée.'
      },
      {
        speaker: 'Kevin Ouedraogo',
        time: '03:00',
        timestampSeconds: 180,
        text: 'De mon côté, le mappage NocoDB est validé. Les colonnes Titre, Date_Seance, Synthese, Decisions, statut et lien_docs sont automatiquement sérialisées.'
      },
      {
        speaker: 'Thomas Leroy',
        time: '06:40',
        timestampSeconds: 400,
        text: 'Superbe. Dès la fin de ce standup, l\'extension enverra l\'audio au webhook n8n pour générer notre compte rendu automatique.'
      }
    ],
    decisions: [
      {
        id: 'dec-601',
        theme: 'Sprint Release',
        decision: 'Validation de la version 1.2.0 de l\'interface Reunitool en environnement de recette finale.',
        impact: 'Mise en ligne immédiate.'
      }
    ],
    recommendations: [
      {
        id: 'rec-601',
        responsible: 'Sarah Mansour',
        recommendation: 'Vérifier la bonne conformité de la palette de couleurs en mode sombre pour le tableau des décisions.',
        due_date: '2026-10-06',
        priority: 'P2',
        status: 'todo'
      }
    ],
    document_url: 'https://docs.google.com/document/d/1F-daily-standup-sprint-24/edit',
    document_type: 'REUNION_STANDARD',
    confidential: false,
    status: 'analyzing', // Demonstrates active processing state!
    created_at: '2026-10-05T11:48:00Z'
  }
];

export const UPCOMING_MEETINGS: UpcomingMeeting[] = [
  {
    id: 'up-1',
    title: 'Comité de Suivi Sécurité Numérique & Pentest',
    time_start: '14:00',
    time_end: '14:45',
    platform: 'google_meet',
    meeting_url: 'https://meet.google.com/abc-defg-hij',
    participants: ['Carlos Simpore', 'Thomas Leroy', 'DPO Externe', 'Audit SecNum'],
    is_ready_to_record: true
  },
  {
    id: 'up-2',
    title: 'Revue Trimestrielle Partenaires — Expansion Afrique de l\'Ouest',
    time_start: '16:00',
    time_end: '17:00',
    platform: 'teams',
    meeting_url: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_xyz',
    participants: ['Carlos Simpore', 'Amina Diallo', 'Délégué Abidjan', 'Délégué Dakar'],
    is_ready_to_record: true
  },
  {
    id: 'up-3',
    title: 'Point d\'étape UX & Tests Utilisateurs Extension Chrome',
    time_start: 'Demain, 10:00',
    time_end: '10:30',
    platform: 'zoom',
    meeting_url: 'https://zoom.us/j/8492049182',
    participants: ['Amina Diallo', 'Product Designer', 'Sarah Mansour'],
    is_ready_to_record: false
  }
];

export const GENERATED_DOCUMENTS_FIXTURES: GeneratedDocument[] = [
  {
    id: 'doc-001',
    meeting_id: 'meet-001',
    title: 'Procès-Verbal CODIR Q4 2026 — Décisions & Arbitrages Stratégiques',
    type: 'CASEM_SOLENNEL',
    label: 'CASEM / séance solennelle',
    document_url: 'https://docs.google.com/document/d/1XyZ-codir-pv-solennel-2026-q4/edit',
    status: 'ready',
    created_at: '2026-10-05T10:02:14Z',
    pages_count: 7
  },
  {
    id: 'doc-002',
    meeting_id: 'meet-002',
    title: 'Compte Rendu Recette SAP FI-CO & Jalon J-15 Avant UAT',
    type: 'REUNION_STANDARD',
    label: 'Compte rendu standard',
    document_url: 'https://docs.google.com/document/d/1B-sap-cr-projet-octobre-2026/edit',
    status: 'ready',
    created_at: '2026-10-04T15:18:22Z',
    pages_count: 4
  },
  {
    id: 'doc-003',
    meeting_id: 'meet-003',
    title: 'Compte Rendu Négociations Accord Cadre Hébergement Cloud SecNumCloud',
    type: 'REUNION_STANDARD',
    label: 'Compte rendu standard',
    document_url: 'https://docs.google.com/document/d/1C-cloud-partenariat-accord-2026/edit',
    status: 'ready',
    created_at: '2026-10-03T11:58:40Z',
    pages_count: 5
  },
  {
    id: 'doc-004',
    meeting_id: 'meet-004',
    title: 'Fiche Synthétique d\'Architecture n8n Pipeline & Webhook Proxy',
    type: 'REUNION_STANDARD',
    label: 'Compte rendu standard',
    document_url: 'https://docs.google.com/document/d/1D-tech-n8n-pipeline-architecture/edit',
    status: 'ready',
    created_at: '2026-10-02T17:15:00Z',
    pages_count: 3
  },
  {
    id: 'doc-005',
    meeting_id: 'meet-005',
    title: 'Rapport d\'Amendements et Décrets Statutaires — Session CASEM 2026',
    type: 'RAPPORT_AMENDEMENTS',
    label: 'Rapport d\'amendements',
    document_url: 'https://docs.google.com/document/d/1E-casem-solennel-rapport-amendements-2026/edit',
    status: 'ready',
    created_at: '2026-10-01T12:35:10Z',
    pages_count: 12
  }
];
