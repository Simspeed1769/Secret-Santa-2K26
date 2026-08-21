@echo off
title Ancien Secret Forsides - lancement
cd /d "%~dp0Old_Secret_Forsides\frontend"

echo.
echo   ============================================
echo     SECRET FORSIDES - edition precedente
echo   ============================================
echo.
echo   Mode consultation : le backend Python n'est pas lance.
echo   Tu peux ouvrir les 24 cases et voir tout le contenu,
echo   mais la connexion, les points et le classement ne
echo   fonctionnent pas. Aucun compte n'est necessaire.
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [X] Node.js est introuvable.
  echo       Installe-le depuis https://nodejs.org puis relance ce fichier.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo   [1/2] Premiere installation des dependances. Compte 5 minutes...
  echo         Le drapeau --legacy-peer-deps est obligatoire : le projet
  echo         utilise create-react-app, abandonne depuis.
  call npm install --legacy-peer-deps
  if errorlevel 1 (
    echo   [X] L'installation a echoue.
    pause
    exit /b 1
  )
  echo.
) else (
  echo   [1/2] Dependances deja installees.
  echo.
)

curl -s -o nul --max-time 2 http://localhost:3100
if not errorlevel 1 (
  echo   [2/2] Ancienne version deja demarree.
  goto ouvrir
)

echo   [2/2] Demarrage sur le port 3100...
echo         Le port 3100 est volontaire : la nouvelle version occupe
echo         le 3000, les deux peuvent donc tourner en meme temps.
echo.
set PORT=3100
set BROWSER=none
start "Ancien Secret Forsides - NE PAS FERMER" cmd /k "cd /d "%~dp0Old_Secret_Forsides\frontend" && set PORT=3100&& set BROWSER=none&& npm start"

echo         Compilation en cours, compte une minute...
set essais=0
:attente
curl -s -o nul --max-time 2 http://localhost:3100
if not errorlevel 1 goto ouvrir
set /a essais=%essais%+1
if %essais% geq 90 goto echec
timeout /t 2 /nobreak >nul
goto attente

:echec
echo.
echo   [X] L'ancienne version n'a pas demarre.
echo       Regarde la fenetre "Ancien Secret Forsides".
echo.
pause
exit /b 1

:ouvrir
start "" http://localhost:3100/calendrier

echo.
echo   ============================================
echo     C'EST PRET
echo   ============================================
echo.
echo   Le calendrier   http://localhost:3100/calendrier
echo   La page d'accueil http://localhost:3100
echo.
echo   POUR ENTRER DANS CHAQUE CASE
echo   ----------------------------
echo   Va directement sur /calendrier : cette adresse n'est pas
echo   protegee, aucun compte n'est demande. Clique n'importe
echo   quelle case, elle s'ouvre. Les 24 sont deverrouillees
echo   parce que le projet simule la date du 25 decembre.
echo.
echo   La page d'accueil, elle, propose "Se connecter" : ce
echo   bouton echouera, c'est normal, il appelle le backend.
echo   Ignore-le et passe par /calendrier.
echo.
echo   Pour arreter : ferme la fenetre noire "Ancien Secret Forsides".
echo.
pause
