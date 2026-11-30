# TailorFlow

Simple, single-owner tailoring shop order management web application (INR currency) built with **Node.js + Fastify + TypeScript + Mongoose (MongoDB Atlas)** and **React + TypeScript + Vite + Tailwind CSS v4**.

## Features
- **Single Shop Owner Login:** JWT-protected API with one seeded shop owner account (`owner` / `tailor123`).
- **Core Order Workflow:** Enter customer 10-digit mobile + name (auto-detects returning customers) → tap tailoring services & adjust quantities/INR prices with touch-friendly `−` / `+` steppers → auto-calculate total (INR) → pick delivery date → save order (`YYYYMMDD-001` daily serial).
- **Order Tracking:** Filter by status (`All`, `New`, `In Progress`, `Ready`, `Delivered`), search by order number, customer name, or mobile number, and update statuses directly from desktop table or mobile cards.
- **Service Catalog:** Add new tailoring services or update INR prices anytime via **Manage Services**.
- **Responsive Light UI:** Designed for both mobile phones (`< 768px`) and laptops (`>= 768px`).

---

## Project Structure

```text
TailorFlow/
├── server/          # Fastify + TypeScript + Mongoose API (port 4000)
├── web/             # React + Vite + Tailwind CSS v4 frontend (port 5173)
└── README.md
```

---

## Setup Instructions

### 1. Configure & Start the Backend (`server/`)

1. Create `server/.env` from `server/.env.example`:
   ```bash
   cd server
   cp .env.example .env
   ```
2. Edit `server/.env` and set your **MongoDB Atlas** connection string (`MONGODB_URI`) and a strong `JWT_SECRET`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/tailorflow?retryWrites=true&w=majority
   JWT_SECRET=replace-with-a-secure-secret
   PORT=4000
   ```
3. Install dependencies, seed the default shop owner & 6 INR services, and start the dev server:
   ```bash
   npm install
   npm run seed
   npm run dev
   ```
   The API will listen on `http://0.0.0.0:4000`.

### 2. Start the Frontend (`web/`)

In a second terminal:
```bash
cd web
npm install
npm run dev
```

- **Laptop:** Open `http://localhost:5173`
- **Mobile Phone (same Wi-Fi):** Vite prints a **Network** URL in the terminal (e.g., `http://192.168.x.x:5173`). Open that URL on your phone browser—all `/api` requests are automatically proxied to the local backend on port `4000`.

### 3. Default Login
- **Username:** `owner`
- **Password:** `tailor123`
