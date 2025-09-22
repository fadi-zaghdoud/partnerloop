# PartnerLoop

# 🌐 Technopark Communication Platform

Une plateforme MERN + IA destinée à fluidifier la communication entre les équipes internes de **Technopark El Ghazala** et leurs partenaires externes. Ce projet intègre un chat temps réel, un système complet de gestion de projets, un calendrier partagé, des modules de visioconférence, et des fonctionnalités IA via **Google Gemini API**.

---

## 🚀 Fonctionnalités principales

- 🔐 Authentification sécurisée (JWT + rôles + 2FA)
- 💬 Chat en temps réel via **Socket.io**
- 📁 Gestion de projets (CRUD, membres, permissions)
- 🧠 Résumés automatiques de discussions via **Google Gemini**
- 📅 Planification & calendrier partagé
- 📊 Tableaux de bord analytiques
- 📹 Réunions virtuelles avec **Jitsi Meet**
- 🧾 Upload/gestion documentaire
- 🔔 Notifications intelligentes

---

## 🛠️ Stack Technique

| Composant     | Technologie utilisée         |
|---------------|------------------------------|
| Frontend      | React.js                     |
| Backend       | Node.js + Express.js         |
| Base de données | MongoDB                    |
| Temps réel    | Socket.io                    |
| Authentification | JWT, 2FA                  |
| IA intégrée   | Google Gemini API            |
| Visioconférence | Jitsi Meet                 |
| Cron jobs     | Node-cron                    |

---

## 📁 Structure du projet

```
technopark-communication-platform/
│
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middlewares/
│   └── config/
│
├── frontend/
│   ├── components/
│   ├── pages/
│   ├── services/
│   └── assets/
│
├── public/
├── .env.example
├── package.json
└── README.md
```

---

## 📦 Installation locale

### Prérequis

- Node.js (v18+)
- MongoDB
- Compte Google Gemini API
- Clé API Jitsi (facultative)

### Étapes

```bash
# 1. Cloner le dépôt
git https://github.com/PartnerLoop/PartnerLoop.git
cd PartnerLoop

# 2. Configurer les variables d’environnement
cp .env.example .env
# Modifier les valeurs selon votre environnement

# 3. Installer les dépendances
npm install
cd frontend && npm install

# 4. Lancer le projet (dev)
# Dans deux terminaux séparés :
npm run dev        # backend
cd frontend && npm start  # frontend
```

---

## 🧪 Méthodologie de développement

Projet mené selon la méthodologie **Agile Scrum** sur **4 sprints** :

| Sprint | Objectifs |
|--------|-----------|
| 1 | Authentification + architecture MERN |
| 2 | Chat + gestion de projets + IA résumé |
| 3 | Kanban, Gantt, documents |
| 4 | Calendrier, visioconférence, analytics |

---

## 📊 État du développement

- ✅ Sprint 1 : Terminé
- 🔄 Sprint 2 : En cours
- ⏳ Sprint 3 : À venir
- ⏳ Sprint 4 : À venir

---

## 🤝 Contributeurs

- 👨‍💻 Fadi Zaghdoud (Full-Stack Developer)
- 👨‍💻 Khalil Ghali (Full-Stack Developer)
- 👨‍💻 Khalil Lakhdar (Full-Stack Developer)
- 👨‍💻 Équipe Technopark (Stage – 2025)

---

## 📄 Licence

Ce projet est sous licence **MIT** – Voir le fichier [LICENSE](LICENSE) pour plus d’informations.
