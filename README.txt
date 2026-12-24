StrangerXBD: hosting on an Ubuntu VPS (domain strangerxbd.com)
1. DNS: add A records for @ and www pointing to the VPS IP.
2. SSH into the VPS:
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo bash - && sudo apt install -y nodejs unzip caddy
   unzip strangerxbd-final.zip -d strangerxbd && cd strangerxbd
3. nano .env      -> it must contain ADMIN_KEY=your-password and TRUST_PROXY=1 (create these lines if missing)
4. npm install && sudo npm i -g pm2
   pm2 start server.js --name sxbd && pm2 save && pm2 startup   (run the command it prints)
5. sudo nano /etc/caddy/Caddyfile   -> replace everything with:
   www.strangerxbd.com {
     redir https://strangerxbd.com{uri}
   }
   strangerxbd.com {
     reverse_proxy localhost:3000
   }
   sudo systemctl reload caddy
6. Site: https://strangerxbd.com   Admin: https://strangerxbd.com/admin
Needs Node 22.13 or newer. Data is in strangerxbd.sqlite; back it up with the songs folder (stop the server first).
Does NOT run on PHP-only hosting such as ProFreeHost.
