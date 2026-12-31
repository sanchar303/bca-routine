# BCA Routine — Thames College

## Update the routine
Replace `bca.png` (same name, lowercase), then commit and push. Cloudflare redeploys automatically.

## Push to GitHub (run inside this folder)
    git init
    git add .
    git commit -m "New BCA routine website"
    git branch -M main
    git remote add origin https://github.com/YOUR-USERNAME/bca-routine.git
    git push -u origin main

## Cloudflare Pages settings
Framework preset: None. Build command: empty. Build output directory: /
