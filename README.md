# Vaulta — Smart Inventory for Resellers

A PWA (Progressive Web App) for real-time inventory management, built for sneaker resellers and small businesses.

## Setup

1. Clone this repo
2. Run `npm install`
3. Copy `.env.example` to `.env` and fill in your Airtable credentials
4. Run `npm start` to develop locally
5. Deploy to Vercel for production

## Environment Variables

- `REACT_APP_AIRTABLE_TOKEN` — Your Airtable Personal Access Token
- `REACT_APP_AIRTABLE_BASE_ID` — Your Airtable Base ID (found in the API docs for your base)

## Deploy to Vercel

1. Push this repo to GitHub
2. Connect repo in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

## Features

- Real-time inventory synced with Airtable
- QR code scanning
- Mark items as Sold / Reserved / Move location
- AI assistant to search inventory
- PWA — installable on iPhone and Android
